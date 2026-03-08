import { useState } from 'react';

function AddSubjectModal({ selectedTeam, onAdd, onClose }) {
  const [form, setForm] = useState({
    first_name: '',
    last_name: '',
    role: 'Player',
    coach_title: null,
    division: selectedTeam?.division || '',
    team_name: selectedTeam?.team_name || '',
    grade: '',
    email: '',
    email_2: '',
    phone_1: '',
  });

  const update = (field, value) => setForm((f) => ({ ...f, [field]: value }));

  const handleSubmit = (e) => {
    e.preventDefault();
    const record = {
      ...form,
      email: form.email || null,
      email_2: form.email_2 || null,
      phone_1: form.phone_1 || null,
      phone_2: null,
      grade: form.grade || null,
      division: form.division || null,
      team_name: form.team_name || null,
      coach_title: form.role === 'Coach' ? form.coach_title : null,
      organization: null,
      confidence: { name: 1.0, team: 1.0, email: 1.0, role: 1.0 },
      needs_review: false,
      duplicate_flag: false,
      manually_reviewed: true,
      source_file: 'Manual Entry',
      id: crypto.randomUUID(),
      year: null,
      group: '',
      teacher: '',
      homeroom: form.division || '',
      custom_data_3: '',
    };
    onAdd(record);
  };

  return (
    <>
      <div className="fixed inset-0 bg-black/50 z-40" onClick={onClose} />
      <div className="fixed inset-0 flex items-center justify-center z-50 p-4">
        <div className="bg-[#1a1b23] border border-gray-800 rounded-xl w-full max-w-md shadow-2xl">
          <div className="flex items-center justify-between px-5 py-4 border-b border-gray-800">
            <h3 className="text-base font-semibold text-white">Add Subject</h3>
            <button onClick={onClose} className="p-1 rounded hover:bg-gray-800 text-gray-400 hover:text-gray-200 cursor-pointer">
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </div>

          <form onSubmit={handleSubmit} className="px-5 py-4 space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <Field label="First Name" value={form.first_name} onChange={(v) => update('first_name', v)} required />
              <Field label="Last Name" value={form.last_name} onChange={(v) => update('last_name', v)} />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-gray-400 mb-1">Type</label>
                <select
                  value={form.role}
                  onChange={(e) => update('role', e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-[#0f1117] border border-gray-700 rounded text-sm text-gray-100 focus:outline-none focus:border-blue-500"
                >
                  <option>Player</option>
                  <option>Coach</option>
                </select>
              </div>
              {form.role === 'Coach' && (
                <div>
                  <label className="block text-xs font-medium text-gray-400 mb-1">Coach Title</label>
                  <select
                    value={form.coach_title || 'Coach'}
                    onChange={(e) => update('coach_title', e.target.value)}
                    className="w-full px-2.5 py-1.5 bg-[#0f1117] border border-gray-700 rounded text-sm text-gray-100 focus:outline-none focus:border-blue-500"
                  >
                    <option>Coach</option>
                    <option>Head Coach</option>
                    <option>Assistant Coach</option>
                  </select>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Division" value={form.division} onChange={(v) => update('division', v)} />
              <Field label="Team Name" value={form.team_name} onChange={(v) => update('team_name', v)} />
            </div>

            <Field label="Grade" value={form.grade} onChange={(v) => update('grade', v)} />

            <div className="grid grid-cols-2 gap-3">
              <Field label="Email" value={form.email} onChange={(v) => update('email', v)} />
              <Field label="Email 2" value={form.email_2} onChange={(v) => update('email_2', v)} />
            </div>

            <Field label="Phone" value={form.phone_1} onChange={(v) => update('phone_1', v)} />

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-sm bg-gray-800 hover:bg-gray-700 border border-gray-700 text-gray-300 rounded-md cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-sm bg-blue-500 hover:bg-blue-600 text-white font-medium rounded-md cursor-pointer"
              >
                Add Subject
              </button>
            </div>
          </form>
        </div>
      </div>
    </>
  );
}

function Field({ label, value, onChange, required }) {
  return (
    <div>
      <label className="block text-xs font-medium text-gray-400 mb-1">{label}</label>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required={required}
        className="w-full px-2.5 py-1.5 bg-[#0f1117] border border-gray-700 rounded text-sm text-gray-100 focus:outline-none focus:border-blue-500"
      />
    </div>
  );
}

export default AddSubjectModal;
