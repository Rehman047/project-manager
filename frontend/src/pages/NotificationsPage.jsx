import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import NotificationItem from "../components/notifications/NotificationItem";
import api from "../api/client";
import Button from "../components/ui/Button";
import Card from "../components/ui/Card";
import EmptyState from "../components/ui/EmptyState";
import PageHeader from "../components/ui/PageHeader";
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
    <main className="space-y-6">
      <PageHeader
        eyebrow="Workspace"
        title="Notifications"
        subtitle="Stay up to date with activity across your projects."
        actions={<Button
          type="button"
          disabled={!hasUnread}
          onClick={markAllAsRead}
          variant="secondary"
          size="sm"
        >
          Mark all as read
        </Button>}
      />
      {items.length === 0
        ? <Card><EmptyState title="No notifications yet" description="New activity will appear here." /></Card>
        : <div className="space-y-3">{items.map((item) => (
          <NotificationItem
            key={item.id}
            notification={item}
            onRead={markAsRead}
            project={projects.find((project) => project.id === item.project_id)}
            onOpenProject={setActiveProject}
          />
        ))}</div>}
    </main>
  );
}
