import { X } from 'lucide-react';

export default function Drawer({ open, children, onClose }) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-sm">
      <aside role="dialog" aria-modal="true" className="drawer-enter ml-auto h-full w-full max-w-md overflow-y-auto rounded-l-2xl bg-white p-6 shadow-2xl">
        <button type="button" onClick={onClose} aria-label="Close drawer" className="mb-4 grid h-9 w-9 place-items-center rounded-xl text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500">
          <X size={18} aria-hidden="true" />
        </button>
        {children}
      </aside>
    </div>
  );
}
