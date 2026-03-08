import { useState, useEffect } from 'react';

function JobHistory({ onLoadJob, onClose }) {
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [confirmDelete, setConfirmDelete] = useState(null);

  useEffect(() => {
    window.electronAPI.listJobs().then((list) => {
      setJobs(list);
      setLoading(false);
    });
  }, []);

  const handleDelete = async (jobId) => {
    await window.electronAPI.deleteJob(jobId);
    setJobs((prev) => prev.filter((j) => j.id !== jobId));
    setConfirmDelete(null);
  };

  const handleLoad = async (jobId) => {
    const job = await window.electronAPI.getJob(jobId);
    if (job) {
      onLoadJob(job);
    }
  };

  const formatDate = (iso) => {
    const d = new Date(iso);
    return d.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  };

  return (
    <>
      <div className="fixed inset-0 bg-black/50 z-40" onClick={onClose} />
      <div className="fixed inset-0 flex items-center justify-center z-50 p-4">
        <div className="bg-[#1a1b23] border border-gray-800 rounded-xl w-full max-w-lg shadow-2xl max-h-[80vh] flex flex-col">
          <div className="flex items-center justify-between px-5 py-4 border-b border-gray-800">
            <h3 className="text-base font-semibold text-white">Job History</h3>
            <button
              onClick={onClose}
              className="p-1 rounded hover:bg-gray-800 text-gray-400 hover:text-gray-200 cursor-pointer"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-5 py-3">
            {loading && (
              <p className="text-sm text-gray-500 text-center py-8">Loading...</p>
            )}

            {!loading && jobs.length === 0 && (
              <p className="text-sm text-gray-500 text-center py-8">
                No previous jobs found. Process a roster file to create your first job.
              </p>
            )}

            <div className="space-y-2">
              {jobs.map((job) => (
                <div
                  key={job.id}
                  className="bg-[#0f1117] border border-gray-800 rounded-lg px-4 py-3 hover:border-gray-700 transition-colors"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <h4 className="text-sm font-medium text-white truncate">
                        {job.name}
                      </h4>
                      <div className="flex items-center gap-3 mt-1 text-xs text-gray-500">
                        <span>{job.fileCount} file{job.fileCount !== 1 ? 's' : ''}</span>
                        <span className="text-gray-700">|</span>
                        <span>{job.recordCount} records</span>
                        <span className="text-gray-700">|</span>
                        <span>{formatDate(job.updated_at)}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      <button
                        onClick={() => handleLoad(job.id)}
                        className="px-3 py-1.5 text-xs bg-blue-500 hover:bg-blue-600 text-white font-medium rounded cursor-pointer"
                      >
                        Open
                      </button>
                      {confirmDelete === job.id ? (
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => handleDelete(job.id)}
                            className="px-2 py-1.5 text-xs bg-red-500 hover:bg-red-600 text-white font-medium rounded cursor-pointer"
                          >
                            Confirm
                          </button>
                          <button
                            onClick={() => setConfirmDelete(null)}
                            className="px-2 py-1.5 text-xs bg-gray-700 hover:bg-gray-600 text-gray-300 rounded cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => setConfirmDelete(job.id)}
                          className="p-1.5 rounded hover:bg-gray-800 text-gray-500 hover:text-red-400 cursor-pointer"
                          title="Delete job"
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <polyline points="3 6 5 6 21 6" />
                            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                          </svg>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

export default JobHistory;
