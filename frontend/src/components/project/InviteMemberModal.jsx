import { useState } from 'react';
import { X } from 'lucide-react';
import toast from 'react-hot-toast';

import client from '../../api/client';
import Button from '../ui/Button';

export default function InviteMemberModal({ projectId, onClose, onAdded }) {
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('member');
  const [saving, setSaving] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      const { data } = await client.post(`/api/projects/${projectId}/members`, { email, role });
      onAdded(data);
      onClose();
      toast.success('Member added');
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Unable to add member');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-40 grid place-items-center bg-slate-900/40 p-4 backdrop-blur-sm">
      <form role="dialog" aria-modal="true" onSubmit={submit} className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-2xl ring-1 ring-slate-900/10">
        <div className="-mx-6 -mt-6 mb-5 flex items-center justify-between rounded-t-2xl bg-blue-600 px-6 py-4 text-white">
          <h2 className="text-xl font-semibold">Add project member</h2>
          <button type="button" className="grid h-8 w-8 place-items-center rounded-lg text-white transition hover:bg-blue-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white" onClick={onClose} aria-label="Close dialog"><X size={18} /></button>
        </div>
        <input type="email" required className="w-full rounded-xl border border-slate-300 p-3 focus:border-blue-500 focus:ring-4 focus:ring-blue-100" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="member@example.com" />
        <select className="w-full rounded-xl border border-slate-300 bg-white p-3 focus:border-blue-500 focus:ring-4 focus:ring-blue-100" value={role} onChange={(event) => setRole(event.target.value)}><option value="viewer">Viewer</option><option value="member">Member</option><option value="pm">Project manager</option><option value="admin">Admin</option></select>
        <div className="flex justify-end gap-3"><Button variant="secondary" type="button" onClick={onClose}>Cancel</Button><Button disabled={saving} type="submit">{saving ? 'Adding…' : 'Add member'}</Button></div>
      </form>
    </div>
  );
}
