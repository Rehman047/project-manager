import { useDroppable } from '@dnd-kit/core';

import Badge from '../ui/Badge';
import Card from '../ui/Card';

export default function SprintPanel({ sprint }) {
  const { setNodeRef, isOver } = useDroppable({ id: sprint.id });
  return (
    <Card
      ref={setNodeRef}
      className={`border-t-2 border-t-blue-400 p-4 ${isOver ? 'ring-2 ring-blue-400' : ''}`}
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="truncate text-sm font-semibold text-slate-900">{sprint.name}</h3>
        <Badge variant={sprint.status === 'active' ? 'blue' : 'neutral'} className="capitalize">{sprint.status}</Badge>
      </div>
      <p className="mt-2 text-sm text-slate-500">{sprint.goal || 'Drop backlog items here'}</p>
    </Card>
  );
}
