import { useEffect, useMemo, useState } from 'react';
import { DndContext, PointerSensor, closestCorners, useSensor, useSensors } from '@dnd-kit/core';
import toast from 'react-hot-toast';

import client from '../api/client';
import FilterBar from '../components/common/FilterBar';
import KanbanColumn from '../components/board/KanbanColumn';
import WorkItemDetailDrawer from '../components/workitem/WorkItemDetailDrawer';
import PageHeader from '../components/ui/PageHeader';
import useItemFilters from '../hooks/useItemFilters';
import { useProjectStore } from '../store/projectStore';

const columns = [
  { id: 'todo', title: 'To do' },
  { id: 'in_progress', title: 'In progress' },
  { id: 'review', title: 'Review' },
  { id: 'done', title: 'Done' },
];

export default function BoardPage() {
  const activeProject = useProjectStore((state) => state.activeProject);
  const [board, setBoard] = useState({ todo: [], in_progress: [], review: [], done: [] });
  const [members, setMembers] = useState([]);
  const [selectedItem, setSelectedItem] = useState(null);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  useEffect(() => {
    if (!activeProject) return;
    client.get(`/api/projects/${activeProject.id}/board`)
      .then(({ data }) => setBoard(data))
      .catch((error) => toast.error(error.response?.data?.detail || 'Unable to load board'));
    client.get(`/api/projects/${activeProject.id}/members`)
      .then(({ data }) => setMembers(data))
      .catch(() => setMembers([]));
  }, [activeProject]);

  const allItems = useMemo(
    () => [...board.todo, ...board.in_progress, ...board.review, ...board.done],
    [board],
  );
  const {
    filters,
    setFilter,
    clearFilters,
    hasActiveFilters,
    availableLabels,
    filterItems,
  } = useItemFilters(allItems);

  const visibleColumns = useMemo(() => {
    const next = {};
    for (const column of columns) {
      next[column.id] = filterItems(board[column.id]);
    }
    return next;
  }, [board, filterItems]);

  const filteredCount = useMemo(
    () => columns.reduce((sum, column) => sum + visibleColumns[column.id].length, 0),
    [visibleColumns],
  );

  const handleDragEnd = async ({ active, over }) => {
    if (!over || !activeProject) return;
    const itemId = active.id;
    const currentStatus = Object.keys(board).find((status) => board[status].some((item) => item.id === itemId));
    const targetStatus = Object.keys(board).includes(over.id)
      ? over.id
      : Object.keys(board).find((status) => board[status].some((item) => item.id === over.id));
    if (!currentStatus || !targetStatus) return;
    const sourceItem = board[currentStatus].find((item) => item.id === itemId);
    const previousBoard = board;
    const targetItems = board[targetStatus].filter((item) => item.id !== itemId);
    const sourceItems = board[currentStatus].filter((item) => item.id !== itemId);
    const targetIndex = Object.keys(board).includes(over.id)
      ? targetItems.length
      : targetItems.findIndex((item) => item.id === over.id);
    const insertAt = targetIndex < 0 ? targetItems.length : targetIndex;
    const movedItem = { ...sourceItem, status: targetStatus, board_order: insertAt };
    const nextTarget = [...targetItems.slice(0, insertAt), movedItem, ...targetItems.slice(insertAt)]
      .map((item, index) => ({ ...item, board_order: index }));
    const nextBoard = { ...board, [currentStatus]: sourceItems.map((item, index) => ({ ...item, board_order: index }),), [targetStatus]: nextTarget };
    setBoard(nextBoard);
    try {
      await client.patch(`/api/projects/${activeProject.id}/items/${itemId}/status`, { status: targetStatus, board_order: insertAt });
    } catch (error) {
      setBoard(previousBoard);
      toast.error(error.response?.data?.detail || 'Unable to move work item');
    }
  };

  if (!activeProject) return null;

  return (
    <section className="space-y-6">
      <PageHeader eyebrow="Planning" title="Board" subtitle="Move work through your team's workflow." />
      <FilterBar
        filters={filters}
        onChange={setFilter}
        onClear={clearFilters}
        hasActiveFilters={hasActiveFilters}
        members={members}
        labels={availableLabels}
        totalCount={allItems.length}
        filteredCount={filteredCount}
      />
      <DndContext collisionDetection={closestCorners} sensors={sensors} onDragEnd={handleDragEnd}>
        <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-4">
          {columns.map((column) => (
            <KanbanColumn
              key={column.id}
              {...column}
              items={visibleColumns[column.id]}
              onCardClick={setSelectedItem}
            />
          ))}
        </div>
      </DndContext>
      <WorkItemDetailDrawer
        item={selectedItem}
        projectId={activeProject.id}
        onClose={() => setSelectedItem(null)}
        onUpdated={(updated) => {
          setSelectedItem(updated);
          setBoard((current) => {
            const next = {};
            for (const status of Object.keys(current)) {
              next[status] = current[status].map((item) => item.id === updated.id ? updated : item);
            }
            return next;
          });
        }}
      />
    </section>
  );
}
