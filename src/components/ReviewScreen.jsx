import { useState, useEffect, useMemo, useCallback } from 'react';
import TeamNavigator from './TeamNavigator';
import RosterGrid from './RosterGrid';
import AddSubjectModal from './AddSubjectModal';
import DuplicateResolver from './DuplicateResolver';
import ExportConfirmModal from './ExportConfirmModal';
import ExportSuccessModal from './ExportSuccessModal';
import SettingsWarningModal from './SettingsWarningModal';
import Toast from './Toast';

function ReviewScreen({ records: initialRecords, settings, jobId, onStartOver, onAddMoreFiles }) {
  const [records, setRecords] = useState(initialRecords);
  const [selectedTeam, setSelectedTeam] = useState(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [duplicateResolve, setDuplicateResolve] = useState(null);
  const [toast, setToast] = useState(null);

  // Export state
  const [exporting, setExporting] = useState(false);
  const [showExportConfirm, setShowExportConfirm] = useState(false);
  const [showSettingsWarning, setShowSettingsWarning] = useState(null);
  const [exportResult, setExportResult] = useState(null);

  // Auto-save session and job when records change
  useEffect(() => {
    window.electronAPI.saveSession({ records, settings, jobId });
    if (jobId) {
      window.electronAPI.updateJobRecords(jobId, records);
    }
  }, [records, settings, jobId]);

  // Stats
  const stats = useMemo(() => {
    const players = records.filter((r) => r.role === 'Player').length;
    const coaches = records.filter((r) => r.role === 'Coach').length;
    const flagged = records.filter((r) => r.needs_review).length;
    const duplicates = records.filter((r) => r.duplicate_flag).length;
    return { total: records.length, players, coaches, flagged, duplicates };
  }, [records]);

  // Team list grouped by division
  const teams = useMemo(() => {
    const teamMap = new Map();
    for (const r of records) {
      const div = r.division || 'Unknown Division';
      const team = r.team_name || null;
      const key = `${div}||${team || ''}`;
      if (!teamMap.has(key)) {
        teamMap.set(key, { division: div, team_name: team, count: 0, hasReview: false, hasDuplicate: false });
      }
      const entry = teamMap.get(key);
      entry.count++;
      if (r.needs_review) entry.hasReview = true;
      if (r.duplicate_flag) entry.hasDuplicate = true;
    }
    // Group by division
    const divMap = new Map();
    for (const t of teamMap.values()) {
      if (!divMap.has(t.division)) divMap.set(t.division, []);
      divMap.get(t.division).push(t);
    }
    return divMap;
  }, [records]);

  // Filtered records
  const filteredRecords = useMemo(() => {
    if (!selectedTeam) return records;
    return records.filter(
      (r) =>
        (r.division || '') === (selectedTeam.division || '') &&
        (r.team_name || '') === (selectedTeam.team_name || '')
    );
  }, [records, selectedTeam]);

  const showToast = useCallback((message, undoAction) => {
    setToast({ message, undoAction, id: Date.now() });
  }, []);

  const handleEdit = useCallback((id, field, value) => {
    setRecords((prev) => {
      const next = prev.map((r) => {
        if (r.id !== id) return r;
        const updated = { ...r, [field]: value };
        // If role changed to Player, clear coach_title
        if (field === 'role' && value === 'Player') {
          updated.coach_title = null;
        }
        // Recalculate needs_review unless manually reviewed
        if (!updated.manually_reviewed) {
          const conf = updated.confidence || {};
          updated.needs_review =
            (conf.name || 0) < 0.75 ||
            (conf.team || 0) < 0.75 ||
            (conf.email || 0) < 0.75 ||
            (conf.role || 0) < 0.75;
        }
        return updated;
      });
      // Recheck duplicates across full dataset
      recheckDuplicates(next);
      return next;
    });
  }, []);

  const handleDelete = useCallback((id) => {
    setRecords((prev) => {
      const idx = prev.findIndex((r) => r.id === id);
      if (idx === -1) return prev;
      const deleted = prev[idx];
      const next = prev.filter((r) => r.id !== id);
      recheckDuplicates(next);

      showToast(`Deleted ${deleted.first_name || ''} ${deleted.last_name || ''}`.trim() || 'Row deleted', () => {
        setRecords((current) => {
          const restored = [...current];
          restored.splice(Math.min(idx, restored.length), 0, deleted);
          recheckDuplicates(restored);
          return restored;
        });
      });

      return next;
    });
  }, [showToast]);

  const handleToggleFlag = useCallback((id) => {
    setRecords((prev) =>
      prev.map((r) => {
        if (r.id !== id) return r;
        const newReview = !r.needs_review;
        return {
          ...r,
          needs_review: newReview,
          manually_reviewed: !newReview,
        };
      })
    );
  }, []);

  const handleAddSubject = useCallback((subject) => {
    setRecords((prev) => {
      const next = [...prev, subject];
      recheckDuplicates(next);
      return next;
    });
    setShowAddModal(false);
  }, []);

  const handleResolveDuplicate = useCallback((action, recordId, duplicateId) => {
    setRecords((prev) => {
      let next;
      if (action === 'keepThis') {
        next = prev.filter((r) => r.id !== duplicateId);
      } else if (action === 'keepOther') {
        next = prev.filter((r) => r.id !== recordId);
      } else {
        // keepBoth
        next = prev.map((r) => {
          if (r.id === recordId || r.id === duplicateId) {
            return { ...r, duplicate_flag: false, manually_reviewed: true };
          }
          return r;
        });
      }
      recheckDuplicates(next);
      return next;
    });
    setDuplicateResolve(null);
  }, []);

  const doExport = useCallback(async () => {
    setExporting(true);
    setShowExportConfirm(false);
    setShowSettingsWarning(null);
    try {
      const result = await window.electronAPI.exportCsv(records, settings);
      if (result.cancelled) {
        // User cancelled save dialog
      } else if (result.success) {
        setExportResult(result);
      } else {
        showToast(result.error || 'Export failed');
      }
    } catch (err) {
      showToast(err.message || 'Export failed');
    } finally {
      setExporting(false);
    }
  }, [records, settings, showToast]);

  const handleExportClick = useCallback(() => {
    // Pre-export validation: check settings
    const warnings = [];
    if (!settings.organization_name) {
      warnings.push('Organization name is not set. The Organization column will be blank.');
    }
    if (!settings.year) {
      warnings.push('Year is not set. The Year column will be blank.');
    }

    if (warnings.length > 0) {
      setShowSettingsWarning(warnings);
      return;
    }

    // Check for flags/duplicates
    if (stats.flagged > 0 || stats.duplicates > 0) {
      setShowExportConfirm(true);
      return;
    }

    doExport();
  }, [settings, stats, doExport]);

  const handleSettingsWarningContinue = useCallback(() => {
    setShowSettingsWarning(null);
    if (stats.flagged > 0 || stats.duplicates > 0) {
      setShowExportConfirm(true);
    } else {
      doExport();
    }
  }, [stats, doExport]);

  const handleBackClick = () => {
    if (confirm('Are you sure you want to start over? Unsaved changes will be lost.')) {
      onStartOver();
    }
  };

  const orgDisplay = [settings?.organization_name, settings?.year].filter(Boolean).join(' \u2014 ');

  return (
    <div className="flex flex-col h-screen bg-[#0f1117] text-gray-100">
      {/* Top Bar */}
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-gray-800 bg-[#13141b] flex-shrink-0">
        <div className="flex items-center gap-3">
          <button
            onClick={handleBackClick}
            className="p-1.5 rounded hover:bg-gray-800 text-gray-400 hover:text-gray-200 cursor-pointer"
            title="Start Over"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="15 18 9 12 15 6" />
            </svg>
          </button>
          <span className="text-sm font-semibold text-blue-400">ROSTER ASSISTANT</span>
          {onAddMoreFiles && (
            <button
              onClick={onAddMoreFiles}
              className="ml-2 px-3 py-1 text-xs bg-gray-800 hover:bg-gray-700 border border-gray-700 text-gray-300 rounded cursor-pointer"
            >
              + Add Files
            </button>
          )}
        </div>

        {orgDisplay && (
          <span className="text-sm text-gray-300 font-medium">{orgDisplay}</span>
        )}

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-3 text-xs text-gray-400">
            <span><span className="text-blue-400 font-semibold">{stats.players}</span> Players</span>
            <span className="text-gray-700">|</span>
            <span><span className="text-emerald-400 font-semibold">{stats.coaches}</span> Coaches</span>
            <span className="text-gray-700">|</span>
            <span><span className={stats.flagged > 0 ? 'text-amber-400 font-semibold' : 'text-gray-500 font-semibold'}>{stats.flagged}</span> Flagged</span>
            <span className="text-gray-700">|</span>
            <span><span className={stats.duplicates > 0 ? 'text-red-400 font-semibold' : 'text-gray-500 font-semibold'}>{stats.duplicates}</span> Duplicates</span>
          </div>
          <button
            onClick={handleExportClick}
            disabled={exporting}
            className="relative px-4 py-1.5 bg-blue-500 hover:bg-blue-600 disabled:opacity-50 text-white text-sm font-medium rounded-md transition-colors cursor-pointer"
          >
            {exporting ? 'Exporting...' : 'Export CSV'}
            {(stats.flagged > 0 || stats.duplicates > 0) && (
              <span className="absolute -top-1.5 -right-1.5 w-4 h-4 bg-amber-500 rounded-full text-[10px] font-bold flex items-center justify-center text-black">
                !
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex flex-1 overflow-hidden">
        <TeamNavigator
          teams={teams}
          selectedTeam={selectedTeam}
          onSelectTeam={setSelectedTeam}
          totalCount={records.length}
        />

        <div className="flex-1 flex flex-col min-w-0">
          <div className="flex items-center justify-between px-4 py-2 border-b border-gray-800 bg-[#0f1117]">
            <span className="text-xs text-gray-500">
              Showing {filteredRecords.length} of {records.length} subjects
            </span>
          </div>

          <div className="flex-1 relative">
            <RosterGrid
              records={filteredRecords}
              allRecords={records}
              onEdit={handleEdit}
              onDelete={handleDelete}
              onToggleFlag={handleToggleFlag}
              onResolveDuplicate={(id) => {
                const record = records.find((r) => r.id === id);
                if (record) setDuplicateResolve(record);
              }}
            />

            {/* Add Subject FAB */}
            <button
              onClick={() => setShowAddModal(true)}
              className="absolute bottom-6 right-6 px-4 py-2.5 bg-blue-500 hover:bg-blue-600 text-white text-sm font-medium rounded-lg shadow-lg transition-colors cursor-pointer flex items-center gap-2 z-10"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
              Add Subject
            </button>
          </div>
        </div>
      </div>

      {showAddModal && (
        <AddSubjectModal
          selectedTeam={selectedTeam}
          onAdd={handleAddSubject}
          onClose={() => setShowAddModal(false)}
        />
      )}

      {duplicateResolve && (
        <DuplicateResolver
          record={duplicateResolve}
          allRecords={records}
          onResolve={handleResolveDuplicate}
          onClose={() => setDuplicateResolve(null)}
        />
      )}

      {showExportConfirm && (
        <ExportConfirmModal
          flagged={stats.flagged}
          duplicates={stats.duplicates}
          onExport={doExport}
          onCancel={() => setShowExportConfirm(false)}
        />
      )}

      {showSettingsWarning && (
        <SettingsWarningModal
          warnings={showSettingsWarning}
          onContinue={handleSettingsWarningContinue}
          onCancel={() => setShowSettingsWarning(null)}
        />
      )}

      {exportResult && (
        <ExportSuccessModal
          fileName={exportResult.fileName}
          filePath={exportResult.filePath}
          stats={exportResult.stats}
          onNewExport={() => {
            setExportResult(null);
            onStartOver();
          }}
          onClose={() => setExportResult(null)}
        />
      )}

      {toast && (
        <Toast
          key={toast.id}
          message={toast.message}
          onUndo={toast.undoAction}
          onDismiss={() => setToast(null)}
        />
      )}
    </div>
  );
}

function recheckDuplicates(records) {
  // Clear existing flags (except manually reviewed)
  for (const r of records) {
    if (!r.manually_reviewed) {
      r.duplicate_flag = false;
      delete r.duplicate_of;
    }
  }

  const keyMap = new Map();
  records.forEach((record, index) => {
    if (record.manually_reviewed && !record.duplicate_flag) return;
    const key = [
      (record.division || '').toLowerCase().trim(),
      (record.team_name || '').toLowerCase().trim(),
      (record.first_name || '').toLowerCase().trim(),
      (record.last_name || '').toLowerCase().trim(),
    ].join('|');
    if (!keyMap.has(key)) keyMap.set(key, []);
    keyMap.get(key).push(index);
  });

  for (const [, group] of keyMap) {
    if (group.length > 1) {
      for (const idx of group) {
        if (!records[idx].manually_reviewed) {
          records[idx].duplicate_flag = true;
          records[idx].duplicate_of = group[0] === idx ? group[1] : group[0];
        }
      }
    }
  }
}

export default ReviewScreen;
