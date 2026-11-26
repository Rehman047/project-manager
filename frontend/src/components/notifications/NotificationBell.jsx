import { Bell } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function NotificationBell({ count = 0 }) {
  return (
    <Link
      to="/notifications"
      aria-label={`Notifications${count > 0 ? `, ${count} unread` : ''}`}
      className="relative grid h-9 w-9 place-items-center rounded-xl text-slate-500 transition hover:bg-blue-50 hover:text-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
    >
      <Bell size={19} strokeWidth={1.75} aria-hidden="true" />
      {count > 0 && (
        <span className="absolute -right-1 -top-1 min-w-4 rounded-full bg-rose-500 px-1 text-center text-[10px] font-semibold leading-4 text-white">
          {count > 99 ? '99+' : count}
        </span>
      )}
    </Link>
  );
}
