import { useState } from 'react';
import { CheckCircle2, Play } from 'lucide-react';
import toast from 'react-hot-toast';

import client from '../../api/client';
import Badge from '../ui/Badge';
import Button from '../ui/Button';
import Card from '../ui/Card';

function formatSprintDate(value) {
  if (!value) return null;
  const [year, month, day] = value.split('-').map(Number);
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' }).format(new Date(year, month - 1, day));
}

function getDaysLeft(value) {
  if (!value) return null;
  const [year, month, day] = value.split('-').map(Number);
  const endDate = Date.UTC(year, month - 1, day);
  const today = new Date();
  const todayDate = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.max(0, Math.ceil((endDate - todayDate) / 86400000));
}

const statusVariants = { planned: 'neutral', active: 'blue', closed: 'green' };

export default function SprintCard({ sprint, projectId, onUpdated }) {
  const [loading, setLoading] = useState(false);
  const dateRange = sprint.start_date && sprint.end_date
    ? `${formatSprintDate(sprint.start_date)} - ${formatSprintDate(sprint.end_date)}`
    : null;
  const daysLeft = getDaysLeft(sprint.end_date);
  const progress = sprint.committed_points
    ? Math.min(100, Math.round((sprint.completed_points / sprint.committed_points) * 100))
    : 0;

  const changeStatus = async (action) => {
    setLoading(true);
    try {
      const { data } = await client.post(`/api/projects/${projectId}/sprints/${sprint.id}/${action}`);
      onUpdated(data);
    } catch (error) {
      toast.error(error.response?.data?.detail || `Unable to ${action} sprint`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="overflow-hidden">
      <div className="bg-gradient-to-r from-blue-700 to-blue-600 px-5 py-5 text-white sm:px-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-xl font-semibold tracking-tight text-white">{sprint.name}</h2>
            <p className="mt-1 text-sm text-blue-100">{sprint.goal || 'No sprint goal.'}</p>
            {dateRange && (
              <p className="mt-3 text-sm font-medium text-blue-50">
                {dateRange}
                {daysLeft !== null && sprint.status !== 'closed' && (
                  <span className="ml-2 text-blue-100">· {daysLeft} {daysLeft === 1 ? 'day' : 'days'} left</span>
                )}
              </p>
            )}
          </div>
          <Badge variant={statusVariants[sprint.status] || 'neutral'} className="capitalize">{sprint.status}</Badge>
        </div>
        <div className="mt-5">
          <div className="mb-1.5 flex justify-between text-xs text-blue-100">
            <span>Sprint progress</span>
            <span>{progress}%</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-white/25">
            <div className="h-full rounded-full bg-white transition-all duration-300" style={{ width: `${progress}%` }} />
          </div>
        </div>
      </div>
      <div className="p-5 sm:p-6">
        <div className="grid grid-cols-3 gap-4 text-sm">
          <div><p className="text-slate-500">Committed</p><p className="mt-1 font-semibold text-slate-900">{sprint.committed_points}</p></div>
          <div><p className="text-slate-500">Completed</p><p className="mt-1 font-semibold text-slate-900">{sprint.completed_points}</p></div>
          <div><p className="text-slate-500">Velocity</p><p className="mt-1 font-semibold text-slate-900">{sprint.velocity ?? 0}</p></div>
        </div>
        <div className="mt-5 flex gap-2">
          {sprint.status === 'planned' && <Button loading={loading} onClick={() => changeStatus('start')}><Play size={16} /> Start sprint</Button>}
          {sprint.status === 'active' && <Button variant="secondary" loading={loading} onClick={() => changeStatus('close')}><CheckCircle2 size={16} /> Close sprint</Button>}
        </div>
      </div>
    </Card>
  );
}
