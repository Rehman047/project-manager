import { useCallback, useEffect, useState } from 'react';

import client from '../api/client';
import { useAuthStore } from '../store/authStore';
import { useProjectStore } from '../store/projectStore';

const ROLE_LEVELS = {
  viewer: 1,
  member: 2,
  pm: 3,
  admin: 4,
};

export function useProjectRole() {
  const activeProject = useProjectStore((state) => state.activeProject);
  const user = useAuthStore((state) => state.user);
  const [role, setRole] = useState(null);
  const [isOwner, setIsOwner] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;

    if (!activeProject?.id || !user?.id) {
      setRole(null);
      setIsOwner(false);
      setLoading(false);
      return () => {
        cancelled = true;
      };
    }

    setLoading(true);
    Promise.all([
      client.get(`/api/projects/${activeProject.id}/members`),
      client.get(`/api/projects/${activeProject.id}`),
    ])
      .then(([membersRes, projectRes]) => {
        if (cancelled) return;
        const membership = membersRes.data.find((m) => String(m.user_id) === String(user.id));
        setRole(membership?.role || null);
        setIsOwner(String(projectRes.data.owner_id) === String(user.id));
      })
      .catch(() => {
        if (cancelled) return;
        setRole(null);
        setIsOwner(false);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeProject?.id, user?.id]);

  const can = useCallback(
    (minRole) => {
      const currentLevel = ROLE_LEVELS[role] || 0;
      const requiredLevel = ROLE_LEVELS[minRole] || 0;
      return currentLevel >= requiredLevel && requiredLevel > 0;
    },
    [role],
  );

  return { role, isOwner, can, loading };
}

export default useProjectRole;
