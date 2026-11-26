const controlClasses = 'w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-100 disabled:cursor-not-allowed disabled:bg-slate-50';

function FieldShell({ id, label, helper, error, children }) {
  return (
    <div className="space-y-1.5">
      {label && <label htmlFor={id} className="block text-sm font-medium text-slate-700">{label}</label>}
      {children}
      {helper && !error && <p className="text-xs text-slate-500">{helper}</p>}
      {error && <p className="text-xs font-medium text-rose-600" role="alert">{error}</p>}
    </div>
  );
}

export function Input({ id, label, helper, error, className = '', ...props }) {
  const controlId = id || props.name;
  return (
    <FieldShell id={controlId} label={label} helper={helper} error={error}>
      <input id={controlId} className={`${controlClasses} ${className}`} {...props} />
    </FieldShell>
  );
}

export function Select({ id, label, helper, error, className = '', children, ...props }) {
  const controlId = id || props.name;
  return (
    <FieldShell id={controlId} label={label} helper={helper} error={error}>
      <select id={controlId} className={`${controlClasses} ${className}`} {...props}>{children}</select>
    </FieldShell>
  );
}

export function Textarea({ id, label, helper, error, className = '', ...props }) {
  const controlId = id || props.name;
  return (
    <FieldShell id={controlId} label={label} helper={helper} error={error}>
      <textarea id={controlId} className={`${controlClasses} ${className}`} {...props} />
    </FieldShell>
  );
}
