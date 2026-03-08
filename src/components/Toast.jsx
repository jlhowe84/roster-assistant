import { useEffect, useState } from 'react';

function Toast({ message, onUndo, onDismiss }) {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      setVisible(false);
      setTimeout(onDismiss, 300);
    }, 5000);
    return () => clearTimeout(timer);
  }, [onDismiss]);

  const handleUndo = () => {
    if (onUndo) onUndo();
    setVisible(false);
    setTimeout(onDismiss, 100);
  };

  return (
    <div
      className={`fixed bottom-6 left-1/2 -translate-x-1/2 z-50 transition-all duration-300 ${
        visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2'
      }`}
    >
      <div className="flex items-center gap-3 px-4 py-2.5 bg-[#1a1b23] border border-gray-700 rounded-lg shadow-xl text-sm">
        <span className="text-gray-300">{message}</span>
        {onUndo && (
          <button
            onClick={handleUndo}
            className="text-blue-400 hover:text-blue-300 font-medium cursor-pointer"
          >
            Undo
          </button>
        )}
      </div>
    </div>
  );
}

export default Toast;
