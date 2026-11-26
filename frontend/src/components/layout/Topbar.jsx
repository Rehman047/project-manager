import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Menu } from 'lucide-react';
import toast from 'react-hot-toast';

import client from '../../api/client';
import { useAuthStore } from '../../store/authStore';
import { useNotificationStore } from '../../store/notificationStore';
import { useProjectStore } from '../../store/projectStore';
import NotificationBell from '../notifications/NotificationBell';
import { SidebarContent } from './Sidebar';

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
    <header className="sticky top-0 z-20 flex h-16 w-full items-center justify-between border-b border-slate-200 bg-white/90 px-4 backdrop-blur-xl sm:px-6 lg:ml-64 lg:w-[calc(100%-16rem)] lg:px-8">
      <div className="flex min-w-0 items-center gap-3">
        <details className="relative lg:hidden">
          <summary className="relative z-50 grid h-9 w-9 list-none place-items-center rounded-xl text-slate-600 transition hover:bg-slate-100 hover:text-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500" aria-label="Toggle navigation menu">
            <Menu size={20} strokeWidth={1.75} aria-hidden="true" />
          </summary>
          <div className="fixed inset-0 top-16 z-30 bg-slate-900/40 backdrop-blur-sm">
            <div className="h-full w-72 max-w-[85vw] overflow-y-auto bg-white shadow-2xl">
              <SidebarContent />
            </div>
          </div>
        </details>
        <div className="min-w-0">
          <p className="truncate text-xs font-medium text-slate-500">
            Workspace <span className="px-1 text-slate-300">/</span>
            <span className="font-semibold text-slate-800">{activeProject?.name || 'Select a project'}</span>
          </p>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2 sm:gap-4">
        <NotificationBell count={unreadCount} />
        <Link
          to="/profile"
          className="flex items-center gap-2 rounded-full border border-slate-200 bg-white py-1 pl-1 pr-2 text-sm font-medium text-slate-700 transition hover:border-blue-200 hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 sm:pr-3"
        >
          <span className="grid h-7 w-7 place-items-center rounded-full bg-blue-100 text-xs font-semibold text-blue-700">
            {user?.name?.[0]?.toUpperCase() || 'U'}
          </span>
          <span className="hidden max-w-[140px] truncate sm:inline">{user?.name || 'Profile'}</span>
        </Link>
      </div>
    </header>
  );
}
