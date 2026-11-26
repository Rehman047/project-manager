import { Link } from 'react-router-dom';

import { useAuthStore } from '../../store/authStore';
import { useProjectStore } from '../../store/projectStore';
import NotificationBell from '../notifications/NotificationBell';

export default function Topbar() {
  const activeProject = useProjectStore((state) => state.activeProject);
  const user = useAuthStore((state) => state.user);

  return (
    <header className="fixed z-20 ml-64 flex h-16 w-[calc(100%-16rem)] items-center justify-between border-b border-slate-200 bg-white/95 px-8 backdrop-blur">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400">Workspace</p>
        <h2 className="text-sm font-semibold text-slate-800">{activeProject?.name || 'Select a project'}</h2>
      </div>
      <div className="flex items-center gap-4">
        <NotificationBell />
        <Link
          to="/profile"
          className="flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
        >
          <span className="grid h-6 w-6 place-items-center rounded-full bg-blue-600 text-xs font-bold text-white">
            {user?.name?.[0]?.toUpperCase() || 'U'}
          </span>
          <span className="max-w-[140px] truncate">{user?.name || 'Profile'}</span>
        </Link>
      </div>
    </header>
  );
}
