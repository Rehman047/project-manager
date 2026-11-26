import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, BookOpen, Bug, Check, CheckCircle2, Layers3, ListTodo } from 'lucide-react';
import toast from 'react-hot-toast';

import client from '../api/client';
import Avatar from '../components/ui/Avatar';
import Badge from '../components/ui/Badge';
import Card from '../components/ui/Card';
import EmptyState from '../components/ui/EmptyState';
import PageHeader from '../components/ui/PageHeader';
import Skeleton from '../components/ui/Skeleton';
import StatCard from '../components/ui/StatCard';
import { useProjectStore } from '../store/projectStore';

const TYPE_ICONS = { epic: Layers3, story: BookOpen, task: Check, bug: Bug };
const PRIORITY_VARIANTS = { low: 'neutral', medium: 'blue', high: 'amber', urgent: 'rose' };
const STATUS_VARIANTS = { todo: 'neutral', in_progress: 'blue', review: 'amber', done: 'green' };

function toLocalIsoDate(dateObj) {
  const year = dateObj.getFullYear();
  const month = String(dateObj.getMonth() + 1).padStart(2, '0');
  const day = String(dateObj.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export default function MyTasksPage() {
  const navigate = useNavigate();
  const setActiveProject = useProjectStore((state) => state.setActiveProject);
  const [tasks, setTasks] = useState([]);
  const [includeDone, setIncludeDone] = useState(false);
  const [loading, setLoading] = useState(false);

  const fetchTasks = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await client.get('/api/me/tasks', {
        params: { include_done: includeDone },
      });
      setTasks(data);
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Unable to load your tasks');
    } finally {
      setLoading(false);
    }
  }, [includeDone]);

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  const grouped = useMemo(() => {
    const today = new Date();
    const todayStr = toLocalIsoDate(today);
    const nextWeek = new Date(today);
    nextWeek.setDate(today.getDate() + 7);
    const nextWeekStr = toLocalIsoDate(nextWeek);

    const overdue = [];
    const dueSoon = [];
    const later = [];
    const noDueDate = [];

    for (const task of tasks) {
      if (!task.due_date) {
        noDueDate.push(task);
      } else if (task.due_date < todayStr && task.status !== 'done') {
        overdue.push(task);
      } else if (task.due_date >= todayStr && task.due_date <= nextWeekStr) {
        dueSoon.push(task);
      } else {
        later.push(task);
      }
    }

    return { overdue, dueSoon, later, noDueDate };
  }, [tasks]);

  const handleOpenTask = async (task) => {
    try {
      const { data } = await client.get(`/api/projects/${task.project_id}`);
      setActiveProject(data);
      navigate('/board');
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Unable to open project');
    }
  };

  const groups = [
    { key: 'overdue', title: 'Overdue', items: grouped.overdue, headerClass: 'text-rose-600', borderClass: 'border-rose-200' },
    { key: 'dueSoon', title: 'Due in the next 7 days', items: grouped.dueSoon, headerClass: 'text-amber-700', borderClass: 'border-blue-100' },
    { key: 'later', title: 'Later', items: grouped.later, headerClass: 'text-blue-800', borderClass: 'border-blue-100' },
    { key: 'noDueDate', title: 'No due date', items: grouped.noDueDate, headerClass: 'text-blue-700', borderClass: 'border-blue-100' },
  ];

  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Personal queue"
        title="My Tasks"
        subtitle="All assigned work items across your projects, sorted by due date."
        actions={(
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-700 shadow-sm">
          <input
            type="checkbox"
            className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-4 focus:ring-blue-100"
            checked={includeDone}
            onChange={(event) => setIncludeDone(event.target.checked)}
          />
          Show completed
          </label>
        )}
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Overdue" value={grouped.overdue.length} icon={AlertCircle} />
        <StatCard label="Due within 7 days" value={grouped.dueSoon.length} icon={ListTodo} />
        <StatCard label="Total tasks" value={tasks.length} icon={CheckCircle2} />
      </div>

      {tasks.length === 0 ? (
        loading
          ? <div className="space-y-3"><Skeleton className="h-16" /><Skeleton className="h-16" /><Skeleton className="h-16" /></div>
          : <Card><EmptyState title="No assigned tasks found." description="Assigned work from your projects will appear here." /></Card>
      ) : (
        <Card className="divide-y divide-slate-100 overflow-hidden">
          {groups.map((group) => (
            group.items.length > 0 && (
              <section key={group.key} className="py-2">
                <div className="flex items-center justify-between px-5 py-3">
                  <h2 className={`text-xs font-semibold uppercase tracking-wide ${group.headerClass}`}>
                    {group.title}
                  </h2>
                  <span className="text-xs font-medium text-slate-400">{group.items.length}</span>
                </div>
                <div className="divide-y divide-slate-100">
                  {group.items.map((task) => (
                    <button
                      key={task.id}
                      type="button"
                      onClick={() => handleOpenTask(task)}
                      className="flex w-full flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-left transition duration-150 hover:bg-blue-50/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500"
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-3">
                        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-700">
                          {(() => {
                            const Icon = TYPE_ICONS[task.type] || Check;
                            return <Icon size={17} strokeWidth={1.75} aria-hidden="true" />;
                          })()}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-medium text-slate-900">{task.title}</p>
                          <div className="mt-1 flex flex-wrap items-center gap-2">
                            <Badge variant="neutral">{task.project_name}</Badge>
                            {task.sprint_name && <span className="text-xs text-slate-500">{task.sprint_name}</span>}
                          </div>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center justify-end gap-2">
                        <Badge variant={PRIORITY_VARIANTS[task.priority] || 'neutral'} className="capitalize">{task.priority}</Badge>
                        <Badge variant={STATUS_VARIANTS[task.status] || 'neutral'} className="capitalize">{task.status.replace('_', ' ')}</Badge>
                        <Badge variant="neutral">{task.story_points ?? 1} pts</Badge>
                        {task.due_date && <Badge variant={group.key === 'overdue' ? 'rose' : 'neutral'}>Due {task.due_date}</Badge>}
                        {task.assignee_name && <Avatar name={task.assignee_name} />}
                      </div>
                    </button>
                  ))}
                </div>
              </section>
            )
          ))}
        </Card>
      )}
    </section>
  );
}
