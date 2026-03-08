import { useState, useEffect } from 'react';

function SettingsDrawer({ open, onClose }) {
  const [settings, setSettings] = useState({
    organization_name: '',
    year: '',
    extra_player_count: 5,
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      window.electronAPI.getSettings().then(setSettings);
    }
  }, [open]);

  const handleSave = async () => {
    setSaving(true);
    try {
      for (const [key, value] of Object.entries(settings)) {
        await window.electronAPI.setSetting(key, value);
      }
    } finally {
      setSaving(false);
      onClose();
    }
  };

  if (!open) return null;

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/50 z-40"
        onClick={onClose}
      />

      {/* Drawer */}
      <div className="fixed top-0 right-0 h-full w-96 bg-[#1a1b23] border-l border-gray-800 z-50 flex flex-col shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-800">
          <h2 className="text-lg font-semibold text-white">Settings</h2>
          <button
            onClick={onClose}
            className="p-1 rounded hover:bg-gray-800 text-gray-400 hover:text-gray-200 cursor-pointer"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="18"
              height="18"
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

        <div className="flex-1 px-6 py-6 space-y-5 overflow-y-auto">
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1.5">
              Organization Name
            </label>
            <input
              type="text"
              value={settings.organization_name}
              onChange={(e) =>
                setSettings((s) => ({ ...s, organization_name: e.target.value }))
              }
              className="w-full px-3 py-2 bg-[#0f1117] border border-gray-700 rounded-md text-gray-100 text-sm focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
              placeholder="e.g. Spring Valley Soccer League"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1.5">
              Year
            </label>
            <input
              type="text"
              value={settings.year}
              onChange={(e) =>
                setSettings((s) => ({ ...s, year: e.target.value }))
              }
              className="w-full px-3 py-2 bg-[#0f1117] border border-gray-700 rounded-md text-gray-100 text-sm focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
              placeholder="e.g. 2026"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1.5">
              Extra Players Per Team
            </label>
            <input
              type="number"
              min={0}
              max={20}
              value={settings.extra_player_count}
              onChange={(e) =>
                setSettings((s) => ({
                  ...s,
                  extra_player_count: Math.min(20, Math.max(0, parseInt(e.target.value) || 0)),
                }))
              }
              className="w-full px-3 py-2 bg-[#0f1117] border border-gray-700 rounded-md text-gray-100 text-sm focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
            />
            <p className="text-xs text-gray-500 mt-1">
              Number of blank player slots to add per team (0-20)
            </p>
          </div>
        </div>

        <div className="px-6 py-4 border-t border-gray-800">
          <button
            onClick={handleSave}
            disabled={saving}
            className="w-full py-2.5 bg-blue-500 hover:bg-blue-600 disabled:opacity-50 text-white font-medium rounded-md transition-colors text-sm cursor-pointer"
          >
            {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </div>
    </>
  );
}

export default SettingsDrawer;
