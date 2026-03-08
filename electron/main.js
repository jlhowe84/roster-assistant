require('dotenv').config();
const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const settings = require('./modules/settings');
const fileParser = require('./modules/fileParser');
const aiProcessor = require('./modules/aiProcessor');
const exporter = require('./modules/exporter');
const jobs = require('./modules/jobs');

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    backgroundColor: '#0f1117',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  if (process.env.NODE_ENV !== 'production') {
    mainWindow.loadURL('http://localhost:5173');
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }
}

app.whenReady().then(() => {
  settings.init();
  jobs.init();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

// Settings IPC
ipcMain.handle('settings:get', () => {
  return settings.getAll();
});

ipcMain.handle('settings:set', (_event, { key, value }) => {
  settings.set(key, value);
  return settings.getAll();
});

// File dialog IPC
ipcMain.handle('dialog:openFiles', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openFile', 'multiSelections'],
    filters: [
      {
        name: 'Roster Files',
        extensions: ['csv', 'xlsx', 'xls', 'pdf'],
      },
    ],
  });
  if (result.canceled) return [];
  return result.filePaths.map((filePath) => ({
    path: filePath,
    name: path.basename(filePath),
    size: require('fs').statSync(filePath).size,
  }));
});

// File parsing IPC
ipcMain.handle('files:parse', async (_event, filePaths) => {
  const results = [];
  for (const filePath of filePaths) {
    const parsed = await fileParser.parseFile(filePath);
    // Attach file hash for dedup
    parsed.hash = jobs.hashFile(filePath);
    results.push(parsed);
  }
  return { files: results };
});

// AI API key check
ipcMain.handle('ai:checkApiKey', () => {
  return aiProcessor.checkApiKey();
});

// AI processing IPC
ipcMain.handle('ai:processFiles', async (event, { filesData, settings: appSettings, jobId }) => {
  const allRecords = [];
  const errors = [];

  // Create or reuse job
  let currentJobId = jobId;
  if (!currentJobId) {
    const jobName = appSettings.organization_name
      ? `${appSettings.organization_name} - ${new Date().toLocaleDateString()}`
      : `Job - ${new Date().toLocaleDateString()}`;
    currentJobId = jobs.createJob(jobName, appSettings.organization_name, appSettings);
  }

  for (let i = 0; i < filesData.length; i++) {
    const fileData = filesData[i];

    // Check if this file was already processed (by hash)
    if (fileData.hash) {
      const existing = jobs.findFileByHash(fileData.hash);
      if (existing && existing.job_id === currentJobId) {
        console.log(`[AI] File "${fileData.name}" already processed in this job, loading cached records`);
        const cachedRecords = jobs.getRecordsForFile(existing.id);
        if (cachedRecords.length > 0) {
          allRecords.push(...cachedRecords);
          event.sender.send('ai:progress', {
            fileIndex: i,
            fileName: fileData.name,
            status: 'done',
            error: null,
            cached: true,
          });
          continue;
        }
      }
    }

    // Send progress: processing
    event.sender.send('ai:progress', {
      fileIndex: i,
      fileName: fileData.name,
      status: 'processing',
      error: null,
    });

    try {
      const records = await aiProcessor.processRosterFile(fileData, appSettings, (chunk, totalChunks, etaSeconds) => {
        event.sender.send('ai:progress', {
          fileIndex: i,
          fileName: fileData.name,
          status: 'processing',
          error: null,
          chunk,
          totalChunks,
          etaSeconds,
        });
      });

      // Save file + records to job
      const fileId = jobs.addFileToJob(currentJobId, fileData.name, fileData.hash, fileData.type);
      jobs.saveRecords(currentJobId, fileId, records);

      allRecords.push(...records);

      // Send progress: done
      event.sender.send('ai:progress', {
        fileIndex: i,
        fileName: fileData.name,
        status: 'done',
        error: null,
      });
    } catch (err) {
      console.error('[AI] Error processing file:', fileData.name, err.message);
      errors.push({ file: fileData.name, message: err.message });
      // Send progress: error
      event.sender.send('ai:progress', {
        fileIndex: i,
        fileName: fileData.name,
        status: 'error',
        error: err.message,
      });
    }
  }

  // If all files failed, return error
  if (allRecords.length === 0 && errors.length > 0) {
    return { error: errors.map((e) => `${e.file}: ${e.message}`).join('\n'), records: [], jobId: currentJobId };
  }

  return { error: null, records: allRecords, jobId: currentJobId };
});

// Job IPC handlers
ipcMain.handle('jobs:list', () => {
  return jobs.listJobs();
});

ipcMain.handle('jobs:get', (_event, jobId) => {
  return jobs.getJob(jobId);
});

ipcMain.handle('jobs:delete', (_event, jobId) => {
  jobs.deleteJob(jobId);
  return true;
});

ipcMain.handle('jobs:updateRecords', (_event, { jobId, records }) => {
  jobs.updateRecords(jobId, records);
  return true;
});

ipcMain.handle('jobs:update', (_event, { jobId, updates }) => {
  jobs.updateJob(jobId, updates);
  return true;
});

// Export CSV IPC
ipcMain.handle('export:csv', async (_event, { records, settings: appSettings }) => {
  try {
    if (!records || records.length === 0) {
      return { success: false, error: 'No records to export' };
    }

    const { csv, stats } = exporter.assembleExport(records, appSettings);

    const orgName = (appSettings.organization_name || 'Roster').replace(/[^a-zA-Z0-9 ]/g, '').trim().replace(/\s+/g, '_');
    const date = new Date().toISOString().split('T')[0];
    const defaultName = `${orgName}_Roster_${date}.csv`;

    const result = await dialog.showSaveDialog(mainWindow, {
      defaultPath: defaultName,
      filters: [{ name: 'CSV Files', extensions: ['csv'] }],
    });

    if (result.canceled) {
      return { cancelled: true };
    }

    fs.writeFileSync(result.filePath, csv, 'utf-8');

    return {
      success: true,
      filePath: result.filePath,
      fileName: path.basename(result.filePath),
      stats,
    };
  } catch (err) {
    console.error('Export error:', err.message);
    return { success: false, error: err.message };
  }
});

// Session persistence IPC
function getSessionPath() {
  return path.join(app.getPath('userData'), 'last-session.json');
}

ipcMain.handle('session:save', (_event, data) => {
  try {
    fs.writeFileSync(getSessionPath(), JSON.stringify(data), 'utf-8');
    return true;
  } catch (err) {
    console.error('Failed to save session:', err.message);
    return false;
  }
});

ipcMain.handle('session:load', () => {
  try {
    const filePath = getSessionPath();
    if (!fs.existsSync(filePath)) return null;
    const data = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    return data;
  } catch (err) {
    console.error('Failed to load session:', err.message);
    return null;
  }
});

ipcMain.handle('session:clear', () => {
  try {
    const filePath = getSessionPath();
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    return true;
  } catch {
    return false;
  }
});
