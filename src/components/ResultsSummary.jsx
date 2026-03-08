function ResultsSummary({ records, onStartOver, onReview }) {
  const total = records.length;
  const players = records.filter((r) => r.role === 'Player').length;
  const coaches = records.filter((r) => r.role === 'Coach').length;
  const needsReview = records.filter((r) => r.needs_review).length;
  const duplicates = records.filter((r) => r.duplicate_flag).length;
  const duplicatePairs = Math.floor(duplicates / 2);

  return (
    <div className="w-full max-w-lg mx-auto">
      <div className="text-center mb-8">
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-green-500/15 mb-4">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="28"
            height="28"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="text-green-400"
          >
            <polyline points="20 6 9 17 4 12" />
          </svg>
        </div>
        <h2 className="text-xl font-semibold text-white">
          Processing Complete
        </h2>
        <p className="text-gray-400 text-sm mt-1">
          {total} subjects extracted from roster files
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 mb-8">
        <StatCard label="Players" value={players} color="text-blue-400" />
        <StatCard label="Coaches" value={coaches} color="text-emerald-400" />
        <StatCard
          label="Needs Review"
          value={needsReview}
          color={needsReview > 0 ? 'text-amber-400' : 'text-gray-400'}
        />
        <StatCard
          label="Duplicate Pairs"
          value={duplicatePairs}
          color={duplicatePairs > 0 ? 'text-red-400' : 'text-gray-400'}
        />
      </div>

      <div className="flex flex-col gap-3">
        <button
          onClick={onReview}
          className="w-full py-3 bg-blue-500 hover:bg-blue-600 text-white font-semibold rounded-lg text-sm cursor-pointer transition-colors"
        >
          Review Roster
        </button>
        <button
          onClick={onStartOver}
          className="w-full py-3 bg-gray-800 hover:bg-gray-700 border border-gray-700 text-gray-300 font-medium rounded-lg text-sm transition-colors cursor-pointer"
        >
          Start Over
        </button>
      </div>
    </div>
  );
}

function StatCard({ label, value, color }) {
  return (
    <div className="bg-[#1a1b23] border border-gray-800 rounded-lg px-4 py-4 text-center">
      <p className={`text-2xl font-bold ${color}`}>{value}</p>
      <p className="text-xs text-gray-500 mt-1">{label}</p>
    </div>
  );
}

export default ResultsSummary;
