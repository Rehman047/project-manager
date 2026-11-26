import { useCallback, useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { Activity, ArrowLeft, Database, Sparkles, WifiOff, Zap } from 'lucide-react';
import toast from 'react-hot-toast';

import client from '../api/client';
import Button from '../components/ui/Button';
import Card from '../components/ui/Card';
import EmptyState from '../components/ui/EmptyState';
import PageHeader from '../components/ui/PageHeader';
import Skeleton from '../components/ui/Skeleton';
import StatCard from '../components/ui/StatCard';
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
      <PageHeader
        eyebrow="AI telemetry"
        title="AI Call History"
        subtitle="Audit model usage, cache hits, fallback behavior, and response times."
        actions={<Link to="/ai" className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2"><ArrowLeft size={16} /> Back to AI Assistant</Link>}
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard label="Total calls" value={stats.total} icon={Activity} trend={`Avg response: ${Math.round(stats.avg_duration_ms || 0)} ms`} />
        <StatCard label="Gemini" value={`${pct(stats.gemini, stats.total)}%`} icon={Sparkles} trend={`${stats.gemini} live model calls`} />
        <StatCard label="Groq" value={`${pct(stats.groq, stats.total)}%`} icon={Zap} trend={`${stats.groq} backup model calls`} />
        <StatCard label="Cache" value={`${pct(stats.cache, stats.total)}%`} icon={Database} trend={`${stats.cache} cached responses`} />
        <StatCard label="Offline rules" value={`${pct(stats.fallback, stats.total)}%`} icon={WifiOff} trend={`${stats.fallback} fallback calls`} />
      </div>

      <Card className="flex flex-wrap items-center gap-3 p-4">
        <select
          aria-label="Filter by feature"
          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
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
          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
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
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => {
              setFeature('');
              setSource('');
              setOffset(0);
            }}
          >
            Clear
          </Button>
        )}

        <span className="ml-auto text-sm text-slate-500">
          Showing {items.length} of {total} events
        </span>
      </Card>

      {items.length === 0 ? (
        loading
          ? <Card className="space-y-3 p-6"><Skeleton className="h-5 w-48" /><Skeleton className="h-4 w-full" /><Skeleton className="h-4 w-3/4" /></Card>
          : <Card><EmptyState title="No AI calls recorded yet" description="No events match the selected filters." icon={Activity} /></Card>
      ) : (
        <Card className="overflow-x-auto">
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
                  className: 'bg-blue-100 text-blue-800',
                };
                return (
                  <tr key={row.id} className="transition-colors hover:bg-blue-50/50">
                    <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                      {new Date(row.created_at).toLocaleString()}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-medium text-blue-900">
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
        </Card>
      )}

      {total > PAGE_SIZE && (
        <div className="flex items-center justify-between">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={!hasPrev || loading}
            onClick={() => setOffset((current) => Math.max(0, current - PAGE_SIZE))}
          >
            Previous
          </Button>
          <span className="text-sm text-slate-500">
            Page {Math.floor(offset / PAGE_SIZE) + 1} of {Math.max(1, Math.ceil(total / PAGE_SIZE))}
          </span>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={!hasNext || loading}
            onClick={() => setOffset((current) => current + PAGE_SIZE)}
          >
            Next
          </Button>
        </div>
      )}
    </section>
  );
}
