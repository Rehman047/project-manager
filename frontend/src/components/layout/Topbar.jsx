import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';

import client from '../../api/client';
import { useAuthStore } from '../../store/authStore';
import { useNotificationStore } from '../../store/notificationStore';
import { useProjectStore } from '../../store/projectStore';
import NotificationBell from '../notifications/NotificationBell';

export default function Topbar() {
  const activeProject = useProjectStore((state) => state.activeProject);
  const user = useAuthStore((state) => state.user);
  const unreadCount = useNotificationStore((state) => state.unreadCount);
  const setUnreadCount = useNotificationStore((state) => state.setUnreadCount);

  useEffect(() => {
    const fetchUnreadCount = async () => {
      try {
        const { data } = await client.get('/api/notifications/unread-count');
        setUnreadCount(data.unread_count);
        toast.dismiss('unread-notifications-error');
      } catch (error) {
        toast.error(error.response?.data?.detail || 'Unable to refresh unread notifications', {
          id: 'unread-notifications-error',
        });
      }
    };

    fetchUnreadCount();
    const intervalId = window.setInterval(fetchUnreadCount, 30_000);
    return () => window.clearInterval(intervalId);
  }, [setUnreadCount]);

  return (
    <header className="fixed z-20 ml-64 flex h-16 w-[calc(100%-16rem)] items-center justify-between border-b border-slate-200 bg-white/95 px-8 backdrop-blur">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400">Workspace</p>
        <h2 className="text-sm font-semibold text-slate-800">{activeProject?.name || 'Select a project'}</h2>
      </div>
      <div className="flex items-center gap-4">
        <NotificationBell count={unreadCount} />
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
