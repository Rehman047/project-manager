import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';

import client from '../api/client';
import { useProjectStore } from '../store/projectStore';

const PRIORITY_STYLES = {
  low: 'bg-slate-100 text-slate-700',
  medium: 'bg-blue-100 text-blue-700',
  high: 'bg-amber-100 text-amber-800',
  urgent: 'bg-rose-100 text-rose-700',
};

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
    { key: 'dueSoon', title: 'Due in the next 7 days', items: grouped.dueSoon, headerClass: 'text-amber-700', borderClass: 'border-slate-200' },
    { key: 'later', title: 'Later', items: grouped.later, headerClass: 'text-slate-700', borderClass: 'border-slate-200' },
    { key: 'noDueDate', title: 'No due date', items: grouped.noDueDate, headerClass: 'text-slate-500', borderClass: 'border-slate-200' },
  ];

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-1 text-sm font-semibold text-blue-600">Personal queue</p>
          <h1 className="text-3xl font-bold text-slate-950">My Tasks</h1>
          <p className="mt-2 text-slate-500">All assigned work items across your projects, sorted by due date.</p>
        </div>
        <label className="inline-flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 shadow-sm">
          <input
            type="checkbox"
            className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            checked={includeDone}
            onChange={(event) => setIncludeDone(event.target.checked)}
          />
          Show completed
        </label>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-rose-200 bg-rose-50/60 p-4 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-rose-600">Overdue</p>
          <p className="mt-1 text-2xl font-bold text-rose-700">{grouped.overdue.length}</p>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-amber-700">Due within 7 days</p>
          <p className="mt-1 text-2xl font-bold text-amber-700">{grouped.dueSoon.length}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Total tasks</p>
          <p className="mt-1 text-2xl font-bold text-slate-950">{tasks.length}</p>
        </div>
      </div>

      {tasks.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-slate-500">
          {loading ? 'Loading your tasks…' : 'No assigned tasks found.'}
        </div>
      ) : (
        <div className="space-y-6">
          {groups.map((group) => (
            group.items.length > 0 && (
              <div key={group.key} className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h2 className={`text-sm font-semibold uppercase tracking-wide ${group.headerClass}`}>
                    {group.title}
                  </h2>
                  <span className="text-xs font-medium text-slate-400">{group.items.length}</span>
                </div>
                <div className={`divide-y divide-slate-100 rounded-xl border ${group.borderClass} bg-white shadow-sm`}>
                  {group.items.map((task) => (
                    <button
                      key={task.id}
                      type="button"
                      onClick={() => handleOpenTask(task)}
                      className="flex w-full flex-wrap items-center justify-between gap-3 px-4 py-3.5 text-left transition hover:bg-slate-50"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium text-slate-900">{task.title}</p>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-medium text-slate-700">
                            {task.project_name}
                          </span>
                          {task.sprint_name && (
                            <span className="text-slate-400">{task.sprint_name}</span>
                          )}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2.5 text-xs">
                        <span className={`rounded-full px-2.5 py-1 font-semibold capitalize ${PRIORITY_STYLES[task.priority] || 'bg-slate-100 text-slate-700'}`}>
                          {task.priority}
                        </span>
                        <span className="rounded-full bg-blue-50 px-2.5 py-1 font-semibold text-blue-700">
                          {task.story_points ?? 1} pts
                        </span>
                        <span className="rounded-full bg-slate-100 px-2.5 py-1 capitalize text-slate-600">
                          {task.status.replace('_', ' ')}
                        </span>
                        <span className={`w-24 text-right font-medium ${group.key === 'overdue' ? 'text-rose-600' : 'text-slate-500'}`}>
                          {task.due_date || 'No date'}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )
          ))}
        </div>
      )}
    </section>
  );
}
