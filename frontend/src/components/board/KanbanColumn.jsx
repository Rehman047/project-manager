import { useDroppable } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';

import Badge from '../ui/Badge';
import KanbanCard from './KanbanCard';

const statusStyles = {
  todo: { border: 'border-t-slate-400', badge: 'neutral' },
  in_progress: { border: 'border-t-blue-500', badge: 'blue' },
  review: { border: 'border-t-amber-500', badge: 'amber' },
  done: { border: 'border-t-green-500', badge: 'green' },
};

export default function KanbanColumn({ id, title, items, onCardClick }) {
  const { setNodeRef, isOver } = useDroppable({ id });
  const styles = statusStyles[id] || statusStyles.todo;

  return (
    <section ref={setNodeRef} className={`min-h-[28rem] rounded-2xl border-t-2 ${styles.border} bg-slate-100/70 p-3 transition ${isOver ? 'ring-2 ring-blue-400' : ''}`}>
      <div className="mb-3 flex items-center justify-between px-1 pt-1">
        <h2 className="text-sm font-semibold text-slate-800">{title}</h2>
        <Badge variant={styles.badge}>{items.length}</Badge>
      </div>
      <SortableContext items={items.map((item) => item.id)} strategy={verticalListSortingStrategy}>
        <div className="space-y-3">
          {items.map((item) => <KanbanCard key={item.id} item={item} onClick={() => onCardClick(item)} />)}
        </div>
      </SortableContext>
    </section>
  );
}
