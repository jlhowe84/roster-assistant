function RawPreview({ results, onBack }) {
  return (
    <div className="w-full">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-xl font-semibold text-white">Parsed Output</h2>
        <button
          onClick={onBack}
          className="px-4 py-2 text-sm bg-gray-800 hover:bg-gray-700 border border-gray-700 text-gray-300 rounded-md transition-colors cursor-pointer"
        >
          Back to Import
        </button>
      </div>

      <div className="space-y-4">
        {results.files.map((file) => (
          <div
            key={file.name}
            className="bg-[#1a1b23] border border-gray-800 rounded-lg overflow-hidden"
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-gray-800">
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium text-gray-200">
                  {file.name}
                </span>
                <span
                  className={`px-2 py-0.5 text-xs rounded ${
                    file.status === 'success'
                      ? 'bg-green-500/20 text-green-400'
                      : 'bg-red-500/20 text-red-400'
                  }`}
                >
                  {file.status}
                </span>
              </div>
              <span className="text-xs text-gray-500">{file.type}</span>
            </div>
            <div className="p-4 overflow-x-auto">
              {file.status === 'error' ? (
                <p className="text-sm text-red-400">{file.error}</p>
              ) : (
                <pre className="text-xs text-gray-400 whitespace-pre-wrap break-words max-h-96 overflow-y-auto">
                  {typeof file.raw === 'string'
                    ? file.raw
                    : JSON.stringify(file.raw, null, 2)}
                </pre>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default RawPreview;
