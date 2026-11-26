import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import toast from 'react-hot-toast';

import client from '../api/client';
import BurndownChart from '../components/sprint/BurndownChart';
import SprintCard from '../components/sprint/SprintCard';
import VelocityChart from '../components/sprint/VelocityChart';
import Button from '../components/ui/Button';
import Card, { CardHeader } from '../components/ui/Card';
import EmptyState from '../components/ui/EmptyState';
import { Input } from '../components/ui/FormControls';
import PageHeader from '../components/ui/PageHeader';
import { useProjectStore } from '../store/projectStore';

export default function SprintPage() {
  const activeProject = useProjectStore((state) => state.activeProject);
  const [sprints, setSprints] = useState([]);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ name: '', goal: '', start_date: '', end_date: '' });
  const [creating, setCreating] = useState(false);
  useEffect(() => {
    if (!activeProject) return;
    client.get(`/api/projects/${activeProject.id}/sprints`)
      .then(({ data }) => setSprints(data))
      .catch((error) => toast.error(error.response?.data?.detail || 'Unable to load sprints'));
  }, [activeProject]);
  if (!activeProject) return <Navigate replace to="/" />;
  const activeSprint = sprints.find((sprint) => sprint.status === 'active') || sprints[0];
  const updateSprint = (updated) => setSprints((current) => current.map((sprint) => sprint.id === updated.id ? updated : sprint));
  const createSprint = async (event) => {
    event.preventDefault();
    setCreating(true);
    try {
      const payload = {
        name: form.name,
        goal: form.goal || null,
        start_date: form.start_date || null,
        end_date: form.end_date || null,
      };
      const { data } = await client.post(`/api/projects/${activeProject.id}/sprints`, payload);
      setSprints((current) => [data, ...current]);
      setForm({ name: '', goal: '', start_date: '', end_date: '' });
      setShowCreate(false);
      toast.success('Sprint created');
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Unable to create sprint');
    } finally {
      setCreating(false);
    }
  };
  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Delivery"
        title="Sprints & Analytics"
        subtitle="Plan delivery windows and follow sprint progress."
        actions={<Button onClick={() => setShowCreate(true)}>+ Create sprint</Button>}
      />
      {showCreate && (
        <Card className="p-5 sm:p-6">
          <CardHeader title="Create sprint" description="Choose a clear time window for your team's work." className="mb-5" />
          <form onSubmit={createSprint} className="grid gap-4 md:grid-cols-2">
            <Input label="Sprint name" name="name" required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="Sprint 1" />
            <Input label="Goal" name="goal" value={form.goal} onChange={(event) => setForm({ ...form, goal: event.target.value })} placeholder="What will the team deliver?" />
            <Input label="Start date" name="start_date" type="date" required value={form.start_date} onChange={(event) => setForm({ ...form, start_date: event.target.value })} />
            <Input label="End date" name="end_date" type="date" required min={form.start_date || undefined} value={form.end_date} onChange={(event) => setForm({ ...form, end_date: event.target.value })} />
            <p className="text-sm text-slate-500 md:col-span-2">Sprint dates set the burndown chart range. Task due dates are set on each task and are independent.</p>
            <div className="flex gap-2 md:col-span-2">
              <Button loading={creating} type="submit">{creating ? 'Creating…' : 'Create sprint'}</Button>
              <Button variant="secondary" type="button" onClick={() => setShowCreate(false)}>Cancel</Button>
            </div>
          </form>
        </Card>
      )}
      {activeSprint ? (
        <div className="space-y-6">
          <SprintCard sprint={activeSprint} projectId={activeProject.id} onUpdated={updateSprint} />
          <div className="grid gap-6 lg:grid-cols-2">
            <BurndownChart projectId={activeProject.id} sprintId={activeSprint.id} />
            <VelocityChart projectId={activeProject.id} />
          </div>
        </div>
      ) : (
        <Card>
          <EmptyState
            title="No sprints yet."
            description="Create a sprint to start planning and tracking delivery."
            action={<Button onClick={() => setShowCreate(true)}>+ Create sprint</Button>}
          />
        </Card>
      )}
    </section>
  );
}
