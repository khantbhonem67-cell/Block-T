function Toast({ toast, onClose }) {
  if (!toast) return null;

  const styles = {
    success: "bg-green-500/20 border-green-500 text-green-200",
    error: "bg-red-500/20 border-red-500 text-red-200",
  };

  return (
    <div className={`fixed top-6 right-6 z-50 border p-4 rounded-xl shadow-lg ${styles[toast.type]}`}>
      <div className="flex items-center gap-4">
        <p className="font-medium">{toast.message}</p>
        <button onClick={onClose} className="text-lg leading-none">×</button>
      </div>
    </div>
  );
}

export default Toast;
