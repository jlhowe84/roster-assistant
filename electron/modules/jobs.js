const Database = require('better-sqlite3');
const { app } = require('electron');
const path = require('path');
const crypto = require('crypto');
const fs = require('fs');

let db;

function init() {
  const dbPath = path.join(app.getPath('userData'), 'jobs.db');
  db = new Database(dbPath);
  db.pragma('journal_mode = WAL');

  db.exec(`
    CREATE TABLE IF NOT EXISTS jobs (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      organization TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      settings_json TEXT
    )
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS job_files (
      id TEXT PRIMARY KEY,
      job_id TEXT NOT NULL,
      file_name TEXT NOT NULL,
      file_hash TEXT,
      file_type TEXT,
      added_at TEXT NOT NULL,
      record_count INTEGER DEFAULT 0,
      FOREIGN KEY (job_id) REFERENCES jobs(id) ON DELETE CASCADE
    )
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS job_records (
      id TEXT PRIMARY KEY,
      job_id TEXT NOT NULL,
      file_id TEXT,
      record_json TEXT NOT NULL,
      FOREIGN KEY (job_id) REFERENCES jobs(id) ON DELETE CASCADE,
      FOREIGN KEY (file_id) REFERENCES job_files(id) ON DELETE SET NULL
    )
  `);

  db.exec(`CREATE INDEX IF NOT EXISTS idx_job_files_job ON job_files(job_id)`);
  db.exec(`CREATE INDEX IF NOT EXISTS idx_job_records_job ON job_records(job_id)`);
  db.exec(`CREATE INDEX IF NOT EXISTS idx_job_files_hash ON job_files(file_hash)`);
}

function createJob(name, organization, settings) {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  db.prepare(
    'INSERT INTO jobs (id, name, organization, created_at, updated_at, settings_json) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(id, name, organization || '', now, now, JSON.stringify(settings || {}));
  return id;
}

function updateJob(jobId, updates) {
  const now = new Date().toISOString();
  if (updates.name !== undefined) {
    db.prepare('UPDATE jobs SET name = ?, updated_at = ? WHERE id = ?').run(updates.name, now, jobId);
  }
  if (updates.organization !== undefined) {
    db.prepare('UPDATE jobs SET organization = ?, updated_at = ? WHERE id = ?').run(updates.organization, now, jobId);
  }
  if (updates.settings !== undefined) {
    db.prepare('UPDATE jobs SET settings_json = ?, updated_at = ? WHERE id = ?').run(JSON.stringify(updates.settings), now, jobId);
  }
}

function touchJob(jobId) {
  db.prepare('UPDATE jobs SET updated_at = ? WHERE id = ?').run(new Date().toISOString(), jobId);
}

function listJobs() {
  const jobs = db.prepare(
    'SELECT id, name, organization, created_at, updated_at, settings_json FROM jobs ORDER BY updated_at DESC'
  ).all();

  return jobs.map((job) => {
    const fileCount = db.prepare('SELECT COUNT(*) as cnt FROM job_files WHERE job_id = ?').get(job.id).cnt;
    const recordCount = db.prepare('SELECT COUNT(*) as cnt FROM job_records WHERE job_id = ?').get(job.id).cnt;
    return {
      ...job,
      settings: JSON.parse(job.settings_json || '{}'),
      fileCount,
      recordCount,
    };
  });
}

function getJob(jobId) {
  const job = db.prepare('SELECT * FROM jobs WHERE id = ?').get(jobId);
  if (!job) return null;

  const files = db.prepare('SELECT * FROM job_files WHERE job_id = ? ORDER BY added_at').all(jobId);
  const records = db.prepare('SELECT id, file_id, record_json FROM job_records WHERE job_id = ?').all(jobId);

  return {
    ...job,
    settings: JSON.parse(job.settings_json || '{}'),
    files,
    records: records.map((r) => ({ ...JSON.parse(r.record_json), _db_id: r.id, _file_id: r.file_id })),
  };
}

function deleteJob(jobId) {
  db.prepare('DELETE FROM job_records WHERE job_id = ?').run(jobId);
  db.prepare('DELETE FROM job_files WHERE job_id = ?').run(jobId);
  db.prepare('DELETE FROM jobs WHERE id = ?').run(jobId);
}

function addFileToJob(jobId, fileName, fileHash, fileType) {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  db.prepare(
    'INSERT INTO job_files (id, job_id, file_name, file_hash, file_type, added_at) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(id, jobId, fileName, fileHash || null, fileType || null, now);
  touchJob(jobId);
  return id;
}

function findFileByHash(fileHash) {
  if (!fileHash) return null;
  return db.prepare(
    'SELECT jf.*, j.name as job_name FROM job_files jf JOIN jobs j ON jf.job_id = j.id WHERE jf.file_hash = ? ORDER BY jf.added_at DESC LIMIT 1'
  ).get(fileHash);
}

function getRecordsForFile(fileId) {
  const rows = db.prepare('SELECT record_json FROM job_records WHERE file_id = ?').all(fileId);
  return rows.map((r) => JSON.parse(r.record_json));
}

function saveRecords(jobId, fileId, records) {
  const insert = db.prepare(
    'INSERT INTO job_records (id, job_id, file_id, record_json) VALUES (?, ?, ?, ?)'
  );
  const tx = db.transaction((recs) => {
    for (const record of recs) {
      insert.run(record.id || crypto.randomUUID(), jobId, fileId, JSON.stringify(record));
    }
  });
  tx(records);

  // Update file record count
  db.prepare('UPDATE job_files SET record_count = ? WHERE id = ?').run(records.length, fileId);
  touchJob(jobId);
}

function updateRecords(jobId, records) {
  const tx = db.transaction((recs) => {
    // Replace all records for this job
    db.prepare('DELETE FROM job_records WHERE job_id = ?').run(jobId);
    const insert = db.prepare(
      'INSERT INTO job_records (id, job_id, file_id, record_json) VALUES (?, ?, ?, ?)'
    );
    for (const record of recs) {
      insert.run(record.id || crypto.randomUUID(), jobId, record._file_id || null, JSON.stringify(record));
    }
  });
  tx(records);
  touchJob(jobId);
}

function hashFile(filePath) {
  try {
    const buffer = fs.readFileSync(filePath);
    return crypto.createHash('sha256').update(buffer).digest('hex');
  } catch {
    return null;
  }
}

module.exports = {
  init,
  createJob,
  updateJob,
  listJobs,
  getJob,
  deleteJob,
  addFileToJob,
  findFileByHash,
  getRecordsForFile,
  saveRecords,
  updateRecords,
  hashFile,
};
