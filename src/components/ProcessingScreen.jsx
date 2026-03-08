function ProcessingScreen({ files, progress }) {
  const totalFiles = files.length;
  const doneCount = progress.filter(
    (p) => p.status === 'done' || p.status === 'error'
  ).length;

  // Calculate overall progress percentage and ETA from chunk data
  const activeFile = progress.find((p) => p.status === 'processing');
  const chunksDone = activeFile?.chunk || 0;
  const chunksTotal = activeFile?.totalChunks || 1;
  const etaSeconds = activeFile?.etaSeconds;

  // Overall: completed files + fraction of current file
  const fileProgress = chunksTotal > 1
    ? (doneCount + chunksDone / chunksTotal) / totalFiles
    : (doneCount + (activeFile ? 0.5 : 0)) / totalFiles;
  const percent = Math.min(Math.round(fileProgress * 100), 99);

  const etaDisplay = formatEta(etaSeconds);

  return (
    <div className="w-full">
      <div className="text-center mb-8">
        <h2 className="text-xl font-semibold text-white">
          Processing Rosters
        </h2>
        <p className="text-gray-400 text-sm mt-2">
          Processing file {Math.min(doneCount + 1, totalFiles)} of {totalFiles}...
        </p>
      </div>

      {/* Progress bar */}
      <div className="mb-6">
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-sm font-medium text-blue-400">{percent}%</span>
          {etaDisplay && (
            <span className="text-xs text-gray-500">{etaDisplay} remaining</span>
          )}
        </div>
        <div className="w-full h-2 bg-gray-800 rounded-full overflow-hidden">
          <div
            className="h-full bg-blue-500 rounded-full transition-all duration-500 ease-out"
            style={{ width: `${percent}%` }}
          />
        </div>
      </div>

      <div className="space-y-3">
        {files.map((file, index) => {
          const prog = progress[index] || { status: 'queued' };
          return (
            <div
              key={file.name}
              className="flex items-center justify-between px-4 py-3 bg-[#1a1b23] border border-gray-800 rounded-lg"
            >
              <span className="text-sm text-gray-200 truncate">
                {file.name}
              </span>
              <StatusBadge status={prog.status} error={prog.error} chunk={prog.chunk} totalChunks={prog.totalChunks} />
            </div>
          );
        })}
      </div>

      <div className="mt-8 flex justify-center">
        <div className="flex items-center gap-3 text-gray-400 text-sm">
          <Spinner />
          <span>Sending to Claude for extraction...</span>
        </div>
      </div>
    </div>
  );
}

function formatEta(seconds) {
  if (seconds == null || seconds <= 0) return null;
  if (seconds < 60) return `~${seconds}s`;
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  if (secs === 0) return `~${mins}m`;
  return `~${mins}m ${secs}s`;
}

function StatusBadge({ status, error, chunk, totalChunks }) {
  switch (status) {
    case 'processing':
      return (
        <span className="flex items-center gap-2 text-xs text-blue-400">
          <Spinner small />
          {totalChunks > 1 ? `Chunk ${chunk}/${totalChunks}...` : 'Processing...'}
        </span>
      );
    case 'done':
      return (
        <span className="text-xs text-green-400 font-medium">Done</span>
      );
    case 'error':
      return (
        <span className="text-xs text-red-400 font-medium" title={error}>
          Error
        </span>
      );
    default:
      return (
        <span className="text-xs text-gray-500 font-medium">Queued</span>
      );
  }
}

function Spinner({ small }) {
  const size = small ? 'w-3 h-3' : 'w-4 h-4';
  return (
    <svg
      className={`${size} animate-spin text-blue-400`}
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
    >
      <circle
        className="opacity-25"
        cx="12"
        cy="12"
        r="10"
        stroke="currentColor"
        strokeWidth="4"
      />
      <path
        className="opacity-75"
        fill="currentColor"
        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
      />
    </svg>
  );
}

export default ProcessingScreen;
