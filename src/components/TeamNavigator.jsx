function TeamNavigator({ teams, selectedTeam, onSelectTeam, totalCount }) {
  const isAllSelected = selectedTeam === null;

  return (
    <div className="w-[220px] flex-shrink-0 border-r border-gray-800 bg-[#13141b] overflow-y-auto">
      {/* All Teams */}
      <button
        onClick={() => onSelectTeam(null)}
        className={`w-full text-left px-3 py-2.5 text-sm border-b border-gray-800 cursor-pointer transition-colors ${
          isAllSelected
            ? 'bg-blue-500/15 text-blue-400 font-medium'
            : 'text-gray-300 hover:bg-gray-800/50'
        }`}
      >
        <div className="flex items-center justify-between">
          <span>All Teams</span>
          <span className="text-xs text-gray-500">{totalCount}</span>
        </div>
      </button>

      {/* Divisions and teams */}
      {Array.from(teams.entries()).map(([division, divTeams]) => (
        <div key={division}>
          <div className="px-3 py-1.5 text-[10px] font-semibold text-gray-500 uppercase tracking-wider bg-[#0f1117]">
            {division}
          </div>
          {divTeams.map((team) => {
            const isSelected =
              selectedTeam &&
              selectedTeam.division === team.division &&
              (selectedTeam.team_name || '') === (team.team_name || '');
            const label = team.team_name || division;

            return (
              <button
                key={`${team.division}||${team.team_name || ''}`}
                onClick={() => onSelectTeam({ division: team.division, team_name: team.team_name })}
                className={`w-full text-left px-3 py-2 text-sm cursor-pointer transition-colors ${
                  isSelected
                    ? 'bg-blue-500/15 text-blue-400'
                    : 'text-gray-400 hover:bg-gray-800/50 hover:text-gray-200'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="truncate pr-2">{label}</span>
                  <div className="flex items-center gap-1.5 flex-shrink-0">
                    {team.hasReview && (
                      <span className="w-2 h-2 rounded-full bg-amber-400" title="Has flagged records" />
                    )}
                    {team.hasDuplicate && (
                      <span className="w-2 h-2 rounded-full bg-red-400" title="Has duplicates" />
                    )}
                    <span className="text-xs text-gray-600">{team.count}</span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}

export default TeamNavigator;
