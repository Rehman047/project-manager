import { useState } from 'react';
import { X } from 'lucide-react';
import toast from 'react-hot-toast';

import client from '../../api/client';
import Button from '../ui/Button';

export default function CreateProjectModal({ onClose, onCreated }) {
  const [form, setForm] = useState({ name: '', description: '', ai_enabled: true });
  const [saving, setSaving] = useState(false);

  const updateField = (event) => setForm({ ...form, [event.target.name]: event.target.value });

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      const { data } = await client.post('/api/projects', form);
      onCreated(data);
      onClose();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Unable to create project');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/40 px-4 backdrop-blur-sm">
      <form role="dialog" aria-modal="true" className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-2xl ring-1 ring-slate-900/10" onSubmit={handleSubmit}>
        <div className="-mx-6 -mt-6 mb-5 flex items-center justify-between rounded-t-2xl bg-blue-600 px-6 py-4 text-white">
          <h2 className="text-xl font-semibold">Create Project</h2>
          <button type="button" className="grid h-8 w-8 place-items-center rounded-lg text-white transition hover:bg-blue-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white" onClick={onClose} aria-label="Close dialog"><X size={18} /></button>
        </div>
        <input className="w-full rounded-xl border border-slate-300 p-3 focus:border-blue-500 focus:ring-4 focus:ring-blue-100" name="name" placeholder="Project name" value={form.name} onChange={updateField} required />
        <textarea className="w-full rounded-xl border border-slate-300 p-3 focus:border-blue-500 focus:ring-4 focus:ring-blue-100" name="description" placeholder="Description" value={form.description} onChange={updateField} rows="4" />
        <div className="flex justify-end gap-3">
          <Button variant="secondary" type="button" onClick={onClose}>Cancel</Button>
          <Button disabled={saving} type="submit">{saving ? 'Creating...' : 'Create'}</Button>
        </div>
      </form>
    </div>
  );
}
