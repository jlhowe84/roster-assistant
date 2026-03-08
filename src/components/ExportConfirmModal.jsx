function ExportConfirmModal({ flagged, duplicates, onExport, onCancel }) {
  return (
    <>
      <div className="fixed inset-0 bg-black/50 z-40" onClick={onCancel} />
      <div className="fixed inset-0 flex items-center justify-center z-50 p-4">
        <div className="bg-[#1a1b23] border border-gray-800 rounded-xl w-full max-w-sm shadow-2xl">
          <div className="px-5 py-4 border-b border-gray-800">
            <h3 className="text-base font-semibold text-white">Export with warnings?</h3>
          </div>
          <div className="px-5 py-4">
            <p className="text-sm text-gray-300">
              You have{' '}
              {flagged > 0 && (
                <span className="text-amber-400 font-medium">{flagged} flagged record{flagged !== 1 ? 's' : ''}</span>
              )}
              {flagged > 0 && duplicates > 0 && ' and '}
              {duplicates > 0 && (
                <span className="text-red-400 font-medium">{duplicates} unresolved duplicate{duplicates !== 1 ? 's' : ''}</span>
              )}
              . Are you sure you want to export?
            </p>
          </div>
          <div className="flex items-center justify-end gap-2 px-5 py-4 border-t border-gray-800">
            <button
              onClick={onCancel}
              className="px-4 py-2 text-sm bg-gray-800 hover:bg-gray-700 border border-gray-700 text-gray-300 rounded-md cursor-pointer"
            >
              Go Back to Review
            </button>
            <button
              onClick={onExport}
              className="px-4 py-2 text-sm bg-blue-500 hover:bg-blue-600 text-white font-medium rounded-md cursor-pointer"
            >
              Export Anyway
            </button>
          </div>
        </div>
      </div>
    </>
  );
}

export default ExportConfirmModal;
