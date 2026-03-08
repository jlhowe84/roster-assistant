const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  // Settings
  getSettings: () => ipcRenderer.invoke('settings:get'),
  setSetting: (key, value) => ipcRenderer.invoke('settings:set', { key, value }),

  // File dialog
  openFileDialog: () => ipcRenderer.invoke('dialog:openFiles'),

  // File parsing
  parseFiles: (filePaths) => ipcRenderer.invoke('files:parse', filePaths),

  // File path helper (File.path is deprecated in Electron 34+)
  getPathForFile: (file) => webUtils.getPathForFile(file),

  // AI processing
  checkApiKey: () => ipcRenderer.invoke('ai:checkApiKey'),
  processFilesAI: (filesData, settings, jobId) =>
    ipcRenderer.invoke('ai:processFiles', { filesData, settings, jobId }),
  onAIProgress: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('ai:progress', handler);
    return () => ipcRenderer.removeListener('ai:progress', handler);
  },

  // Jobs
  listJobs: () => ipcRenderer.invoke('jobs:list'),
  getJob: (jobId) => ipcRenderer.invoke('jobs:get', jobId),
  deleteJob: (jobId) => ipcRenderer.invoke('jobs:delete', jobId),
  updateJobRecords: (jobId, records) =>
    ipcRenderer.invoke('jobs:updateRecords', { jobId, records }),
  updateJob: (jobId, updates) =>
    ipcRenderer.invoke('jobs:update', { jobId, updates }),

  // Export
  exportCsv: (records, settings) =>
    ipcRenderer.invoke('export:csv', { records, settings }),

  // Session persistence
  saveSession: (data) => ipcRenderer.invoke('session:save', data),
  loadSession: () => ipcRenderer.invoke('session:load'),
  clearSession: () => ipcRenderer.invoke('session:clear'),
});
