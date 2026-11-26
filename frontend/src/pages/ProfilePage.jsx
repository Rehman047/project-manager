import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';

import client from '../api/client';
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
    <section className="mx-auto max-w-2xl space-y-6">
      <div>
        <p className="mb-1 text-sm font-semibold text-blue-600">Account</p>
        <h1 className="text-3xl font-bold text-slate-950">Profile &amp; Security</h1>
        <p className="mt-2 text-slate-500">Manage your display name, password, and account lifecycle.</p>
      </div>

      {/* Edit Name */}
      <form onSubmit={handleRename} className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-slate-900">Profile details</h2>
        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-700">Email</label>
          <input
            type="email"
            disabled
            value={user?.email || ''}
            className="w-full rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-500"
          />
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-700">Name</label>
          <input
            type="text"
            required
            value={name}
            onChange={(event) => setName(event.target.value)}
            className="w-full rounded-lg border border-slate-200 p-3 text-sm"
          />
        </div>
        <button
          type="submit"
          disabled={savingName || !name.trim()}
          className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
        >
          {savingName ? 'Saving…' : 'Save name'}
        </button>
      </form>

      {/* Change Password */}
      <form onSubmit={handleChangePassword} className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-slate-900">Change password</h2>
        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-700">Current password</label>
          <input
            type="password"
            required
            value={currentPassword}
            onChange={(event) => setCurrentPassword(event.target.value)}
            className="w-full rounded-lg border border-slate-200 p-3 text-sm"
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
            className="w-full rounded-lg border border-slate-200 p-3 text-sm"
          />
        </div>
        <button
          type="submit"
          disabled={savingPassword}
          className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
        >
          {savingPassword ? 'Updating…' : 'Update password'}
        </button>
      </form>

      {/* Danger Zone */}
      <form onSubmit={handleDeleteAccount} className="space-y-4 rounded-xl border border-rose-200 bg-rose-50/40 p-6 shadow-sm">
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
            className="min-w-[240px] flex-1 rounded-lg border border-rose-200 bg-white p-2.5 text-sm"
          />
          <button
            type="submit"
            disabled={deleting || !deletePassword}
            className="rounded-lg bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {deleting ? 'Deleting…' : 'Delete account'}
          </button>
        </div>
      </form>
    </section>
  );
}
