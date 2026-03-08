function SettingsWarningModal({ warnings, onContinue, onCancel }) {
  return (
    <>
      <div className="fixed inset-0 bg-black/50 z-40" onClick={onCancel} />
      <div className="fixed inset-0 flex items-center justify-center z-50 p-4">
        <div className="bg-[#1a1b23] border border-gray-800 rounded-xl w-full max-w-sm shadow-2xl">
          <div className="px-5 py-4 border-b border-gray-800">
            <h3 className="text-base font-semibold text-white">Missing Settings</h3>
          </div>
          <div className="px-5 py-4 space-y-2">
            {warnings.map((w, i) => (
              <p key={i} className="text-sm text-amber-400">{w}</p>
            ))}
            <p className="text-sm text-gray-400 mt-2">Continue anyway?</p>
          </div>
          <div className="flex items-center justify-end gap-2 px-5 py-4 border-t border-gray-800">
            <button
              onClick={onCancel}
              className="px-4 py-2 text-sm bg-gray-800 hover:bg-gray-700 border border-gray-700 text-gray-300 rounded-md cursor-pointer"
            >
              Cancel
            </button>
            <button
              onClick={onContinue}
              className="px-4 py-2 text-sm bg-blue-500 hover:bg-blue-600 text-white font-medium rounded-md cursor-pointer"
            >
              Continue
            </button>
          </div>
        </div>
      </div>
    </>
  );
}

export default SettingsWarningModal;
