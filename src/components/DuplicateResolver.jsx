function DuplicateResolver({ record, allRecords, onResolve, onClose }) {
  const duplicateIdx = record.duplicate_of;
  const duplicate = typeof duplicateIdx === 'number' ? allRecords[duplicateIdx] : null;

  // Fallback: find by matching fields if index doesn't match
  const actualDuplicate = duplicate || allRecords.find(
    (r) =>
      r.id !== record.id &&
      (r.first_name || '').toLowerCase() === (record.first_name || '').toLowerCase() &&
      (r.last_name || '').toLowerCase() === (record.last_name || '').toLowerCase() &&
      (r.division || '').toLowerCase() === (record.division || '').toLowerCase() &&
      (r.team_name || '').toLowerCase() === (record.team_name || '').toLowerCase()
  );

  if (!actualDuplicate) {
    return (
      <>
        <div className="fixed inset-0 bg-black/50 z-40" onClick={onClose} />
        <div className="fixed inset-0 flex items-center justify-center z-50 p-4">
          <div className="bg-[#1a1b23] border border-gray-800 rounded-xl w-full max-w-md shadow-2xl p-6 text-center">
            <p className="text-gray-300 text-sm mb-4">Could not find the duplicate record. It may have been deleted.</p>
            <button
              onClick={() => onResolve('keepBoth', record.id, record.id)}
              className="px-4 py-2 text-sm bg-gray-800 hover:bg-gray-700 border border-gray-700 text-gray-300 rounded-md cursor-pointer"
            >
              Clear Flag
            </button>
          </div>
        </div>
      </>
    );
  }

  const fields = [
    { label: 'Name', get: (r) => [r.first_name, r.last_name].filter(Boolean).join(' ') || '\u2014' },
    { label: 'Role', get: (r) => r.role + (r.coach_title ? ` (${r.coach_title})` : '') },
    { label: 'Division', get: (r) => r.division || '\u2014' },
    { label: 'Team', get: (r) => r.team_name || '\u2014' },
    { label: 'Grade', get: (r) => r.grade || '\u2014' },
    { label: 'Email', get: (r) => r.email || '\u2014' },
    { label: 'Phone', get: (r) => r.phone_1 || '\u2014' },
    { label: 'Source', get: (r) => r.source_file || '\u2014' },
  ];

  return (
    <>
      <div className="fixed inset-0 bg-black/50 z-40" onClick={onClose} />
      <div className="fixed inset-0 flex items-center justify-center z-50 p-4">
        <div className="bg-[#1a1b23] border border-gray-800 rounded-xl w-full max-w-2xl shadow-2xl">
          <div className="px-5 py-4 border-b border-gray-800">
            <h3 className="text-base font-semibold text-white">Resolve Duplicate</h3>
            <p className="text-xs text-gray-400 mt-1">These records appear to be duplicates. Choose how to resolve.</p>
          </div>

          <div className="px-5 py-4">
            <div className="grid grid-cols-[100px_1fr_1fr] gap-x-4 gap-y-1.5 text-sm">
              <div className="text-gray-600 text-xs font-medium" />
              <div className="text-blue-400 text-xs font-medium pb-1">Current Record</div>
              <div className="text-amber-400 text-xs font-medium pb-1">Duplicate Record</div>

              {fields.map(({ label, get }) => (
                <FieldRow key={label} label={label} a={get(record)} b={get(actualDuplicate)} />
              ))}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 px-5 py-4 border-t border-gray-800">
            <button
              onClick={() => onResolve('keepBoth', record.id, actualDuplicate.id)}
              className="px-3 py-1.5 text-sm bg-gray-800 hover:bg-gray-700 border border-gray-700 text-gray-300 rounded-md cursor-pointer"
            >
              Keep Both
            </button>
            <button
              onClick={() => onResolve('keepOther', record.id, actualDuplicate.id)}
              className="px-3 py-1.5 text-sm bg-gray-800 hover:bg-gray-700 border border-gray-700 text-amber-400 rounded-md cursor-pointer"
            >
              Keep Duplicate
            </button>
            <button
              onClick={() => onResolve('keepThis', record.id, actualDuplicate.id)}
              className="px-3 py-1.5 text-sm bg-blue-500 hover:bg-blue-600 text-white font-medium rounded-md cursor-pointer"
            >
              Keep This One
            </button>
          </div>
        </div>
      </div>
    </>
  );
}

function FieldRow({ label, a, b }) {
  const differ = a !== b;
  return (
    <>
      <div className="text-gray-500 text-xs py-1">{label}</div>
      <div className={`text-sm py-1 ${differ ? 'text-gray-100' : 'text-gray-400'}`}>{a}</div>
      <div className={`text-sm py-1 ${differ ? 'text-gray-100' : 'text-gray-400'}`}>{b}</div>
    </>
  );
}

export default DuplicateResolver;
