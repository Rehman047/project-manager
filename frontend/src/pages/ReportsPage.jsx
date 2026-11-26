import { useEffect, useMemo, useState } from 'react';
import { Navigate } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download } from 'lucide-react';
import toast from 'react-hot-toast';

import client from '../api/client';
import Button from '../components/ui/Button';
import Card, { CardHeader } from '../components/ui/Card';
import EmptyState from '../components/ui/EmptyState';
import PageHeader from '../components/ui/PageHeader';
import Skeleton from '../components/ui/Skeleton';
import { useProjectStore } from '../store/projectStore';

const STATUSES = [
  { key: 'todo', name: 'To do', color: '#64748b' },
  { key: 'in_progress', name: 'In progress', color: '#2563eb' },
  { key: 'review', name: 'Review', color: '#d97706' },
  { key: 'done', name: 'Done', color: '#16a34a' },
];
const PRIORITIES = ['low', 'medium', 'high', 'urgent'];
const TYPES = ['epic', 'story', 'task', 'bug'];

function ChartCard({ title, children }) {
  return (
    <Card className="p-5">
      <CardHeader title={title} className="mb-4" />
      <div className="h-72">{children}</div>
    </Card>
  );
}

function csvCell(value) {
  return `"${String(value ?? '').replaceAll('"', '""')}"`;
}

export default function ReportsPage() {
  const activeProject = useProjectStore((state) => state.activeProject);
  const [items, setItems] = useState([]);
  const [sprints, setSprints] = useState([]);
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!activeProject?.id) return undefined;
    let cancelled = false;
    setLoading(true);
    Promise.all([
      client.get(`/api/projects/${activeProject.id}/items`),
      client.get(`/api/projects/${activeProject.id}/sprints`),
      client.get(`/api/projects/${activeProject.id}/members`),
    ])
      .then(([itemsResponse, sprintsResponse, membersResponse]) => {
        if (cancelled) return;
        setItems(itemsResponse.data);
        setSprints(sprintsResponse.data);
        setMembers(membersResponse.data);
      })
      .catch((error) => {
        if (!cancelled) toast.error(error.response?.data?.detail || 'Unable to load project reports');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeProject?.id]);

  const sprintsByDelivery = useMemo(
    () => [...sprints].sort((a, b) => String(a.start_date || '').localeCompare(String(b.start_date || ''))),
    [sprints],
  );
  const statusData = useMemo(
    () => STATUSES.map((status) => ({
      name: status.name,
      value: items.filter((item) => item.status === status.key).length,
      color: status.color,
    })),
    [items],
  );
  const priorityData = useMemo(
    () => PRIORITIES.map((priority) => ({
      name: priority[0].toUpperCase() + priority.slice(1),
      count: items.filter((item) => item.priority === priority).length,
    })),
    [items],
  );
  const typeData = useMemo(
    () => TYPES.map((type) => ({
      name: type[0].toUpperCase() + type.slice(1),
      count: items.filter((item) => item.type === type).length,
    })),
    [items],
  );
  const openPointsByMember = useMemo(
    () => members
      .map((member) => ({
        name: member.user_name,
        points: items
          .filter((item) => item.assignee_id === member.user_id && item.status !== 'done')
          .reduce((sum, item) => sum + (item.story_points || 0), 0),
      }))
      .sort((a, b) => a.name.localeCompare(b.name)),
    [items, members],
  );

  if (!activeProject) return <Navigate replace to="/" />;

  const exportCsv = () => {
    const memberNames = new Map(members.map((member) => [member.user_id, member.user_name]));
    const sprintNames = new Map(sprints.map((sprint) => [sprint.id, sprint.name]));
    const rows = [
      ['title', 'type', 'status', 'priority', 'assignee', 'points', 'due date', 'sprint'],
      ...items.map((item) => [
        item.title,
        item.type,
        item.status,
        item.priority,
        memberNames.get(item.assignee_id) || '',
        item.story_points ?? '',
        item.due_date || '',
        sprintNames.get(item.sprint_id) || '',
      ]),
    ];
    const csv = rows.map((row) => row.map(csvCell).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `${activeProject.name.replace(/[^a-z0-9-_]+/gi, '-')}-work-items.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  };

  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Project insights"
        title="Reports"
        subtitle="Review delivery and work distribution for this project."
        actions={<Button variant="secondary" disabled={loading} onClick={exportCsv}><Download size={16} /> Export CSV</Button>}
      />

      {loading ? (
        <div className="grid gap-6 xl:grid-cols-2">
          <Skeleton className="h-96" /><Skeleton className="h-96" />
          <Skeleton className="h-96" /><Skeleton className="h-96" />
        </div>
      ) : <div className="grid gap-6 xl:grid-cols-2">
        <ChartCard title="Velocity vs committed points per sprint">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={sprintsByDelivery}>
              <CartesianGrid stroke="#f1f5f9" strokeDasharray="3 3" />
              <XAxis dataKey="name" stroke="#94a3b8" tickLine={false} axisLine={false} />
              <YAxis allowDecimals={false} stroke="#94a3b8" tickLine={false} axisLine={false} />
              <Tooltip />
              <Legend />
              <Bar dataKey="committed_points" name="Committed" fill="#93c5fd" />
              <Bar dataKey="velocity" name="Velocity" fill="#2563eb" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Items by status">
          {items.length === 0 ? (
            <EmptyState title="No work items yet." description="Create work items to see the status breakdown." />
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={statusData.filter((status) => status.value > 0)} dataKey="value" nameKey="name" innerRadius="52%" outerRadius="78%" paddingAngle={3}>
                  {statusData.filter((status) => status.value > 0).map((status) => (
                    <Cell key={status.name} fill={status.color} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          )}
        </ChartCard>

        <ChartCard title="Items by priority">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={priorityData}>
              <CartesianGrid stroke="#f1f5f9" strokeDasharray="3 3" />
              <XAxis dataKey="name" stroke="#94a3b8" tickLine={false} axisLine={false} />
              <YAxis allowDecimals={false} stroke="#94a3b8" tickLine={false} axisLine={false} />
              <Tooltip />
              <Bar dataKey="count" name="Items" fill="#2563eb" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Items by type">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={typeData}>
              <CartesianGrid stroke="#f1f5f9" strokeDasharray="3 3" />
              <XAxis dataKey="name" stroke="#94a3b8" tickLine={false} axisLine={false} />
              <YAxis allowDecimals={false} stroke="#94a3b8" tickLine={false} axisLine={false} />
              <Tooltip />
              <Bar dataKey="count" name="Items" fill="#93c5fd" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Open story points per member (alphabetical)">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={openPointsByMember} layout="vertical" margin={{ left: 16 }}>
              <CartesianGrid stroke="#f1f5f9" strokeDasharray="3 3" />
              <XAxis type="number" allowDecimals={false} stroke="#94a3b8" tickLine={false} axisLine={false} />
              <YAxis type="category" dataKey="name" width={110} stroke="#94a3b8" tickLine={false} axisLine={false} />
              <Tooltip />
              <Bar dataKey="points" name="Open points" fill="#2563eb" radius={[0, 6, 6, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>}
    </section>
  );
}
