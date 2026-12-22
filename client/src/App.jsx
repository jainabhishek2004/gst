import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import { Layout } from './components/Layout';
import { LoadingScreen } from './components/UI';
import { LoginPage } from './pages/LoginPage';
import { SignupPage } from './pages/SignupPage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { ResetPasswordPage } from './pages/ResetPasswordPage';
import { InviteAcceptPage } from './pages/InviteAcceptPage';
import { RegisterCompanyPage } from './pages/RegisterCompanyPage';
import { DashboardPage } from './pages/DashboardPage';
import { TasksPage } from './pages/TasksPage';
import { TaskDetailPage } from './pages/TaskDetailPage';
import { EmployeesPage } from './pages/EmployeesPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { CompanyPage } from './pages/CompanyPage';
import { SettingsPage } from './pages/SettingsPage';

function GuestRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <LoadingScreen />;
  if (user) {
    return <Navigate to={user.registrationPending || !user.companyId ? '/register-company' : '/'} replace />;
  }
  return children;
}

function PendingRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <LoadingScreen />;
  if (!user) return <Navigate to="/login" replace />;
  if (user.companyId && !user.registrationPending) return <Navigate to="/" replace />;
  return children;
}

function WorkspaceRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <LoadingScreen />;
  if (!user) return <Navigate to="/login" replace />;
  if (user.registrationPending || !user.companyId) return <Navigate to="/register-company" replace />;
  return children;
}

export function App() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <AuthProvider>
          <ToastProvider>
            <Routes>
              <Route path="/login" element={<GuestRoute><LoginPage /></GuestRoute>} />
              <Route path="/signup" element={<GuestRoute><SignupPage /></GuestRoute>} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              <Route path="/reset-password" element={<ResetPasswordPage />} />
              <Route path="/invite/:token" element={<InviteAcceptPage />} />

              <Route path="/register-company" element={<PendingRoute><RegisterCompanyPage /></PendingRoute>} />

              <Route element={<WorkspaceRoute><Layout /></WorkspaceRoute>}>
                <Route path="/" element={<DashboardPage />} />
                <Route path="/tasks" element={<TasksPage />} />
                <Route path="/tasks/:id" element={<TaskDetailPage />} />
                <Route path="/employees" element={<EmployeesPage />} />
                <Route path="/notifications" element={<NotificationsPage />} />
                <Route path="/company" element={<CompanyPage />} />
                <Route path="/settings" element={<SettingsPage />} />
              </Route>

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </ToastProvider>
        </AuthProvider>
      </BrowserRouter>
    </ThemeProvider>
  );
}

export default App;
