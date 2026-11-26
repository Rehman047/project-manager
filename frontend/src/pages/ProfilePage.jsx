import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';

import client from '../api/client';
import Button from '../components/ui/Button';
import Card from '../components/ui/Card';
import PageHeader from '../components/ui/PageHeader';
import { useAuthStore } from '../store/authStore';
import { useProjectStore } from '../store/projectStore';

export default function ProfilePage() {
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const setUser = useAuthStore((state) => state.setUser);
  const logout = useAuthStore((state) => state.logout);
  const clearActiveProject = useProjectStore((state) => state.clearActiveProject);

  const [name, setName] = useState(user?.name || '');
  const [savingName, setSavingName] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  const [deletePassword, setDeletePassword] = useState('');
  const [deleting, setDeleting] = useState(false);

  const handleRename = async (event) => {
    event.preventDefault();
    setSavingName(true);
    try {
      const { data } = await client.put('/api/auth/me', { name: name.trim() });
      setUser(data);
      toast.success('Profile updated');
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Unable to update profile');
    } finally {
      setSavingName(false);
    }
  };

  const handleChangePassword = async (event) => {
    event.preventDefault();
    setSavingPassword(true);
    try {
      await client.post(
        '/api/auth/change-password',
        { current_password: currentPassword, new_password: newPassword },
        { skipAuthLogout: true },
      );
      setCurrentPassword('');
      setNewPassword('');
      toast.success('Password changed');
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Unable to change password');
    } finally {
      setSavingPassword(false);
    }
  };

  const handleDeleteAccount = async (event) => {
    event.preventDefault();
    if (!window.confirm('Permanently delete your account? This cannot be undone.')) return;
    setDeleting(true);
    try {
      await client.delete('/api/auth/account', {
        data: { password: deletePassword },
        skipAuthLogout: true,
      });
      logout();
      clearActiveProject();
      toast.success('Account deleted');
      navigate('/login');
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Unable to delete account');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <section className="mx-auto max-w-5xl space-y-6">
      <PageHeader eyebrow="Account" title="Profile &amp; Security" subtitle="Manage your display name, password, and account lifecycle." />

      <div className="grid gap-6 lg:grid-cols-2">
      <form onSubmit={handleRename} className="space-y-4">
        <Card className="space-y-4 p-6">
        <h2 className="text-lg font-semibold tracking-tight text-slate-900">Profile details</h2>
        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-700">Email</label>
          <input
            type="email"
            disabled
            value={user?.email || ''}
            className="w-full rounded-xl border border-slate-300 bg-slate-50 p-3 text-sm text-slate-600"
          />
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-700">Name</label>
          <input
            type="text"
            required
            value={name}
            onChange={(event) => setName(event.target.value)}
            className="w-full rounded-xl border border-slate-300 p-3 text-sm focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
          />
        </div>
        <Button
          type="submit"
          disabled={savingName || !name.trim()}
        >
          {savingName ? 'Saving…' : 'Save name'}
        </Button>
        </Card>
      </form>

      <form onSubmit={handleChangePassword} className="space-y-4">
        <Card className="space-y-4 p-6">
        <h2 className="text-lg font-semibold tracking-tight text-slate-900">Change password</h2>
        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-700">Current password</label>
          <input
            type="password"
            required
            value={currentPassword}
            onChange={(event) => setCurrentPassword(event.target.value)}
            className="w-full rounded-xl border border-slate-300 p-3 text-sm focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
          />
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-700">New password (min 8 characters)</label>
          <input
            type="password"
            required
            minLength={8}
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
            className="w-full rounded-xl border border-slate-300 p-3 text-sm focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
          />
        </div>
        <Button
          type="submit"
          disabled={savingPassword}
        >
          {savingPassword ? 'Updating…' : 'Update password'}
        </Button>
        </Card>
      </form>
      </div>

      <form onSubmit={handleDeleteAccount} className="space-y-4 rounded-2xl bg-rose-50/40 p-6 ring-1 ring-rose-200">
        <div>
          <h2 className="text-lg font-semibold text-rose-700">Danger zone</h2>
          <p className="mt-1 text-sm text-rose-700/80">
            Delete your account permanently. You must delete or transfer any owned projects first.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="password"
            required
            placeholder="Confirm with your password"
            value={deletePassword}
            onChange={(event) => setDeletePassword(event.target.value)}
            className="min-w-[240px] flex-1 rounded-xl border border-rose-200 bg-white p-2.5 text-sm focus:border-rose-500 focus:ring-4 focus:ring-rose-100"
          />
          <Button
            type="submit"
            variant="danger"
            disabled={deleting || !deletePassword}
          >
            {deleting ? 'Deleting…' : 'Delete account'}
          </Button>
        </div>
      </form>
    </section>
  );
}
