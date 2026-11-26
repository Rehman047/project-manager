import { useDraggable } from '@dnd-kit/core';

const typeIcons = { epic: '◆', story: '●', task: '■', bug: '⚠' };

export default function WorkItemRow({ item, items = [], draggable = false }) {
  const draggableState = useDraggable({ id: item.id, disabled: !draggable });
  const children = item.type === 'epic' ? items.filter((workItem) => workItem.parent_id === item.id) : [];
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

  return (
    <div className="flex flex-wrap items-center justify-between rounded-lg border bg-white px-4 py-3 shadow-sm" {...dragProps}>
      <div className="flex min-w-0 items-center gap-3">
        <span className="w-5 text-center text-gray-500">{typeIcons[item.type] || '•'}</span>
        <span className="truncate font-medium text-gray-900">{item.title}</span>
      </div>
      <div className="flex items-center gap-4 text-sm">
        <span className="capitalize text-gray-500">{item.priority}</span>
        <span className="rounded-full bg-blue-50 px-3 py-1 font-semibold text-blue-700">{item.story_points ?? 1} pts</span>
        <span className="rounded-full bg-gray-100 px-3 py-1 capitalize text-gray-600">{item.status.replace('_', ' ')}</span>
      </div>
      {item.type === 'epic' && (
        <div className="mt-3 w-full">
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
                className="mb-1.5 h-2 overflow-hidden rounded-full bg-slate-100"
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
