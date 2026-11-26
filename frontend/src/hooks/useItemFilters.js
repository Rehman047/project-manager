import { useCallback, useMemo, useState } from 'react';

const INITIAL_FILTERS = {
  query: '',
  assigneeId: '',
  priority: '',
  type: '',
  label: '',
  overdueOnly: false,
};

function getTodayIso() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function useItemFilters(items = []) {
  const [filters, setFilters] = useState(INITIAL_FILTERS);

  const setFilter = useCallback((key, value) => {
    setFilters((current) => ({ ...current, [key]: value }));
  }, []);

  const clearFilters = useCallback(() => {
    setFilters(INITIAL_FILTERS);
  }, []);

  const hasActiveFilters = Boolean(
    filters.query.trim() ||
      filters.assigneeId ||
      filters.priority ||
      filters.type ||
      filters.label ||
      filters.overdueOnly,
  );

  const availableLabels = useMemo(() => {
    const labelSet = new Set();
    for (const item of items) {
      if (Array.isArray(item.labels)) {
        for (const lbl of item.labels) {
          if (lbl) labelSet.add(lbl);
        }
      }
    }
    return Array.from(labelSet).sort((a, b) => a.localeCompare(b));
  }, [items]);

  const matchesItem = useCallback(
    (item) => {
      const q = filters.query.trim().toLowerCase();
      if (q) {
        const titleMatch = (item.title || '').toLowerCase().includes(q);
        const descMatch = (item.description || '').toLowerCase().includes(q);
        const labelMatch = (item.labels || []).some((lbl) => lbl.toLowerCase().includes(q));
        if (!titleMatch && !descMatch && !labelMatch) return false;
      }

      if (filters.assigneeId === 'unassigned') {
        if (item.assignee_id) return false;
      } else if (filters.assigneeId) {
        if (String(item.assignee_id || '') !== String(filters.assigneeId)) return false;
      }

      if (filters.priority && item.priority !== filters.priority) return false;
      if (filters.type && item.type !== filters.type) return false;
      if (filters.label && !(item.labels || []).includes(filters.label)) return false;

      if (filters.overdueOnly) {
        const todayStr = getTodayIso();
        if (!item.due_date || item.due_date >= todayStr || item.status === 'done') {
          return false;
        }
      }

      return true;
    },
    [filters],
  );

  const filterItems = useCallback(
    (list = []) => list.filter(matchesItem),
    [matchesItem],
  );

  return {
    filters,
    setFilter,
    clearFilters,
    hasActiveFilters,
    availableLabels,
    matchesItem,
    filterItems,
  };
}

export default useItemFilters;
