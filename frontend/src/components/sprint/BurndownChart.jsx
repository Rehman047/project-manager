import { useEffect, useState } from 'react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import toast from 'react-hot-toast';

import client from '../../api/client';
import Card, { CardHeader } from '../ui/Card';

export default function BurndownChart({ projectId, sprintId }) {
  const [data, setData] = useState([]);
  useEffect(() => {
    client.get(`/api/projects/${projectId}/sprints/${sprintId}/burndown`)
      .then(({ data: result }) => setData(result))
      .catch((error) => toast.error(error.response?.data?.detail || 'Unable to load burndown'));
  }, [projectId, sprintId]);
  return (
    <Card className="p-5">
      <CardHeader title="Burndown" description="Remaining points across the sprint." className="mb-4" />
      <ResponsiveContainer width="100%" height={260}>
        <LineChart data={data}>
          <CartesianGrid stroke="#f1f5f9" strokeDasharray="3 3" />
          <XAxis dataKey="date" stroke="#94a3b8" tickLine={false} axisLine={false} />
          <YAxis stroke="#94a3b8" tickLine={false} axisLine={false} />
          <Tooltip />
          <Line type="monotone" dataKey="remaining_points" stroke="#2563eb" strokeWidth={2.5} dot={false} />
        </LineChart>
      </ResponsiveContainer>
    </Card>
  );
}
