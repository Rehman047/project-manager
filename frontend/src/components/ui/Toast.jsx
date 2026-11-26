// Shared toast component.
export default function Toast({ message, onClose }) { if (!message) return null; return <div className="fixed bottom-4 right-4 rounded border border-blue-100 bg-white px-4 py-3 text-slate-900 shadow-lg">{message}<button className="ml-3 text-blue-700 hover:text-blue-900" onClick={onClose}>×</button></div>; }
