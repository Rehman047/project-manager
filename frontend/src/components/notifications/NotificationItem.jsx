import { Link } from 'react-router-dom';

export default function NotificationItem({ notification, onRead, project, onOpenProject }) {
  return (
    <article className={`rounded-xl border p-4 ${notification.read ? 'bg-white' : 'bg-blue-50'}`}>
      <p className="text-sm text-slate-800">{notification.message}</p>
      <div className="mt-3 flex flex-wrap items-center gap-4">
        {project && (
          <Link
            to="/backlog"
            onClick={() => onOpenProject?.(project)}
            className="text-sm font-medium text-blue-600 hover:text-blue-700"
          >
            View {project.name}
          </Link>
        )}
        {!notification.read && (
          <button
            type="button"
            className="text-sm font-medium text-blue-600 hover:text-blue-700"
            onClick={() => onRead?.(notification.id)}
          >
            Mark as read
          </button>
        )}
      </div>
    </article>
  );
}
