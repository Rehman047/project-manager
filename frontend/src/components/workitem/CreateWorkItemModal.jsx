import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import toast from 'react-hot-toast';

import client from '../../api/client';
import Button from '../ui/Button';

export default function CreateWorkItemModal({ projectId, onClose, onCreated }) {
  const [form, setForm] = useState({ title: '', type: 'task', priority: 'medium', story_points: 1, assignee_id: '', parent_id: '', due_date: '' });
  const [saving, setSaving] = useState(false);
  const [members, setMembers] = useState([]);
  const [epics, setEpics] = useState([]);
  useEffect(() => {
    client.get(`/api/projects/${projectId}/members`)
      .then(({ data }) => setMembers(data))
      .catch(() => setMembers([]));
    client.get(`/api/projects/${projectId}/items`)
      .then(({ data }) => setEpics(data.filter((item) => item.type === 'epic')))
      .catch((error) => toast.error(error.response?.data?.detail || 'Unable to load epics'));
  }, [projectId]);
  const updateField = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({
      ...current,
      [name]: value,
      ...(name === 'type' && value === 'epic' ? { parent_id: '' } : {}),
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      const { data } = await client.post(`/api/projects/${projectId}/items`, {
        ...form,
        story_points: Number(form.story_points) || 1,
        assignee_id: form.assignee_id || null,
        parent_id: form.parent_id || null,
        due_date: form.due_date || null,
      });
      onCreated(data);
      onClose();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Unable to create work item');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/40 px-4 py-6 backdrop-blur-sm">
      <form role="dialog" aria-modal="true" className="max-h-full w-full max-w-md space-y-4 overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl ring-1 ring-slate-900/10" onSubmit={handleSubmit}>
        <div className="-mx-6 -mt-6 mb-5 flex items-center justify-between rounded-t-2xl bg-blue-600 px-6 py-4 text-white">
          <h2 className="text-xl font-semibold">Create Task</h2>
          <button type="button" className="grid h-8 w-8 place-items-center rounded-lg text-white transition hover:bg-blue-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white" onClick={onClose} aria-label="Close dialog"><X size={18} /></button>
        </div>
        <input className="w-full rounded-xl border border-slate-300 p-3 focus:border-blue-500 focus:ring-4 focus:ring-blue-100" name="title" placeholder="Task title" value={form.title} onChange={updateField} required />
        <select className="w-full rounded-xl border border-slate-300 bg-white p-3 focus:border-blue-500 focus:ring-4 focus:ring-blue-100" name="type" value={form.type} onChange={updateField}>
          <option value="task">Task</option><option value="story">Story</option><option value="epic">Epic</option><option value="bug">Bug</option>
        </select>
        {form.type !== 'epic' && (
          <label className="block">
            <span className="mb-1 block text-sm font-medium text-slate-700">Epic</span>
            <select className="w-full rounded-xl border border-slate-300 bg-white p-3 focus:border-blue-500 focus:ring-4 focus:ring-blue-100" name="parent_id" value={form.parent_id} onChange={updateField}>
              <option value="">No epic</option>
              {epics.map((epic) => <option key={epic.id} value={epic.id}>{epic.title}</option>)}
            </select>
          </label>
        )}
        <select className="w-full rounded-xl border border-slate-300 bg-white p-3 focus:border-blue-500 focus:ring-4 focus:ring-blue-100" name="priority" value={form.priority} onChange={updateField}>
          <option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="urgent">Urgent</option>
        </select>
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">Story points</span>
          <input className="w-full rounded-xl border border-slate-300 p-3 focus:border-blue-500 focus:ring-4 focus:ring-blue-100" name="story_points" type="number" min="1" max="100" value={form.story_points} onChange={updateField} required />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">Due date</span>
          <input className="w-full rounded-xl border border-slate-300 p-3 focus:border-blue-500 focus:ring-4 focus:ring-blue-100" name="due_date" type="date" value={form.due_date} onChange={updateField} />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">Assignee</span>
          <select className="w-full rounded-xl border border-slate-300 bg-white p-3 focus:border-blue-500 focus:ring-4 focus:ring-blue-100" name="assignee_id" value={form.assignee_id} onChange={updateField}>
            <option value="">Unassigned</option>
            {members.map((member) => <option key={member.user_id} value={member.user_id}>{member.user_name} · {member.role}</option>)}
          </select>
        </label>
        <div className="flex justify-end gap-3">
          <Button variant="secondary" type="button" onClick={onClose}>Cancel</Button>
          <Button disabled={saving} type="submit">{saving ? 'Creating...' : 'Create'}</Button>
        </div>
      </form>
    </div>
  );
}
