import { Link } from 'react-router-dom';

export default function NotificationItem({ notification, onRead, project, onOpenProject }) {
  return (
    <article className={`rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-900/5 transition duration-150 ${notification.read ? '' : 'border-l-4 border-blue-600 bg-blue-50/60'}`}>
      <div className="flex items-start gap-3">
        {!notification.read && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-blue-600" aria-label="Unread" />}
        <p className="text-sm text-slate-700">{notification.message}</p>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-4">
        {project && (
          <Link
            to="/backlog"
            onClick={() => onOpenProject?.(project)}
            className="text-sm font-medium text-blue-700 transition hover:text-blue-800"
          >
            View {project.name}
          </Link>
        )}
        {!notification.read && (
          <button
            type="button"
            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
            onClick={() => onRead?.(notification.id)}
          >
            Mark as read
          </button>
        )}
      </div>
    </article>
  );
}
