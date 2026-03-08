const Papa = require('papaparse');

const SNAP_COLUMNS = [
  'Reference Number',
  'Homeroom',
  'Group',
  'Teacher',
  'First Name',
  'Last Name',
  'Email',
  'Email 2',
  'Grade',
  'Email 3',
  'Organization',
  'Jersey Number',
  'Year',
  'Type',
  'Street',
  'City',
  'State',
  'Zip',
  'Phone 1',
  'Phone 2',
  'Mother',
  'Father',
  'Custom Data 1',
  'Custom Data 2',
  'Custom Data 3',
  'Custom Data 4',
  'Custom Data 5',
  'Custom Data 6',
  'Custom Data 7',
];

function assembleExport(records, settings) {
  // Work on a deep copy
  const rows = records.map((r) => ({ ...r }));

  // Step 1 — Recompute derived fields per team
  const teamMap = new Map();
  for (const r of rows) {
    const key = `${(r.division || '').trim()}||${(r.team_name || '').trim()}`;
    if (!teamMap.has(key)) teamMap.set(key, []);
    teamMap.get(key).push(r);
  }

  for (const [, teamRecords] of teamMap) {
    const division = teamRecords[0]?.division || '';
    const teamName = teamRecords[0]?.team_name || null;
    const coaches = teamRecords.filter((r) => r.role === 'Coach');

    // Build teacher string
    const teacherParts = coaches.map((c) => {
      const parts = [c.coach_title, c.first_name, c.last_name].filter(Boolean);
      return parts.join(' ');
    });
    const teacher = teacherParts.join(' & ');

    // Build group string
    const coachLastNames = coaches
      .map((c) => c.last_name || c.first_name || '')
      .filter(Boolean);
    const coachString = coachLastNames.join(' & ');

    let group = division;
    if (teamName) group += ` - ${teamName}`;
    if (coachString) group += ` - ${coachString}`;

    const homeroom = division;

    for (const r of teamRecords) {
      r.group = group;
      r.teacher = teacher;
      r.homeroom = homeroom;
      r.custom_data_3 = group;
    }
  }

  // Step 2 — Generate extra player rows
  const extraCount = settings.extra_player_count || 0;
  const extraRows = [];

  if (extraCount > 0) {
    for (const [, teamRecords] of teamMap) {
      const sample = teamRecords[0];
      for (let i = 0; i < extraCount; i++) {
        extraRows.push({
          first_name: 'Extra Player',
          last_name: String(i + 1),
          role: 'Player',
          coach_title: null,
          homeroom: sample.homeroom,
          group: sample.group,
          teacher: sample.teacher,
          custom_data_3: sample.custom_data_3,
          organization: settings.organization_name || '',
          year: settings.year || '',
          division: sample.division,
          team_name: sample.team_name,
          _isExtra: true,
          // blank fields
          email: '',
          email_2: '',
          phone_1: '',
          phone_2: '',
          grade: '',
        });
      }
    }
  }

  // Combine real + extra
  const allRows = [...rows, ...extraRows];

  // Step 3 & 4 — Sort
  allRows.sort((a, b) => {
    // By division
    const divCmp = (a.division || '').localeCompare(b.division || '');
    if (divCmp !== 0) return divCmp;

    // By team_name (nulls last)
    const aTeam = a.team_name || '\uffff';
    const bTeam = b.team_name || '\uffff';
    const teamCmp = aTeam.localeCompare(bTeam);
    if (teamCmp !== 0) return teamCmp;

    // Coaches first, then players, then extra players
    const roleOrder = (r) => {
      if (r.role === 'Coach') return 0;
      if (r._isExtra) return 2;
      return 1;
    };
    return roleOrder(a) - roleOrder(b);
  });

  // Step 5 — Map to SNAP columns with reference numbers
  const csvRows = allRows.map((r, idx) => ({
    'Reference Number': idx + 1,
    'Homeroom': r.homeroom || '',
    'Group': r.group || '',
    'Teacher': r.teacher || '',
    'First Name': r.first_name || '',
    'Last Name': r.last_name || '',
    'Email': r.email || '',
    'Email 2': r.email_2 || '',
    'Grade': r.grade || '',
    'Email 3': '',
    'Organization': settings.organization_name || '',
    'Jersey Number': '',
    'Year': settings.year || '',
    'Type': r.role || '',
    'Street': '',
    'City': '',
    'State': '',
    'Zip': '',
    'Phone 1': r.phone_1 || '',
    'Phone 2': r.phone_2 || '',
    'Mother': '',
    'Father': '',
    'Custom Data 1': '',
    'Custom Data 2': '',
    'Custom Data 3': r.custom_data_3 || '',
    'Custom Data 4': '',
    'Custom Data 5': '',
    'Custom Data 6': '',
    'Custom Data 7': '',
  }));

  // Step 6 — Serialize to CSV
  const csv = Papa.unparse(csvRows, { header: true, columns: SNAP_COLUMNS });

  // Compute stats for the result
  const realRows = allRows.filter((r) => !r._isExtra);
  const teamCount = teamMap.size;

  return {
    csv,
    stats: {
      players: realRows.filter((r) => r.role === 'Player').length,
      coaches: realRows.filter((r) => r.role === 'Coach').length,
      extraSlots: extraRows.length,
      teams: teamCount,
      totalRows: allRows.length,
    },
  };
}

module.exports = { assembleExport };
