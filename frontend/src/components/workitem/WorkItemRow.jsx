import { BookOpen, Bug, Check, Layers3 } from 'lucide-react';
import { useDraggable } from '@dnd-kit/core';

import Avatar from '../ui/Avatar';
import Badge from '../ui/Badge';

const typeIcons = { epic: Layers3, story: BookOpen, task: Check, bug: Bug };
const priorityVariants = { low: 'neutral', medium: 'blue', high: 'amber', urgent: 'rose' };
const statusVariants = { todo: 'neutral', in_progress: 'blue', review: 'amber', done: 'green' };

function getLocalDateString() {
  const today = new Date();
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');
  return `${today.getFullYear()}-${month}-${day}`;
}

function formatDueDate(value) {
  const [year, month, day] = value.split('-').map(Number);
  const monthName = new Intl.DateTimeFormat('en-GB', { month: 'short' }).format(new Date(year, month - 1, day));
  return `${day} ${monthName}`;
}

export default function WorkItemRow({ item, items = [], draggable = false }) {
  const draggableState = useDraggable({ id: item.id, disabled: !draggable });
  const children = item.type === 'epic' ? items.filter((workItem) => workItem.parent_id === item.id) : [];
  const parentEpic = item.parent_id
    ? items.find((workItem) => workItem.id === item.parent_id && workItem.type === 'epic')
    : null;
  const overdue = Boolean(item.due_date && item.status !== 'done' && item.due_date < getLocalDateString());
  const totalPoints = children.reduce((total, child) => total + (child.story_points || 0), 0);
  const completedPoints = children.reduce(
    (total, child) => total + (child.status === 'done' ? child.story_points || 0 : 0),
    0,
  );
  const progress = totalPoints ? Math.min(100, Math.round((completedPoints / totalPoints) * 100)) : 0;
  const dragProps = draggable ? {
    ref: draggableState.setNodeRef,
    style: { transform: draggableState.transform ? `translate3d(${draggableState.transform.x}px, ${draggableState.transform.y}px, 0)` : undefined },
    ...draggableState.listeners,
    ...draggableState.attributes,
  } : {};
  const TypeIcon = typeIcons[item.type] || Check;

  return (
    <div className="group flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 transition duration-150 hover:bg-blue-50/50" {...dragProps}>
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-700">
          <TypeIcon size={17} strokeWidth={1.75} aria-hidden="true" />
        </span>
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span className="truncate font-medium text-slate-900">{item.title}</span>
          {parentEpic && <Badge variant="blue" className="max-w-40 truncate">{parentEpic.title}</Badge>}
          {item.due_date && (
            <Badge variant={overdue ? 'rose' : 'neutral'}>
              Due {formatDueDate(item.due_date)}
            </Badge>
          )}
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Badge variant={priorityVariants[item.priority] || 'neutral'} className="capitalize">{item.priority}</Badge>
        <Badge variant={statusVariants[item.status] || 'neutral'} className="capitalize">{item.status.replace('_', ' ')}</Badge>
        <Badge variant="neutral">{item.story_points ?? 1} pts</Badge>
        {item.assignee_id && <Avatar name={item.assignee_name || 'Member'} />}
      </div>
      {item.type === 'epic' && (
        <div className="w-full pl-12">
          {children.length === 0 ? (
            <p className="text-xs text-slate-500">No child items</p>
          ) : (
            <>
              <div
                role="progressbar"
                aria-label={`${item.title} progress`}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={progress}
                className="mb-1.5 h-1.5 overflow-hidden rounded-full bg-blue-100"
              >
                <div className="h-full rounded-full bg-blue-600" style={{ width: `${progress}%` }} />
              </div>
              <p className="text-xs text-slate-500">
                {completedPoints} of {totalPoints} points done ({children.length} items)
              </p>
            </>
          )}
        </div>
      )}
    </div>
  );
}
