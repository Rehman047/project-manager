import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { ClipboardList, Gauge, ListTree, ShieldAlert, Sparkles } from 'lucide-react';
import toast from 'react-hot-toast';

import client from '../api/client';
import Button from '../components/ui/Button';
import Card, { CardHeader } from '../components/ui/Card';
import EmptyState from '../components/ui/EmptyState';
import PageHeader from '../components/ui/PageHeader';
import { useProjectStore } from '../store/projectStore';

const tools = [
  { id: 'create-task', title: 'Create with AI', description: 'Turn a plain-English idea into a structured work item.', icon: Sparkles },
  { id: 'breakdown-epic', title: 'Break down work', description: 'Split an epic into actionable implementation tasks.', icon: ListTree },
  { id: 'plan-sprint', title: 'Plan sprint', description: 'Recommend the highest-value work within capacity.', icon: Gauge },
  { id: 'detect-risks', title: 'Detect risks', description: 'Find blockers, overload, and delivery risks.', icon: ShieldAlert },
  { id: 'summary', title: 'Stand-up summary', description: 'Generate a concise progress and blocker report.', icon: ClipboardList },
];

const SOURCE_BADGES = {
  gemini: { label: 'Gemini', className: 'bg-emerald-100 text-emerald-800' },
  groq: { label: 'Groq', className: 'bg-purple-100 text-purple-800' },
  cache: { label: 'Cache', className: 'bg-blue-100 text-blue-800' },
  fallback: { label: 'Offline rules', className: 'bg-amber-100 text-amber-800' },
};

function AIResult({ tool, result }) {
  if (!result) {
    return (
      <EmptyState title="Ready when you are" description="Choose a tool and run an analysis." icon={Sparkles} />
    );
  }

  if (tool === 'create-task') {
    return (
      <div className="space-y-4">
        <div className="rounded-xl border border-blue-100 bg-white p-4">
          <p className="text-lg font-semibold text-blue-900">{result.title}</p>
          <p className="mt-2 text-sm leading-6 text-slate-600">{result.description}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 capitalize">{result.type}</span>
            <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700 capitalize">{result.priority} priority</span>
            <span className="rounded-full bg-blue-100 px-3 py-1 text-xs font-semibold text-blue-800">{result.story_points} points</span>
          </div>
        </div>
        {result.labels?.length > 0 && <p className="text-sm text-slate-600">Labels: {result.labels.join(', ')}</p>}
      </div>
    );
  }

  if (tool === 'breakdown-epic') {
    return (
      <div className="space-y-3">
        {result.items?.map((item, index) => (
          <article key={`${item.title}-${index}`} className="rounded-xl border border-blue-100 bg-white p-4">
            <div className="flex items-start justify-between gap-3"><p className="font-semibold text-blue-900">{item.title}</p><span className="shrink-0 rounded-full bg-blue-100 px-2 py-1 text-xs text-blue-800">{item.story_points} pts</span></div>
            <p className="mt-2 text-sm leading-6 text-slate-600">{item.description}</p>
          </article>
        ))}
      </div>
    );
  }

  if (tool === 'plan-sprint') {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-blue-50 p-4"><p className="text-xs uppercase tracking-wide text-blue-800">Recommended</p><p className="mt-1 text-2xl font-bold text-blue-900">{result.recommended_items?.length || 0}</p></div>
          <div className="rounded-xl bg-blue-50 p-4"><p className="text-xs uppercase tracking-wide text-blue-800">Total points</p><p className="mt-1 text-2xl font-bold text-blue-900">{result.total_points}</p></div>
        </div>
        <p className="text-sm text-slate-600">{result.rationale}</p>
        <div className="space-y-2">{result.recommended_items?.map((item) => <div key={item.work_item_id} className="rounded-lg border border-blue-100 p-3"><p className="text-sm font-semibold text-blue-900">{item.title}</p><p className="mt-1 text-xs text-slate-600">{item.story_points} points · {item.priority}</p></div>)}</div>
      </div>
    );
  }

  if (tool === 'detect-risks') {
    return (
      <div className="space-y-4">
        <div className="rounded-xl bg-blue-50 p-4"><p className="text-xs uppercase tracking-wide text-blue-800">Health score</p><p className="mt-1 text-3xl font-bold text-emerald-700">{result.health_score}%</p></div>
        {result.risks?.length ? result.risks.map((risk, index) => <article key={`${risk.title}-${index}`} className="rounded-xl border border-blue-100 p-4"><p className="text-xs font-semibold uppercase text-amber-700">{risk.severity} · {risk.category}</p><p className="mt-2 font-semibold text-blue-900">{risk.title}</p><p className="mt-1 text-sm leading-6 text-slate-600">{risk.description}</p><p className="mt-3 text-xs text-slate-600">Mitigation: {risk.mitigation}</p></article>) : <p className="text-sm text-emerald-700">No significant risks detected.</p>}
      </div>
    );
  }

  if (tool === 'summary') {
    return (
      <div className="space-y-4 text-sm">
        <p className="text-lg font-semibold text-blue-900">{result.headline}</p>
        {result.completed_highlights?.length > 0 && <div><p className="mb-2 text-xs font-semibold uppercase tracking-wide text-emerald-700">Completed</p><ul className="list-disc space-y-1 pl-5 text-slate-700">{result.completed_highlights.map((value, index) => <li key={index}>{value}</li>)}</ul></div>}
        {result.in_progress_highlights?.length > 0 && <div><p className="mb-2 text-xs font-semibold uppercase tracking-wide text-blue-700">In progress</p><ul className="list-disc space-y-1 pl-5 text-slate-700">{result.in_progress_highlights.map((value, index) => <li key={index}>{value}</li>)}</ul></div>}
        {result.blockers?.length > 0 && <div><p className="mb-2 text-xs font-semibold uppercase tracking-wide text-amber-700">Blockers</p><ul className="list-disc space-y-1 pl-5 text-slate-700">{result.blockers.map((value, index) => <li key={index}>{value}</li>)}</ul></div>}
      </div>
    );
  }

  return null;
}

export default function AIPage() {
  const activeProject = useProjectStore((state) => state.activeProject);
  const [activeTool, setActiveTool] = useState('create-task');
  const [prompt, setPrompt] = useState('');
  const [capacity, setCapacity] = useState(20);
  const [itemId, setItemId] = useState('');
  const [items, setItems] = useState([]);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const sourceBadge = result?.source
    ? SOURCE_BADGES[result.source] || { label: result.source, className: 'bg-blue-100 text-blue-800' }
    : null;

  useEffect(() => {
    if (!activeProject) return;
    client.get(`/api/projects/${activeProject.id}/items`)
      .then(({ data }) => setItems(data))
      .catch(() => toast.error('Unable to load project work items'));
  }, [activeProject]);

  if (!activeProject) return <Navigate replace to="/" />;

  const runAI = async () => {
    setLoading(true);
    setResult(null);
    try {
      let payload = {};
      let endpoint = activeTool;
      if (activeTool === 'create-task') payload = { prompt };
      if (activeTool === 'breakdown-epic') payload = { work_item_id: itemId };
      if (activeTool === 'plan-sprint') payload = { capacity_points: Number(capacity) };
      if (activeTool === 'detect-risks') payload = {};
      if (activeTool === 'summary') payload = { days: 7 };
      if (activeTool === 'breakdown-epic' && !itemId) {
        toast.error('Select a work item to break down');
        setLoading(false);
        return;
      }
      const { data } = await client.post(`/api/projects/${activeProject.id}/ai/${endpoint}`, payload);
      setResult(data);
    } catch (error) {
      toast.error(error.response?.data?.detail || 'AI request failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section>
      <PageHeader
        eyebrow="AI workspace"
        title="Turn project data into action"
        subtitle="Generate work, plan capacity, identify risks, and prepare stand-ups."
        actions={<Link to="/ai/history" className="inline-flex items-center rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2">View history</Link>}
      />

      <div className="grid gap-6 xl:grid-cols-[230px_minmax(0,1fr)_minmax(320px,0.75fr)]">
        <aside className="space-y-2">
          {tools.map((tool) => (
            <button key={tool.id} onClick={() => { setActiveTool(tool.id); setResult(null); }}
              className={`w-full rounded-2xl p-4 text-left shadow-sm ring-1 transition duration-150 ${activeTool === tool.id ? 'bg-blue-50 text-blue-700 ring-blue-200' : 'bg-white text-slate-600 ring-slate-900/5 hover:bg-blue-50/60 hover:text-blue-700'}`}>
              <tool.icon size={19} strokeWidth={1.75} aria-hidden="true" />
              <span className={`mt-2 block text-sm font-semibold ${activeTool === tool.id ? 'text-blue-900' : 'text-slate-900'}`}>{tool.title}</span>
              <span className="mt-1 block text-xs leading-5 text-slate-500">{tool.description}</span>
            </button>
          ))}
        </aside>

        <Card className="p-6">
          <CardHeader title={tools.find((tool) => tool.id === activeTool)?.title} description="Provide context to generate a project-aware result." />
          <div className="mt-5 space-y-4">
            {activeTool === 'create-task' && <div>
              <label className="mb-2 block text-sm font-medium text-slate-700">What needs to be done?</label>
              <textarea className="min-h-36 w-full resize-none rounded-xl border border-slate-300 p-4 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
                value={prompt} onChange={(event) => setPrompt(event.target.value)} placeholder="Example: Users should be able to reset their password by email..." />
            </div>}
            {activeTool === 'breakdown-epic' && <div>
              <label className="mb-2 block text-sm font-medium text-slate-700">Choose an epic or story</label>
              <select className="w-full rounded-xl border border-slate-300 bg-white p-3 focus:border-blue-500 focus:ring-4 focus:ring-blue-100" value={itemId} onChange={(event) => setItemId(event.target.value)}>
                <option value="">Select work item</option>
                {items.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
              </select>
            </div>}
            {activeTool === 'plan-sprint' && <div>
              <label className="mb-2 block text-sm font-medium text-slate-700">Available capacity (story points)</label>
              <input type="number" min="1" className="w-full rounded-xl border border-slate-300 p-3 focus:border-blue-500 focus:ring-4 focus:ring-blue-100" value={capacity} onChange={(event) => setCapacity(event.target.value)} />
            </div>}
            {['detect-risks', 'summary'].includes(activeTool) && <div className="rounded-xl bg-blue-50 p-5 text-sm text-slate-700">
              This analysis uses the current project and sprint data.
            </div>}
            <Button className="w-full py-3" loading={loading} disabled={activeTool === 'create-task' && !prompt.trim()} onClick={runAI}>
              <Sparkles size={17} /> {loading ? 'Analyzing…' : 'Generate with AI'}
            </Button>
          </div>
        </Card>

        <Card className="min-h-96 p-6">
          <CardHeader
            title="AI result"
            className="mb-5"
            action={sourceBadge && (
              <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${sourceBadge.className}`}>
                {sourceBadge.label}
              </span>
            )}
          />
          <AIResult tool={activeTool} result={result} />
        </Card>
      </div>
    </section>
  );
}
