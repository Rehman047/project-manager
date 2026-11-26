import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import NotificationItem from "../components/notifications/NotificationItem";
import api from "../api/client";
import { useNotificationStore } from "../store/notificationStore";
import { useProjectStore } from "../store/projectStore";

export default function NotificationsPage() {
  const [items, setItems] = useState([]);
  const [projects, setProjects] = useState([]);
  const setUnreadCount = useNotificationStore((state) => state.setUnreadCount);
  const decrementUnreadCount = useNotificationStore((state) => state.decrementUnreadCount);
  const setActiveProject = useProjectStore((state) => state.setActiveProject);

  useEffect(() => {
    api.get("/api/notifications")
      .then(({ data }) => setItems(data))
      .catch((error) => toast.error(error.response?.data?.detail || "Unable to load notifications"));
    api.get("/api/projects")
      .then(({ data }) => setProjects(data))
      .catch((error) => toast.error(error.response?.data?.detail || "Unable to load notification projects"));
  }, []);

  const markAsRead = async (notificationId) => {
    const notification = items.find((item) => item.id === notificationId);
    if (!notification || notification.read) return;
    try {
      const { data } = await api.patch(`/api/notifications/${notificationId}/read`);
      setItems((current) => current.map((item) => item.id === notificationId ? data : item));
      decrementUnreadCount();
    } catch (error) {
      toast.error(error.response?.data?.detail || "Unable to mark notification as read");
    }
  };

  const markAllAsRead = async () => {
    try {
      await api.patch("/api/notifications/read-all");
      setItems((current) => current.map((item) => ({ ...item, read: true })));
      setUnreadCount(0);
    } catch (error) {
      toast.error(error.response?.data?.detail || "Unable to mark all notifications as read");
    }
  };

  const hasUnread = items.some((item) => !item.read);

  return (
    <main className="space-y-4 p-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Notifications</h1>
        <button
          type="button"
          disabled={!hasUnread}
          onClick={markAllAsRead}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Mark all as read
        </button>
      </div>
      {items.length === 0
        ? <div className="rounded-xl border border-dashed bg-white p-10 text-center text-slate-500">No notifications yet.</div>
        : items.map((item) => (
          <NotificationItem
            key={item.id}
            notification={item}
            onRead={markAsRead}
            project={projects.find((project) => project.id === item.project_id)}
            onOpenProject={setActiveProject}
          />
        ))}
    </main>
  );
}
