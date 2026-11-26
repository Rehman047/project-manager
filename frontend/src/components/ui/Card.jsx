import { forwardRef } from 'react';

const Card = forwardRef(function Card({ children, className = '', ...props }, ref) {
  return (
    <div ref={ref} className={`rounded-2xl bg-white shadow-sm ring-1 ring-slate-900/5 transition duration-150 ${className}`} {...props}>
      {children}
    </div>
  );
});

export default Card;

export function CardHeader({ title, description, action, className = '' }) {
  return (
    <div className={`flex items-start justify-between gap-4 ${className}`}>
      <div className="min-w-0">
        {title && <h2 className="text-base font-semibold tracking-tight text-slate-900">{title}</h2>}
        {description && <p className="mt-1 text-sm text-slate-500">{description}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
