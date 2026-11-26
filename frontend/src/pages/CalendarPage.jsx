import { useEffect, useMemo, useState } from 'react';
import { Navigate } from 'react-router-dom';
import toast from 'react-hot-toast';

import client from '../api/client';
import FilterBar from '../components/common/FilterBar';
import WorkItemDetailDrawer from '../components/workitem/WorkItemDetailDrawer';
import useItemFilters from '../hooks/useItemFilters';
import { useProjectStore } from '../store/projectStore';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MAX_VISIBLE_ITEMS = 2;
const PRIORITY_COLORS = {
  low: 'bg-slate-100 text-slate-700 hover:bg-slate-200',
  medium: 'bg-blue-100 text-blue-800 hover:bg-blue-200',
  high: 'bg-amber-100 text-amber-800 hover:bg-amber-200',
  urgent: 'bg-rose-100 text-rose-800 hover:bg-rose-200',
};

function dateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getCalendarDays(month) {
  const firstDay = new Date(month.getFullYear(), month.getMonth(), 1);
  const mondayOffset = (firstDay.getDay() + 6) % 7;
  const lastDay = new Date(month.getFullYear(), month.getMonth() + 1, 0);
  const dayCount = Math.ceil((mondayOffset + lastDay.getDate()) / 7) * 7;
  return Array.from(
    { length: dayCount },
    (_, index) => new Date(month.getFullYear(), month.getMonth(), index - mondayOffset + 1),
  );
}

export default function CalendarPage() {
  const activeProject = useProjectStore((state) => state.activeProject);
  const [items, setItems] = useState([]);
  const [sprints, setSprints] = useState([]);
  const [members, setMembers] = useState([]);
  const [selectedItem, setSelectedItem] = useState(null);
  const [month, setMonth] = useState(() => {
    const today = new Date();
    return new Date(today.getFullYear(), today.getMonth(), 1);
  });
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
        if (!cancelled) toast.error(error.response?.data?.detail || 'Unable to load project calendar');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeProject?.id]);

  const dueItems = useMemo(() => items.filter((item) => item.due_date), [items]);
  const {
    filters,
    setFilter,
    clearFilters,
    hasActiveFilters,
    availableLabels,
    filterItems,
  } = useItemFilters(dueItems);
  const visibleItems = useMemo(() => filterItems(dueItems), [dueItems, filterItems]);
  const itemsByDate = useMemo(() => {
    const grouped = new Map();
    for (const item of visibleItems) {
      const key = item.due_date.slice(0, 10);
      grouped.set(key, [...(grouped.get(key) || []), item]);
    }
    return grouped;
  }, [visibleItems]);
  const sprintMarkers = useMemo(() => {
    const grouped = new Map();
    for (const sprint of sprints) {
      for (const [field, label] of [['start_date', 'Start'], ['end_date', 'End']]) {
        if (!sprint[field]) continue;
        const key = sprint[field].slice(0, 10);
        grouped.set(key, [...(grouped.get(key) || []), { label, sprint: sprint.name }]);
      }
    }
    return grouped;
  }, [sprints]);
  const days = useMemo(() => getCalendarDays(month), [month]);

  if (!activeProject) return <Navigate replace to="/" />;

  const todayKey = dateKey(new Date());
  const monthLabel = month.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-1 text-sm font-semibold text-blue-600">Project schedule</p>
          <h1 className="text-3xl font-bold text-slate-950">Calendar</h1>
          <p className="mt-2 text-slate-500">Browse due dates and sprint boundaries.</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMonth((current) => new Date(current.getFullYear(), current.getMonth() - 1, 1))}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium hover:bg-slate-50"
            aria-label="Previous month"
          >
            ‹
          </button>
          <h2 className="min-w-40 text-center text-lg font-semibold text-slate-900">{monthLabel}</h2>
          <button
            type="button"
            onClick={() => setMonth((current) => new Date(current.getFullYear(), current.getMonth() + 1, 1))}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium hover:bg-slate-50"
            aria-label="Next month"
          >
            ›
          </button>
          <button
            type="button"
            onClick={() => {
              const today = new Date();
              setMonth(new Date(today.getFullYear(), today.getMonth(), 1));
            }}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Today
          </button>
        </div>
      </div>

      <FilterBar
        filters={filters}
        onChange={setFilter}
        onClear={clearFilters}
        hasActiveFilters={hasActiveFilters}
        members={members}
        labels={availableLabels}
        totalCount={dueItems.length}
        filteredCount={visibleItems.length}
      />

      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-slate-500">Loading calendar…</div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="grid min-w-[980px] grid-cols-7">
            {WEEKDAYS.map((day) => (
              <div key={day} className="border-b border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold uppercase text-slate-500">
                {day}
              </div>
            ))}
            {days.map((day) => {
              const key = dateKey(day);
              const dayItems = itemsByDate.get(key) || [];
              const markers = sprintMarkers.get(key) || [];
              const inMonth = day.getMonth() === month.getMonth();
              const isToday = key === todayKey;
              return (
                <div
                  key={key}
                  aria-label={key}
                  className={`min-h-36 border-b border-r border-slate-100 p-2 ${inMonth ? 'bg-white' : 'bg-slate-50/70'} ${isToday ? 'ring-2 ring-inset ring-blue-500' : ''}`}
                >
                  <div className={`mb-2 grid h-7 w-7 place-items-center rounded-full text-sm ${isToday ? 'bg-blue-600 font-bold text-white' : inMonth ? 'text-slate-800' : 'text-slate-400'}`}>
                    {day.getDate()}
                  </div>
                  <div className="mb-1 space-y-1">
                    {markers.map((marker, index) => (
                      <p key={`${marker.label}-${marker.sprint}-${index}`} className="truncate rounded bg-violet-50 px-1.5 py-0.5 text-[10px] font-medium text-violet-700">
                        Sprint {marker.label}: {marker.sprint}
                      </p>
                    ))}
                  </div>
                  <div className="space-y-1">
                    {dayItems.slice(0, MAX_VISIBLE_ITEMS).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        title={`${item.title} · ${item.priority}`}
                        onClick={() => setSelectedItem(item)}
                        className={`block w-full truncate rounded px-1.5 py-1 text-left text-[11px] font-medium ${PRIORITY_COLORS[item.priority] || PRIORITY_COLORS.medium}`}
                      >
                        {item.title}
                      </button>
                    ))}
                    {dayItems.length > MAX_VISIBLE_ITEMS && (
                      <p className="px-1 text-[11px] font-medium text-slate-500">
                        +{dayItems.length - MAX_VISIBLE_ITEMS} more
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <WorkItemDetailDrawer
        item={selectedItem}
        projectId={activeProject.id}
        onClose={() => setSelectedItem(null)}
        onUpdated={(updated) => {
          setSelectedItem(updated);
          setItems((current) => current.map((item) => item.id === updated.id ? updated : item));
        }}
      />
    </section>
  );
}
