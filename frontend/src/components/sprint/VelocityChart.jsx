import { useEffect, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import toast from 'react-hot-toast';

import client from '../../api/client';
import Card, { CardHeader } from '../ui/Card';

export default function VelocityChart({ projectId }) {
  const [data, setData] = useState([]);
  useEffect(() => {
    client.get(`/api/projects/${projectId}/velocity`)
      .then(({ data: result }) => setData(result))
      .catch((error) => toast.error(error.response?.data?.detail || 'Unable to load velocity'));
  }, [projectId]);
  return (
    <Card className="p-5">
      <CardHeader title="Velocity" description="Completed points by sprint." className="mb-4" />
      <ResponsiveContainer width="100%" height={260}>
        <BarChart data={data}>
          <CartesianGrid stroke="#f1f5f9" strokeDasharray="3 3" />
          <XAxis dataKey="name" stroke="#94a3b8" tickLine={false} axisLine={false} />
          <YAxis stroke="#94a3b8" tickLine={false} axisLine={false} />
          <Tooltip />
          <Bar dataKey="velocity" fill="#2563eb" radius={[6, 6, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </Card>
  );
}
