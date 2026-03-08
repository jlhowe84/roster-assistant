import { useState, useCallback } from 'react';

const ACCEPTED_EXTENSIONS = ['.csv', '.xlsx', '.xls', '.pdf'];

function getFileExtension(name) {
  return name.slice(name.lastIndexOf('.')).toLowerCase();
}

function DropZone({ onFilesAdded }) {
  const [dragging, setDragging] = useState(false);

  const handleDrop = useCallback(
    (e) => {
      e.preventDefault();
      setDragging(false);
      const droppedFiles = Array.from(e.dataTransfer.files)
        .filter((f) => ACCEPTED_EXTENSIONS.includes(getFileExtension(f.name)))
        .map((f) => ({
          name: f.name,
          path: window.electronAPI.getPathForFile(f),
          size: f.size,
        }));
      if (droppedFiles.length > 0) {
        onFilesAdded(droppedFiles);
      }
    },
    [onFilesAdded]
  );

  const handleDragOver = useCallback((e) => {
    e.preventDefault();
    setDragging(true);
  }, []);

  const handleDragLeave = useCallback((e) => {
    e.preventDefault();
    setDragging(false);
  }, []);

  const handleBrowse = async () => {
    const files = await window.electronAPI.openFileDialog();
    if (files.length > 0) {
      onFilesAdded(files);
    }
  };

  return (
    <div
      onDrop={handleDrop}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      className={`w-full border-2 border-dashed rounded-xl p-12 text-center transition-colors ${
        dragging
          ? 'border-blue-400 bg-blue-500/10'
          : 'border-gray-700 hover:border-gray-600 bg-[#13141b]'
      }`}
    >
      <div className="flex flex-col items-center gap-3">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="40"
          height="40"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="text-gray-500"
        >
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
          <polyline points="17 8 12 3 7 8" />
          <line x1="12" y1="3" x2="12" y2="15" />
        </svg>
        <p className="text-gray-400 text-sm">
          Drag & drop roster files here
        </p>
        <p className="text-gray-600 text-xs">
          CSV, Excel (.xlsx, .xls), or PDF
        </p>
        <button
          onClick={handleBrowse}
          className="mt-2 px-5 py-2 bg-gray-800 hover:bg-gray-700 border border-gray-700 text-gray-300 text-sm rounded-md transition-colors cursor-pointer"
        >
          Browse Files
        </button>
      </div>
    </div>
  );
}

export default DropZone;
