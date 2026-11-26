import { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';

import client from '../api/client';
import InviteMemberModal from '../components/project/InviteMemberModal';
import useProjectRole from '../hooks/useProjectRole';
import { useAuthStore } from '../store/authStore';
import { useProjectStore } from '../store/projectStore';

const ROLES = [
  { value: 'viewer', label: 'Viewer' },
  { value: 'member', label: 'Member' },
  { value: 'pm', label: 'Project manager' },
  { value: 'admin', label: 'Admin' },
];

export default function SettingsPage() {
  const navigate = useNavigate();
  const currentUser = useAuthStore((state) => state.user);
  const activeProject = useProjectStore((state) => state.activeProject);
  const setActiveProject = useProjectStore((state) => state.setActiveProject);
  const clearActiveProject = useProjectStore((state) => state.clearActiveProject);
  const { isOwner, can, loading: roleLoading } = useProjectRole();

  const [project, setProject] = useState(activeProject);
  const [name, setName] = useState(activeProject?.name || '');
  const [description, setDescription] = useState(activeProject?.description || '');
  const [aiEnabled, setAiEnabled] = useState(activeProject?.ai_enabled ?? true);
  const [members, setMembers] = useState([]);
  const [showInvite, setShowInvite] = useState(false);
  const [savingGeneral, setSavingGeneral] = useState(false);
  const [togglingAI, setTogglingAI] = useState(false);
  const [updatingMemberId, setUpdatingMemberId] = useState(null);
  const [confirmName, setConfirmName] = useState('');
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!activeProject?.id) return;
    client.get(`/api/projects/${activeProject.id}`)
      .then(({ data }) => {
        setProject(data);
        setName(data.name || '');
        setDescription(data.description || '');
        setAiEnabled(Boolean(data.ai_enabled));
      })
      .catch((error) => toast.error(error.response?.data?.detail || 'Unable to load project settings'));

    client.get(`/api/projects/${activeProject.id}/members`)
      .then(({ data }) => setMembers(data))
      .catch(() => setMembers([]));
  }, [activeProject?.id]);

  if (!activeProject) return <Navigate replace to="/" />;

  const canEditGeneral = can('pm');
  const canManageAI = can('admin') || isOwner;
  const canChangeRoles = can('admin') || isOwner;
  const canManageMembers = can('pm');

  const handleSaveGeneral = async (event) => {
    event.preventDefault();
    setSavingGeneral(true);
    try {
      const { data } = await client.put(`/api/projects/${activeProject.id}`, {
        name: name.trim(),
        description,
      });
      setProject(data);
      setActiveProject(data);
      toast.success('Project settings saved');
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Unable to update project');
    } finally {
      setSavingGeneral(false);
    }
  };

  const handleToggleAI = async () => {
    const nextValue = !aiEnabled;
    setTogglingAI(true);
    try {
      const { data } = await client.put(`/api/projects/${activeProject.id}`, {
        ai_enabled: nextValue,
      });
      setProject(data);
      setAiEnabled(Boolean(data.ai_enabled));
      setActiveProject(data);
      toast.success(data.ai_enabled ? 'AI features enabled' : 'AI features disabled');
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Unable to update AI setting');
    } finally {
      setTogglingAI(false);
    }
  };

  const handleRoleChange = async (userId, nextRole) => {
    setUpdatingMemberId(userId);
    try {
      const { data } = await client.put(`/api/projects/${activeProject.id}/members/${userId}`, {
        role: nextRole,
      });
      setMembers((current) =>
        current.map((member) => (String(member.user_id) === String(userId) ? data : member)),
      );
      toast.success(`Updated ${data.user_name}'s role to ${data.role}`);
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Unable to change role');
    } finally {
      setUpdatingMemberId(null);
    }
  };

  const handleRemoveMember = async (member) => {
    if (!window.confirm(`Remove ${member.user_name} from this project?`)) return;
    setUpdatingMemberId(member.user_id);
    try {
      await client.delete(`/api/projects/${activeProject.id}/members/${member.user_id}`);
      setMembers((current) => current.filter((m) => String(m.user_id) !== String(member.user_id)));
      toast.success(`Removed ${member.user_name}`);
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Unable to remove member');
    } finally {
      setUpdatingMemberId(null);
    }
  };

  const handleDeleteProject = async (event) => {
    event.preventDefault();
    if (confirmName !== project?.name) return;
    setDeleting(true);
    try {
      await client.delete(`/api/projects/${activeProject.id}`);
      clearActiveProject();
      toast.success('Project deleted');
      navigate('/');
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Unable to delete project');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <section className="space-y-6">
      <div>
        <p className="mb-1 text-sm font-semibold text-blue-600">Configuration</p>
        <h1 className="text-3xl font-bold text-slate-950">Project Settings</h1>
        <p className="mt-2 text-slate-500">Manage project details, AI access, and team permissions.</p>
      </div>

      {/* General */}
      <form onSubmit={handleSaveGeneral} className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">General</h2>
            <p className="text-sm text-slate-500">Update project name and description.</p>
          </div>
          {!roleLoading && !canEditGeneral && (
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">Read-only</span>
          )}
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-700">Project name</label>
          <input
            required
            disabled={!canEditGeneral || savingGeneral}
            className="w-full rounded-lg border border-slate-200 p-3 text-sm disabled:bg-slate-50 disabled:text-slate-500"
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-700">Description</label>
          <textarea
            rows={3}
            disabled={!canEditGeneral || savingGeneral}
            className="w-full rounded-lg border border-slate-200 p-3 text-sm disabled:bg-slate-50 disabled:text-slate-500"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
          />
        </div>
        {canEditGeneral && (
          <div>
            <button
              type="submit"
              disabled={savingGeneral || !name.trim()}
              className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {savingGeneral ? 'Saving…' : 'Save changes'}
            </button>
          </div>
        )}
      </form>

      {/* AI Features */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="max-w-xl">
          <h2 className="text-lg font-semibold text-slate-900">AI Features</h2>
          <p className="mt-1 text-sm text-slate-500">
            Enable or disable Gemini and offline AI assistants for this project. When off, AI endpoints return 403.
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={aiEnabled}
          aria-label="Toggle AI features"
          disabled={!canManageAI || togglingAI}
          onClick={handleToggleAI}
          className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition ${
            aiEnabled ? 'bg-blue-600' : 'bg-slate-300'
          } ${!canManageAI ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'}`}
        >
          <span
            className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${
              aiEnabled ? 'translate-x-6' : 'translate-x-1'
            }`}
          />
        </button>
      </div>

      {/* Members and Roles */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Members and Roles</h2>
            <p className="text-sm text-slate-500">View members and manage access levels.</p>
          </div>
          {canManageMembers && (
            <button
              type="button"
              onClick={() => setShowInvite(true)}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
            >
              + Invite member
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Member</th>
                <th className="px-4 py-3">Role</th>
                {canManageMembers && <th className="px-4 py-3 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {members.map((member) => {
                const isProjectOwner = project && String(member.user_id) === String(project.owner_id);
                const isSelf = currentUser && String(member.user_id) === String(currentUser.id);
                return (
                  <tr key={member.user_id}>
                    <td className="px-4 py-3 font-medium text-slate-900">
                      <span>{member.user_name}</span>
                      {isProjectOwner && (
                        <span className="ml-2 rounded-full bg-blue-50 px-2 py-0.5 text-xs font-semibold text-blue-700">
                          Owner
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <select
                        aria-label={`Role for ${member.user_name}`}
                        disabled={!canChangeRoles || isProjectOwner || updatingMemberId === member.user_id}
                        value={member.role}
                        onChange={(event) => handleRoleChange(member.user_id, event.target.value)}
                        className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm capitalize disabled:bg-slate-50 disabled:text-slate-500"
                      >
                        {ROLES.map((item) => (
                          <option key={item.value} value={item.value}>
                            {item.label}
                          </option>
                        ))}
                      </select>
                    </td>
                    {canManageMembers && (
                      <td className="px-4 py-3 text-right">
                        {!isProjectOwner && !isSelf ? (
                          <button
                            type="button"
                            disabled={updatingMemberId === member.user_id}
                            onClick={() => handleRemoveMember(member)}
                            className="rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                          >
                            Remove
                          </button>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Danger Zone */}
      {isOwner && (
        <form onSubmit={handleDeleteProject} className="space-y-4 rounded-xl border border-rose-200 bg-rose-50/40 p-6 shadow-sm">
          <div>
            <h2 className="text-lg font-semibold text-rose-700">Danger zone</h2>
            <p className="mt-1 text-sm text-rose-700/80">
              Deleting this project is permanent. Type <span className="font-semibold">{project?.name}</span> to confirm.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="text"
              placeholder={project?.name || 'Project name'}
              value={confirmName}
              onChange={(event) => setConfirmName(event.target.value)}
              className="min-w-[240px] flex-1 rounded-lg border border-rose-200 bg-white p-2.5 text-sm"
            />
            <button
              type="submit"
              disabled={deleting || confirmName !== project?.name}
              className="rounded-lg bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {deleting ? 'Deleting…' : 'Delete project'}
            </button>
          </div>
        </form>
      )}

      {showInvite && (
        <InviteMemberModal
          projectId={activeProject.id}
          onClose={() => setShowInvite(false)}
          onAdded={(member) => setMembers((current) => [...current, member])}
        />
      )}
    </section>
  );
}
