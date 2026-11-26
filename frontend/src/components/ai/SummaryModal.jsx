import { X } from 'lucide-react';

import Button from '../ui/Button';

// AI summary modal.
export default function SummaryModal({ summary, onClose }) {
  if (!summary) return null;
  return (
    <div className="fixed inset-0 z-40 grid place-items-center bg-slate-900/40 p-4 backdrop-blur-sm">
      <div role="dialog" aria-modal="true" className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl ring-1 ring-slate-900/10">
        <div className="-mx-6 -mt-6 mb-5 flex items-start justify-between gap-4 rounded-t-2xl bg-blue-600 px-6 py-4 text-white">
          <h2 className="text-xl font-semibold">{summary.headline}</h2>
          <button type="button" className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-white transition hover:bg-blue-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white" onClick={onClose} aria-label="Close dialog">
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <pre className="whitespace-pre-wrap text-sm leading-6 text-slate-700">{summary.standup_markdown}</pre>
        <div className="mt-5 flex justify-end"><Button variant="secondary" onClick={onClose}>Close</Button></div>
      </div>
    </div>
  );
}
