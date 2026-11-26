import { useCallback, useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import toast from 'react-hot-toast';

import client from '../api/client';
import { useProjectStore } from '../store/projectStore';

const PAGE_SIZE = 50;

const FEATURE_LABELS = {
  'create-task': 'Create task',
  'breakdown-epic': 'Break down work',
  'plan-sprint': 'Plan sprint',
  'detect-risks': 'Detect risks',
  summary: 'Stand-up summary',
  'retro-draft': 'Retro draft',
};

const SOURCE_BADGES = {
  gemini: { label: 'Gemini', className: 'bg-emerald-100 text-emerald-700' },
  groq: { label: 'Groq', className: 'bg-purple-100 text-purple-700' },
  cache: { label: 'Cache', className: 'bg-blue-100 text-blue-700' },
  fallback: { label: 'Offline rules', className: 'bg-amber-100 text-amber-800' },
};

function pct(part, total) {
  if (!total) return 0;
  return Math.round((part / total) * 100);
}

export default function AIHistoryPage() {
  const activeProject = useProjectStore((state) => state.activeProject);
  const [feature, setFeature] = useState('');
  const [source, setSource] = useState('');
  const [offset, setOffset] = useState(0);
  const [data, setData] = useState({
    items: [],
    total: 0,
    stats: { total: 0, gemini: 0, groq: 0, cache: 0, fallback: 0, avg_duration_ms: 0 },
  });
  const [loading, setLoading] = useState(false);

  const fetchHistory = useCallback(async () => {
    if (!activeProject) return;
    setLoading(true);
    try {
      const response = await client.get(`/api/projects/${activeProject.id}/ai/history`, {
        params: {
          feature,
          source,
          limit: PAGE_SIZE,
          offset,
        },
      });
      setData(response.data);
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Unable to load AI call history');
    } finally {
      setLoading(false);
    }
  }, [activeProject, feature, source, offset]);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  if (!activeProject) return <Navigate replace to="/" />;

  const { stats, items, total } = data;
  const hasPrev = offset > 0;
  const hasNext = offset + PAGE_SIZE < total;

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-1 text-sm font-semibold text-blue-600">AI telemetry</p>
          <h1 className="text-3xl font-bold text-slate-950">AI Call History</h1>
          <p className="mt-2 text-slate-500">Audit model usage, cache hits, fallback behavior, and response times.</p>
        </div>
        <Link
          to="/ai"
          className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
        >
          ← Back to AI Assistant
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Total calls</p>
          <p className="mt-2 text-3xl font-bold text-slate-950">{stats.total}</p>
          <p className="mt-1 text-xs text-slate-500">Avg response: {Math.round(stats.avg_duration_ms || 0)} ms</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-emerald-600">Gemini</p>
          <p className="mt-2 text-3xl font-bold text-emerald-700">{pct(stats.gemini, stats.total)}%</p>
          <p className="mt-1 text-xs text-slate-500">{stats.gemini} live model calls</p>
        </div>
        <div className="rounded-xl border border-purple-200 bg-purple-50/60 p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-purple-700">Groq</p>
          <p className="mt-2 text-3xl font-bold text-purple-700">{pct(stats.groq, stats.total)}%</p>
          <p className="mt-1 text-xs text-purple-800/80">{stats.groq} backup model calls</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-blue-600">Cache</p>
          <p className="mt-2 text-3xl font-bold text-blue-700">{pct(stats.cache, stats.total)}%</p>
          <p className="mt-1 text-xs text-slate-500">{stats.cache} cached responses</p>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-amber-700">Offline rules</p>
          <p className="mt-2 text-3xl font-bold text-amber-700">{pct(stats.fallback, stats.total)}%</p>
          <p className="mt-1 text-xs text-amber-800/80">{stats.fallback} fallback calls</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <select
          aria-label="Filter by feature"
          className="rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-700"
          value={feature}
          onChange={(event) => {
            setFeature(event.target.value);
            setOffset(0);
          }}
        >
          <option value="">All features</option>
          {Object.entries(FEATURE_LABELS).map(([key, label]) => (
            <option key={key} value={key}>{label}</option>
          ))}
        </select>

        <select
          aria-label="Filter by source"
          className="rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-700"
          value={source}
          onChange={(event) => {
            setSource(event.target.value);
            setOffset(0);
          }}
        >
          <option value="">All sources</option>
          <option value="gemini">Gemini</option>
          <option value="groq">Groq</option>
          <option value="cache">Cache</option>
          <option value="fallback">Offline rules</option>
        </select>

        {(feature || source) && (
          <button
            type="button"
            className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
            onClick={() => {
              setFeature('');
              setSource('');
              setOffset(0);
            }}
          >
            Clear
          </button>
        )}

        <span className="ml-auto text-sm text-slate-500">
          Showing {items.length} of {total} events
        </span>
      </div>

      {items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-slate-500">
          {loading ? 'Loading AI call history…' : 'No AI calls recorded yet for the selected filters.'}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Time</th>
                <th className="px-4 py-3">Feature</th>
                <th className="px-4 py-3">Source</th>
                <th className="px-4 py-3">Duration</th>
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Error</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((row) => {
                const badge = SOURCE_BADGES[row.source] || {
                  label: row.source,
                  className: 'bg-slate-100 text-slate-700',
                };
                return (
                  <tr key={row.id} className="hover:bg-slate-50/70">
                    <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                      {new Date(row.created_at).toLocaleString()}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-medium text-slate-900">
                      {FEATURE_LABELS[row.feature] || row.feature}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${badge.className}`}>
                        {badge.label}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-600">{row.duration_ms} ms</td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-600">{row.user_name || '—'}</td>
                    <td className="max-w-xs truncate px-4 py-3 text-slate-500" title={row.error || ''}>
                      {row.error || '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {total > PAGE_SIZE && (
        <div className="flex items-center justify-between">
          <button
            type="button"
            disabled={!hasPrev || loading}
            onClick={() => setOffset((current) => Math.max(0, current - PAGE_SIZE))}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Previous
          </button>
          <span className="text-sm text-slate-500">
            Page {Math.floor(offset / PAGE_SIZE) + 1} of {Math.max(1, Math.ceil(total / PAGE_SIZE))}
          </span>
          <button
            type="button"
            disabled={!hasNext || loading}
            onClick={() => setOffset((current) => current + PAGE_SIZE)}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Next
          </button>
        </div>
      )}
    </section>
  );
}
