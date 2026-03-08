function ExportSuccessModal({ fileName, filePath, stats, onNewExport, onClose }) {
  return (
    <>
      <div className="fixed inset-0 bg-black/50 z-40" onClick={onClose} />
      <div className="fixed inset-0 flex items-center justify-center z-50 p-4">
        <div className="bg-[#1a1b23] border border-gray-800 rounded-xl w-full max-w-md shadow-2xl">
          <div className="px-5 py-6 text-center">
            <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-green-500/15 mb-4">
              <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-green-400">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            </div>
            <h3 className="text-lg font-semibold text-white mb-1">Export Complete</h3>
            <p className="text-sm text-gray-400 break-all">{filePath}</p>
          </div>

          <div className="px-5 pb-4">
            <div className="grid grid-cols-2 gap-2 text-sm">
              <div className="bg-[#0f1117] rounded px-3 py-2 text-center">
                <span className="text-blue-400 font-semibold">{stats.players}</span>
                <span className="text-gray-500 ml-1">Players</span>
              </div>
              <div className="bg-[#0f1117] rounded px-3 py-2 text-center">
                <span className="text-emerald-400 font-semibold">{stats.coaches}</span>
                <span className="text-gray-500 ml-1">Coaches</span>
              </div>
              <div className="bg-[#0f1117] rounded px-3 py-2 text-center">
                <span className="text-gray-300 font-semibold">{stats.extraSlots}</span>
                <span className="text-gray-500 ml-1">Extra slots</span>
              </div>
              <div className="bg-[#0f1117] rounded px-3 py-2 text-center">
                <span className="text-gray-300 font-semibold">{stats.teams}</span>
                <span className="text-gray-500 ml-1">Teams</span>
              </div>
            </div>
            <p className="text-xs text-gray-500 mt-2 text-center">
              {stats.totalRows} total rows written
            </p>
          </div>

          <div className="flex items-center gap-2 px-5 py-4 border-t border-gray-800">
            <button
              onClick={onNewExport}
              className="flex-1 py-2.5 bg-gray-800 hover:bg-gray-700 border border-gray-700 text-gray-300 text-sm font-medium rounded-md cursor-pointer"
            >
              Export Another Roster
            </button>
            <button
              onClick={onClose}
              className="flex-1 py-2.5 bg-blue-500 hover:bg-blue-600 text-white text-sm font-medium rounded-md cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </>
  );
}

export default ExportSuccessModal;
