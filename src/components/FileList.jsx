function formatSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function getTypeBadge(name) {
  const ext = name.slice(name.lastIndexOf('.') + 1).toLowerCase();
  const map = {
    csv: { label: 'CSV', color: 'bg-green-500/20 text-green-400' },
    xlsx: { label: 'Excel', color: 'bg-emerald-500/20 text-emerald-400' },
    xls: { label: 'Excel', color: 'bg-emerald-500/20 text-emerald-400' },
    pdf: { label: 'PDF', color: 'bg-red-500/20 text-red-400' },
  };
  return map[ext] || { label: ext.toUpperCase(), color: 'bg-gray-500/20 text-gray-400' };
}

function FileList({ files, onRemove }) {
  return (
    <div className="w-full mt-6 space-y-2">
      {files.map((file) => {
        const badge = getTypeBadge(file.name);
        return (
          <div
            key={file.name}
            className={`flex items-center justify-between px-4 py-3 rounded-lg ${
              file.error
                ? 'bg-red-500/10 border border-red-500/30'
                : 'bg-[#1a1b23] border border-gray-800'
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <span
                className={`px-2 py-0.5 text-xs font-medium rounded ${badge.color}`}
              >
                {badge.label}
              </span>
              <div className="min-w-0">
                <p className="text-sm text-gray-200 truncate">{file.name}</p>
                {file.error ? (
                  <p className="text-xs text-red-400 mt-0.5">{file.error}</p>
                ) : (
                  <p className="text-xs text-gray-500">{formatSize(file.size)}</p>
                )}
              </div>
            </div>
            <button
              onClick={() => onRemove(file.name)}
              className="ml-3 p-1 rounded hover:bg-gray-800 text-gray-500 hover:text-gray-300 transition-colors flex-shrink-0 cursor-pointer"
              title="Remove file"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </div>
        );
      })}
    </div>
  );
}

export default FileList;
