import { Route, Routes } from 'react-router-dom';

import ProtectedRoute from './components/auth/ProtectedRoute';
import AppLayout from './components/layout/AppLayout';
import BacklogPage from './pages/BacklogPage';
import DashboardPage from './pages/DashboardPage';
import BoardPage from './pages/BoardPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import RetroPage from './pages/RetroPage';
import SettingsPage from './pages/SettingsPage';
import SprintPage from './pages/SprintPage';
import AIPage from './pages/AIPage';
import AIHistoryPage from './pages/AIHistoryPage';
import NotificationsPage from './pages/NotificationsPage';
import ProfilePage from './pages/ProfilePage';
import MembersPage from './pages/MembersPage';
import MyTasksPage from './pages/MyTasksPage';
import ReportsPage from './pages/ReportsPage';
import CalendarPage from './pages/CalendarPage';

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/my-tasks" element={<MyTasksPage />} />
          <Route path="/backlog" element={<BacklogPage />} />
          <Route path="/board" element={<BoardPage />} />
          <Route path="/sprint" element={<SprintPage />} />
          <Route path="/reports" element={<ReportsPage />} />
          <Route path="/calendar" element={<CalendarPage />} />
          <Route path="/retro" element={<RetroPage />} />
          <Route path="/ai" element={<AIPage />} />
          <Route path="/ai/history" element={<AIHistoryPage />} />
          <Route path="/notifications" element={<NotificationsPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/members" element={<MembersPage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Route>
      </Route>
    </Routes>
  );
}
