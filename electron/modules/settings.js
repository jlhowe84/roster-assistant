const Database = require('better-sqlite3');
const { app } = require('electron');
const path = require('path');

let db;

function init() {
  const dbPath = path.join(app.getPath('userData'), 'settings.db');
  db = new Database(dbPath);
  db.pragma('journal_mode = WAL');

  db.exec(`
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    )
  `);

  // Set defaults if not present
  const defaults = {
    extra_player_count: '5',
    organization_name: '',
    year: new Date().getFullYear().toString(),
  };

  const insert = db.prepare(
    'INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)'
  );
  for (const [key, value] of Object.entries(defaults)) {
    insert.run(key, value);
  }
}

function getAll() {
  const rows = db.prepare('SELECT key, value FROM settings').all();
  const result = {};
  for (const row of rows) {
    result[row.key] = row.value;
  }
  // Parse numeric values
  if (result.extra_player_count) {
    result.extra_player_count = parseInt(result.extra_player_count, 10);
  }
  return result;
}

function set(key, value) {
  db.prepare(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = ?'
  ).run(key, String(value), String(value));
}

module.exports = { init, getAll, set };
