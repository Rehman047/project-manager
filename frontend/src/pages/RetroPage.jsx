import { useCallback, useEffect, useMemo, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { Activity, CheckCircle2, Sparkles, Target, TrendingUp } from 'lucide-react';
import toast from 'react-hot-toast';

import client from '../api/client';
import Button from '../components/ui/Button';
import Card from '../components/ui/Card';
import EmptyState from '../components/ui/EmptyState';
import PageHeader from '../components/ui/PageHeader';
import Skeleton from '../components/ui/Skeleton';
import StatCard from '../components/ui/StatCard';
import useProjectRole from '../hooks/useProjectRole';
import { useAuthStore } from '../store/authStore';
import { useProjectStore } from '../store/projectStore';

const COLUMNS = [
  {
    key: 'went_well',
    title: 'What went well',
    headerBg: 'bg-emerald-50 border-emerald-200 text-emerald-800',
    accentBtn: 'bg-emerald-600 hover:bg-emerald-700',
  },
  {
    key: 'improve',
    title: 'What to improve',
    headerBg: 'bg-amber-50 border-amber-200 text-amber-800',
    accentBtn: 'bg-amber-600 hover:bg-amber-700',
  },
  {
    key: 'action',
    title: 'Action items',
    headerBg: 'bg-blue-50 border-blue-200 text-blue-800',
    accentBtn: 'bg-blue-600 hover:bg-blue-700',
  },
];

const SOURCE_BADGES = {
  gemini: { label: 'Gemini', className: 'bg-emerald-100 text-emerald-700' },
  groq: { label: 'Groq', className: 'bg-purple-100 text-purple-700' },
  cache: { label: 'Cache', className: 'bg-blue-100 text-blue-700' },
  fallback: { label: 'Offline rules', className: 'bg-amber-100 text-amber-800' },
};

function sortSprintsForRetro(list) {
  const rank = { closed: 0, active: 1, planned: 2 };
  return [...list].sort((a, b) => {
    const r = (rank[a.status] ?? 3) - (rank[b.status] ?? 3);
    if (r !== 0) return r;
    return String(b.end_date || '').localeCompare(String(a.end_date || ''));
  });
}

export default function RetroPage() {
  const activeProject = useProjectStore((state) => state.activeProject);
  const currentUser = useAuthStore((state) => state.user);
  const { can } = useProjectRole();

  const [sprints, setSprints] = useState([]);
  const [selectedSprintId, setSelectedSprintId] = useState('');
  const [retro, setRetro] = useState(null);
  const [loading, setLoading] = useState(false);
  const [drafts, setDrafts] = useState({ went_well: '', improve: '', action: '' });
  const [submitting, setSubmitting] = useState('');
  const [aiDraft, setAiDraft] = useState(null);
  const [loadingAI, setLoadingAI] = useState(false);

  useEffect(() => {
    if (!activeProject?.id) return;
    setAiDraft(null);
    client.get(`/api/projects/${activeProject.id}/sprints`)
      .then(({ data }) => {
        const sorted = sortSprintsForRetro(data);
        setSprints(sorted);
        setSelectedSprintId(sorted[0]?.id || '');
      })
      .catch((error) => toast.error(error.response?.data?.detail || 'Unable to load sprints'));
  }, [activeProject?.id]);

  const fetchRetro = useCallback(async () => {
    if (!activeProject?.id || !selectedSprintId) {
      setRetro(null);
      return;
    }
    setLoading(true);
    try {
      const { data } = await client.get(`/api/projects/${activeProject.id}/sprints/${selectedSprintId}/retro`);
      setRetro(data);
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Unable to load retrospective');
    } finally {
      setLoading(false);
    }
  }, [activeProject?.id, selectedSprintId]);

  useEffect(() => {
    fetchRetro();
  }, [fetchRetro]);

  const selectedSprint = useMemo(
    () => sprints.find((s) => s.id === selectedSprintId) || null,
    [sprints, selectedSprintId],
  );

  if (!activeProject) return <Navigate replace to="/" />;

  const isPlanned = selectedSprint?.status === 'planned';
  const canAdd = can('member') && !isPlanned;

  const canModifyItem = (item) =>
    !isPlanned && ((currentUser && String(item.author_id) === String(currentUser.id)) || can('pm'));

  const handleAddItem = async (category, text) => {
    const trimmed = text.trim();
    if (!trimmed || !selectedSprintId) return false;
    setSubmitting(category);
    try {
      const { data } = await client.post(
        `/api/projects/${activeProject.id}/sprints/${selectedSprintId}/retro`,
        { category, text: trimmed },
      );
      setRetro((current) =>
        current
          ? { ...current, [category]: [...current[category], data] }
          : current,
      );
      return true;
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Unable to add retro item');
      return false;
    } finally {
      setSubmitting('');
    }
  };

  const handleFormSubmit = async (event, category) => {
    event.preventDefault();
    const ok = await handleAddItem(category, drafts[category]);
    if (ok) {
      setDrafts((current) => ({ ...current, [category]: '' }));
    }
  };

  const handleToggleDone = async (item) => {
    try {
      const { data } = await client.put(
        `/api/projects/${activeProject.id}/sprints/${selectedSprintId}/retro/${item.id}`,
        { done: !item.done },
      );
      setRetro((current) => ({
        ...current,
        action: current.action.map((entry) => (entry.id === item.id ? data : entry)),
      }));
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Unable to update action item');
    }
  };

  const handleDeleteItem = async (category, itemId) => {
    try {
      await client.delete(`/api/projects/${activeProject.id}/sprints/${selectedSprintId}/retro/${itemId}`);
      setRetro((current) => ({
        ...current,
        [category]: current[category].filter((entry) => entry.id !== itemId),
      }));
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Unable to delete item');
    }
  };

  const handleCreateTask = async (item) => {
    try {
      await client.post(`/api/projects/${activeProject.id}/items`, {
        title: item.text,
        type: 'task',
        priority: 'medium',
        story_points: 1,
      });
      toast.success('Task created in backlog');
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Unable to create task');
    }
  };

  const handleGenerateAIDraft = async () => {
    if (!selectedSprintId) return;
    setLoadingAI(true);
    try {
      const { data } = await client.post(
        `/api/projects/${activeProject.id}/sprints/${selectedSprintId}/retro/ai-draft`,
      );
      setAiDraft(data);
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Unable to generate AI draft');
    } finally {
      setLoadingAI(false);
    }
  };

  const handleAddSuggestion = async (draftKey, category, index, text) => {
    const ok = await handleAddItem(category, text);
    if (ok) {
      setAiDraft((current) => {
        if (!current) return current;
        return {
          ...current,
          [draftKey]: current[draftKey].filter((_, idx) => idx !== index),
        };
      });
    }
  };

  const facts = retro?.sprint;
  const aiBadge = aiDraft ? SOURCE_BADGES[aiDraft.source] || { label: aiDraft.source, className: 'bg-blue-100 text-blue-800' } : null;

  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Continuous improvement"
        title="Sprint Retrospective"
        subtitle="Reflect on sprint delivery and turn improvements into backlog tasks."
        actions={(
          <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Select sprint"
            className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 shadow-sm focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
            value={selectedSprintId}
            onChange={(event) => {
              setSelectedSprintId(event.target.value);
              setAiDraft(null);
            }}
          >
            {sprints.map((sprint) => (
              <option key={sprint.id} value={sprint.id}>
                {sprint.name} ({sprint.status})
              </option>
            ))}
          </select>
          {canAdd && (
            <Button
              type="button"
              loading={loadingAI}
              disabled={!selectedSprintId}
              onClick={handleGenerateAIDraft}
            >
              <Sparkles size={17} /> {loadingAI ? 'Drafting…' : 'AI draft'}
            </Button>
          )}
          </div>
        )}
      />

      {sprints.length === 0 ? (
        <Card><EmptyState title="No sprints found for this project yet." description="Create a sprint to start a retrospective." icon={Activity} /></Card>
      ) : (
        <>
          {isPlanned && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
              This sprint is still <span className="font-semibold">planned</span>. Start or close the sprint before adding retrospective items.
            </div>
          )}

          {facts && (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard label="Committed points" value={facts.committed_points} icon={Target} />
              <StatCard label="Completed points" value={facts.completed_points} icon={CheckCircle2} />
              <StatCard label="Velocity" value={facts.velocity} icon={TrendingUp} />
              <StatCard label="Completion" value={`${facts.completion_percent}%`} icon={Activity} />
            </div>
          )}

          {aiDraft && (
            <Card className="space-y-4 border-l-4 border-blue-500 bg-blue-50/40 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <h2 className="text-base font-semibold text-blue-900">AI Retrospective Draft</h2>
                  {aiBadge && (
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${aiBadge.className}`}>
                      {aiBadge.label}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setAiDraft(null)}
                  className="text-xs font-medium text-slate-500 hover:text-slate-700"
                >
                  Dismiss
                </button>
              </div>
              <div className="grid gap-4 md:grid-cols-3">
                {[
                  { draftKey: 'went_well', category: 'went_well', label: 'What went well' },
                  { draftKey: 'improve', category: 'improve', label: 'What to improve' },
                  { draftKey: 'actions', category: 'action', label: 'Action items' },
                ].map((group) => (
                  <div key={group.draftKey} className="space-y-2 rounded-xl bg-white p-3 ring-1 ring-slate-900/5">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{group.label}</p>
                    {aiDraft[group.draftKey]?.length ? (
                      aiDraft[group.draftKey].map((text, idx) => (
                        <div key={`${group.draftKey}-${idx}`} className="flex items-start justify-between gap-2 rounded-lg bg-blue-50 p-2.5 text-xs text-slate-700">
                          <span>{text}</span>
                          <Button
                            size="sm"
                            className="shrink-0"
                            type="button"
                            onClick={() => handleAddSuggestion(group.draftKey, group.category, idx, text)}
                          >
                            Add
                          </Button>
                        </div>
                      ))
                    ) : (
                      <p className="text-xs text-slate-400">All suggestions added.</p>
                    )}
                  </div>
                ))}
              </div>
            </Card>
          )}

          <div className="grid gap-6 lg:grid-cols-3">
            {COLUMNS.map((col) => {
              const items = retro?.[col.key] || [];
              return (
                <Card key={col.key} className="flex flex-col overflow-hidden">
                  <div className={`flex items-center justify-between border-b px-4 py-3 ${col.headerBg}`}>
                    <h2 className="font-semibold">{col.title}</h2>
                    <span className="rounded-full bg-white/80 px-2.5 py-0.5 text-xs font-semibold">{items.length}</span>
                  </div>

                  <div className="flex-1 space-y-3 p-4">
                    {loading && !retro ? (
                      <div className="space-y-2"><Skeleton className="h-16" /><Skeleton className="h-16" /></div>
                    ) : items.length === 0 ? (
                      <p className="text-sm text-slate-400">No items yet.</p>
                    ) : (
                      items.map((item) => (
                        <div key={item.id} className="rounded-lg border border-blue-100 bg-blue-50/70 p-3">
                          <div className="flex items-start gap-2.5">
                            {col.key === 'action' && (
                              <input
                                type="checkbox"
                                checked={item.done}
                                disabled={!canModifyItem(item)}
                                onChange={() => handleToggleDone(item)}
                                className="mt-1 h-4 w-4 rounded border-blue-300 text-blue-600 focus:ring-blue-500 disabled:cursor-not-allowed"
                                aria-label="Mark action item done"
                              />
                            )}
                            <p className={`flex-1 text-sm text-slate-800 ${item.done ? 'line-through text-slate-400' : ''}`}>
                              {item.text}
                            </p>
                          </div>
                          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                            <span>{item.author_name}</span>
                            <div className="flex items-center gap-2">
                              {col.key === 'action' && can('member') && (
                                <button
                                  type="button"
                                  onClick={() => handleCreateTask(item)}
                                  className="rounded border border-blue-200 bg-white px-2 py-1 font-medium text-blue-600 hover:bg-blue-50"
                                >
                                  Create task
                                </button>
                              )}
                              {canModifyItem(item) && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteItem(col.key, item.id)}
                                  className="rounded border border-rose-200 bg-white px-2 py-1 font-medium text-rose-600 hover:bg-rose-50"
                                >
                                  Delete
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  {canAdd && (
                    <form onSubmit={(event) => handleFormSubmit(event, col.key)} className="border-t border-blue-100 p-4">
                      <div className="flex gap-2">
                        <input
                          type="text"
                          placeholder={`Add to ${col.title.toLowerCase()}...`}
                          value={drafts[col.key]}
                          onChange={(event) =>
                            setDrafts((current) => ({ ...current, [col.key]: event.target.value }))
                          }
                          className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
                        />
                        <Button
                          size="sm"
                          type="submit"
                          disabled={submitting === col.key || !drafts[col.key].trim()}
                          className={col.accentBtn}
                        >
                          Add
                        </Button>
                      </div>
                    </form>
                  )}
                </Card>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}
