import { useState, useEffect } from 'react';
import Header from './components/Header';
import SettingsDrawer from './components/SettingsDrawer';
import DropZone from './components/DropZone';
import FileList from './components/FileList';
import ProcessingScreen from './components/ProcessingScreen';
import ResultsSummary from './components/ResultsSummary';
import ReviewScreen from './components/ReviewScreen';
import JobHistory from './components/JobHistory';

function App() {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [files, setFiles] = useState([]);
  const [apiKeyMissing, setApiKeyMissing] = useState(false);
  const [settings, setSettings] = useState({});

  // Processing state
  const [screen, setScreen] = useState('import'); // 'import' | 'processing' | 'results' | 'review' | 'error'
  const [progress, setProgress] = useState([]);
  const [records, setRecords] = useState([]);
  const [processingError, setProcessingError] = useState(null);

  // Job state
  const [currentJobId, setCurrentJobId] = useState(null);
  const [showJobHistory, setShowJobHistory] = useState(false);

  useEffect(() => {
    window.electronAPI.checkApiKey().then((hasKey) => {
      setApiKeyMissing(!hasKey);
    });
    window.electronAPI.getSettings().then(setSettings);

    // Load saved session
    window.electronAPI.loadSession().then((session) => {
      if (session && session.records && session.records.length > 0) {
        setRecords(session.records);
        setSettings((prev) => ({ ...prev, ...session.settings }));
        if (session.jobId) setCurrentJobId(session.jobId);
        setScreen('results');
      }
    });
  }, []);

  // Listen for AI progress events
  useEffect(() => {
    const cleanup = window.electronAPI.onAIProgress((data) => {
      setProgress((prev) => {
        const next = [...prev];
        next[data.fileIndex] = data;
        return next;
      });
    });
    return cleanup;
  }, []);

  const addFiles = (newFiles) => {
    setFiles((prev) => {
      const existingNames = new Set(prev.map((f) => f.name));
      const unique = newFiles.filter((f) => !existingNames.has(f.name));
      return [...prev, ...unique];
    });
  };

  const removeFile = (name) => {
    setFiles((prev) => prev.filter((f) => f.name !== name));
  };

  const handleProcess = async () => {
    if (files.length === 0) return;

    // Step 1: Parse files
    const paths = files.map((f) => f.path);
    const parseResults = await window.electronAPI.parseFiles(paths);

    // Check for parse errors
    const successFiles = parseResults.files.filter((f) => f.status === 'success');
    const errorFiles = parseResults.files.filter((f) => f.status === 'error');

    if (errorFiles.length > 0) {
      setFiles((prev) =>
        prev.map((f) => {
          const result = parseResults.files.find((r) => r.name === f.name);
          if (result && result.status === 'error') {
            return { ...f, error: result.error };
          }
          return { ...f, error: null };
        })
      );
    }

    if (successFiles.length === 0) return;

    // Step 2: AI processing
    setScreen('processing');
    setProgress(successFiles.map((f) => ({ fileName: f.name, status: 'queued', error: null })));

    try {
      const currentSettings = await window.electronAPI.getSettings();
      setSettings(currentSettings);
      const result = await window.electronAPI.processFilesAI(successFiles, currentSettings, currentJobId);
      if (result.error) {
        setProcessingError(result.error);
        setScreen('error');
      } else {
        setRecords(result.records);
        if (result.jobId) setCurrentJobId(result.jobId);
        setScreen('results');
        // Save session for later reload
        window.electronAPI.saveSession({
          records: result.records,
          settings: currentSettings,
          jobId: result.jobId,
        });
      }
    } catch (err) {
      console.error('AI processing error:', err);
      setProcessingError(err.message || 'An unexpected error occurred');
      setScreen('error');
    }
  };

  const handleStartOver = () => {
    setFiles([]);
    setRecords([]);
    setProgress([]);
    setProcessingError(null);
    setCurrentJobId(null);
    setScreen('import');
    window.electronAPI.clearSession();
  };

  const handleReview = () => {
    setScreen('review');
  };

  const handleLoadJob = (job) => {
    setShowJobHistory(false);
    setRecords(job.records);
    setCurrentJobId(job.id);
    setSettings((prev) => ({ ...prev, ...job.settings }));
    setScreen('results');
    // Save as current session
    window.electronAPI.saveSession({
      records: job.records,
      settings: { ...settings, ...job.settings },
      jobId: job.id,
    });
  };

  const handleAddMoreFiles = () => {
    // Go back to import screen but keep the current jobId so new files get added to the same job
    setFiles([]);
    setProgress([]);
    setScreen('import');
  };

  // Review screen is full-screen — no header/main wrapper
  if (screen === 'review') {
    return (
      <ReviewScreen
        records={records}
        settings={settings}
        jobId={currentJobId}
        onStartOver={handleStartOver}
        onAddMoreFiles={handleAddMoreFiles}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#0f1117] text-gray-100 flex flex-col">
      <Header onSettingsClick={() => setSettingsOpen(true)} />
      <SettingsDrawer
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
      />

      <main className="flex-1 flex flex-col items-center px-6 py-10 max-w-4xl mx-auto w-full">
        {screen === 'error' && (
          <div className="w-full max-w-lg mx-auto text-center">
            <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-red-500/15 mb-4">
              <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-red-400">
                <circle cx="12" cy="12" r="10" />
                <line x1="15" y1="9" x2="9" y2="15" />
                <line x1="9" y1="9" x2="15" y2="15" />
              </svg>
            </div>
            <h2 className="text-xl font-semibold text-white mb-2">Processing Failed</h2>
            <div className="bg-red-500/10 border border-red-500/30 rounded-lg px-4 py-3 mb-6">
              <p className="text-sm text-red-400 break-words">{processingError}</p>
            </div>
            <button
              onClick={handleStartOver}
              className="px-6 py-3 bg-gray-800 hover:bg-gray-700 border border-gray-700 text-gray-300 font-medium rounded-lg text-sm transition-colors cursor-pointer"
            >
              Start Over
            </button>
          </div>
        )}

        {screen === 'processing' && (
          <ProcessingScreen files={files} progress={progress} />
        )}

        {screen === 'results' && (
          <ResultsSummary records={records} onStartOver={handleStartOver} onReview={handleReview} />
        )}

        {screen === 'import' && (
          <>
            <div className="text-center mb-10">
              <h1 className="text-3xl font-bold tracking-tight text-white">
                Roster Assistant
              </h1>
              <p className="text-gray-400 mt-2 text-sm">
                Import roster files to normalize into SNAP format
              </p>
            </div>

            {apiKeyMissing && (
              <div className="w-full mb-6 px-4 py-3 bg-red-500/10 border border-red-500/30 rounded-lg text-sm text-red-400">
                <strong>ANTHROPIC_API_KEY</strong> environment variable not set.
                Please set it and restart the app.
              </div>
            )}

            <DropZone onFilesAdded={addFiles} />

            {files.length > 0 && (
              <>
                <FileList files={files} onRemove={removeFile} />
                <button
                  onClick={handleProcess}
                  disabled={apiKeyMissing}
                  className="mt-6 px-8 py-3 bg-blue-500 hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold rounded-lg transition-colors text-sm cursor-pointer"
                >
                  Process Roster
                </button>
              </>
            )}

            {/* Job History Button */}
            <button
              onClick={() => setShowJobHistory(true)}
              className="mt-8 text-sm text-gray-500 hover:text-gray-300 transition-colors cursor-pointer flex items-center gap-2"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10" />
                <polyline points="12 6 12 12 16 14" />
              </svg>
              View Previous Jobs
            </button>
          </>
        )}
      </main>

      {showJobHistory && (
        <JobHistory
          onLoadJob={handleLoadJob}
          onClose={() => setShowJobHistory(false)}
        />
      )}
    </div>
  );
}

export default App;
