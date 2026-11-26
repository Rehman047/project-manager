import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { DndContext, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import toast from 'react-hot-toast';

import client from '../api/client';
import FilterBar from '../components/common/FilterBar';
import CreateWorkItemModal from '../components/workitem/CreateWorkItemModal';
import WorkItemRow from '../components/workitem/WorkItemRow';
import SprintPanel from '../components/sprint/SprintPanel';
import Button from '../components/ui/Button';
import Card from '../components/ui/Card';
import EmptyState from '../components/ui/EmptyState';
import PageHeader from '../components/ui/PageHeader';
import useItemFilters from '../hooks/useItemFilters';
import { useProjectStore } from '../store/projectStore';

export default function BacklogPage() {
  const activeProject = useProjectStore((state) => state.activeProject);
  const [items, setItems] = useState([]);
  const [sprints, setSprints] = useState([]);
  const [members, setMembers] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [groupByEpic, setGroupByEpic] = useState(false);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  useEffect(() => {
    if (!activeProject) return;
    const fetchItems = async () => {
      try {
        const { data } = await client.get(`/api/projects/${activeProject.id}/items`);
        setItems(data);
      } catch (error) {
        toast.error(error.response?.data?.detail || 'Unable to load backlog');
      }
    };
    fetchItems();
    client.get(`/api/projects/${activeProject.id}/sprints`)
      .then(({ data }) => setSprints(data.filter((sprint) => ['planned', 'active'].includes(sprint.status))))
      .catch((error) => toast.error(error.response?.data?.detail || 'Unable to load sprints'));
    client.get(`/api/projects/${activeProject.id}/members`)
      .then(({ data }) => setMembers(data))
      .catch(() => setMembers([]));
  }, [activeProject]);

  const backlogItems = items.filter((item) => item.sprint_id === null);
  const {
    filters,
    setFilter,
    clearFilters,
    hasActiveFilters,
    availableLabels,
    filterItems,
  } = useItemFilters(backlogItems);

  if (!activeProject) return <Navigate replace to="/" />;

  const visibleBacklogItems = filterItems(backlogItems);
  const epics = items.filter((item) => item.type === 'epic');
  const epicIds = new Set(epics.map((epic) => epic.id));
  const epicGroups = epics.map((epic) => ({
    epic,
    children: visibleBacklogItems.filter((item) => item.parent_id === epic.id && item.type !== 'epic'),
  })).filter(({ epic, children }) => (
    children.length > 0 || visibleBacklogItems.some((item) => item.id === epic.id)
  ));
  const ungroupedItems = visibleBacklogItems.filter((item) => (
    item.type !== 'epic' && (!item.parent_id || !epicIds.has(item.parent_id))
  ));

  const handleDrop = async ({ active, over }) => {
    if (!over || !sprints.some((sprint) => sprint.id === over.id)) return;
    const item = items.find((workItem) => workItem.id === active.id);
    if (!item) return;
    const previousItems = items;
    setItems((current) => current.map((workItem) => workItem.id === item.id ? { ...workItem, sprint_id: over.id } : workItem));
    try {
      await client.put(`/api/projects/${activeProject.id}/items/${item.id}`, { sprint_id: over.id });
    } catch (error) {
      setItems(previousItems);
      toast.error(error.response?.data?.detail || 'Unable to assign work item');
    }
  };

  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Planning"
        title="Backlog"
        subtitle={`${backlogItems.length} unscheduled work items`}
        actions={(
          <div className="flex items-center gap-2">
          <button
            type="button"
            aria-pressed={groupByEpic}
            className={`rounded-xl border px-3 py-2.5 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 ${groupByEpic ? 'border-blue-200 bg-blue-50 text-blue-800' : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'}`}
            onClick={() => setGroupByEpic((current) => !current)}
          >
            Group by epic
          </button>
          <Button onClick={() => setShowModal(true)}>Create Task</Button>
          </div>
        )}
      />
      <FilterBar
        filters={filters}
        onChange={setFilter}
        onClear={clearFilters}
        hasActiveFilters={hasActiveFilters}
        members={members}
        labels={availableLabels}
        totalCount={backlogItems.length}
        filteredCount={visibleBacklogItems.length}
      />
      <DndContext sensors={sensors} onDragEnd={handleDrop}>
        <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(16rem,1fr)]">
          <div className="space-y-3">
            {visibleBacklogItems.length === 0 ? (
              <Card>
                <EmptyState
                  title={backlogItems.length === 0 ? 'No backlog items yet.' : 'No backlog items match the current filters.'}
                  description={backlogItems.length === 0 ? 'Create a work item to start planning.' : 'Try adjusting or clearing your filters.'}
                />
              </Card>
            ) : groupByEpic ? (
              <div className="space-y-4">
                {epicGroups.map(({ epic, children }) => (
                  <Card key={epic.id} className="overflow-hidden">
                    <div className="border-b border-slate-100 bg-slate-50/70">
                      <WorkItemRow item={epic} items={items} draggable={epic.sprint_id === null} />
                    </div>
                    <div className="divide-y divide-slate-100">
                      {children.map((item) => <WorkItemRow key={item.id} item={item} items={items} draggable />)}
                    </div>
                  </Card>
                ))}
                {ungroupedItems.length > 0 && (
                  <Card className="overflow-hidden">
                    <h2 className="border-b border-slate-100 bg-slate-50/70 px-4 py-3 text-sm font-semibold text-slate-800">No epic</h2>
                    <div className="divide-y divide-slate-100">
                      {ungroupedItems.map((item) => <WorkItemRow key={item.id} item={item} items={items} draggable />)}
                    </div>
                  </Card>
                )}
              </div>
            ) : (
              <Card className="divide-y divide-slate-100 overflow-hidden">
                {visibleBacklogItems.map((item) => <WorkItemRow key={item.id} item={item} items={items} draggable />)}
              </Card>
            )}
          </div>
          <div className="space-y-3">{sprints.map((sprint) => <SprintPanel key={sprint.id} sprint={sprint} />)}</div>
        </div>
      </DndContext>
      {showModal && <CreateWorkItemModal projectId={activeProject.id} onClose={() => setShowModal(false)} onCreated={(item) => setItems((current) => [...current, item])} />}
    </section>
  );
}
