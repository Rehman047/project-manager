import { NavLink, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  CalendarDays,
  ChevronDown,
  ClipboardList,
  LayoutDashboard,
  ListTodo,
  LogOut,
  Settings,
  Sparkles,
  Users,
  Workflow,
  Zap,
} from 'lucide-react';

import { useAuthStore } from '../../store/authStore';
import { useProjectStore } from '../../store/projectStore';

const linkClass = ({ isActive }) => (
  `flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition duration-150 ${
    isActive
      ? 'bg-blue-600 text-white shadow-sm'
      : 'text-slate-600 hover:bg-blue-50 hover:text-blue-700'
  }`
);

function NavigationLink({ to, label, icon: Icon, disabled = false, end = false }) {
  return (
    <NavLink
      className={({ isActive }) => disabled
        ? 'flex cursor-not-allowed items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-slate-300'
        : linkClass({ isActive })}
      to={to}
      end={end}
      aria-disabled={disabled}
      onClick={(event) => disabled && event.preventDefault()}
    >
      <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
      <span>{label}</span>
    </NavLink>
  );
}

function NavSection({ title, children }) {
  return (
    <div className="space-y-1">
      <p className="px-3 pb-1 pt-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">{title}</p>
      {children}
    </div>
  );
}

export function SidebarContent() {
  const navigate = useNavigate();
  const logout = useAuthStore((state) => state.logout);
  const user = useAuthStore((state) => state.user);
  const activeProject = useProjectStore((state) => state.activeProject);
  const clearActiveProject = useProjectStore((state) => state.clearActiveProject);

  const handleLogout = () => {
    logout();
    clearActiveProject();
    navigate('/login');
  };

  return (
    <div className="flex h-full flex-col px-3 py-4">
      <div className="mb-5 flex items-center gap-3 px-2">
        <div className="grid h-10 w-10 place-items-center rounded-xl bg-blue-600 text-sm font-bold text-white shadow-sm">PM</div>
        <div className="min-w-0">
          <h1 className="truncate text-sm font-semibold tracking-tight text-slate-900">Project Manager</h1>
          <p className="text-xs text-slate-500">Workspace</p>
        </div>
      </div>

      {activeProject && (
        <div className="mb-4 rounded-xl border border-blue-100 bg-blue-50 p-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-blue-700">Current project</p>
            <ChevronDown size={15} className="text-blue-600" aria-hidden="true" />
          </div>
          <p className="mt-1 truncate text-sm font-semibold text-slate-900">{activeProject.name}</p>
        </div>
      )}

      <nav className="space-y-1">
        <NavSection title="Workspace">
          <NavigationLink to="/" end label="Dashboard" icon={LayoutDashboard} />
          <NavigationLink to="/my-tasks" label="My Tasks" icon={ListTodo} />
          <NavigationLink to="/notifications" label="Notifications" icon={Bell} />
        </NavSection>
        <NavSection title="Planning">
          <NavigationLink to="/backlog" end label="Backlog" icon={ClipboardList} disabled={!activeProject} />
          <NavigationLink to="/board" label="Board" icon={Workflow} disabled={!activeProject} />
          <NavigationLink to="/sprint" label="Sprints & Analytics" icon={Zap} disabled={!activeProject} />
          <NavigationLink to="/calendar" label="Calendar" icon={CalendarDays} disabled={!activeProject} />
        </NavSection>
        <NavSection title="Insights">
          <NavigationLink to="/reports" label="Reports" icon={BarChart3} disabled={!activeProject} />
          <NavigationLink to="/retro" label="Retro" icon={ClipboardList} disabled={!activeProject} />
          <NavigationLink to="/ai" end label="AI Assistant" icon={Sparkles} disabled={!activeProject} />
          <NavigationLink to="/ai/history" label="AI History" icon={BarChart3} disabled={!activeProject} />
        </NavSection>
        <NavSection title="Project">
          <NavigationLink to="/members" label="Team Members" icon={Users} disabled={!activeProject} />
          <NavigationLink to="/settings" label="Settings" icon={Settings} disabled={!activeProject} />
        </NavSection>
      </nav>

      <div className="mt-auto border-t border-slate-200 pt-3">
        <div className="flex min-w-0 items-center gap-3 rounded-xl px-2 py-2">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-blue-100 text-sm font-semibold text-blue-700">
            {user?.name?.[0]?.toUpperCase() || 'U'}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-slate-800">{user?.name || 'User'}</p>
            <p className="truncate text-xs text-slate-500">{user?.email || ''}</p>
          </div>
        </div>
        <button
          className="mt-1 inline-flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          onClick={handleLogout}
        >
          <LogOut size={18} strokeWidth={1.75} aria-hidden="true" />
          Logout
        </button>
      </div>
    </div>
  );
}

export default function Sidebar() {
  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-slate-200 bg-white shadow-sm lg:block">
      <SidebarContent />
    </aside>
  );
}
