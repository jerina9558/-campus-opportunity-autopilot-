import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';

import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import StudentDashboardPage from './pages/StudentDashboardPage';
import StudentProfilePage from './pages/StudentProfilePage';
import UploadOpportunityPage from './pages/UploadOpportunityPage';
import OpportunityDetailsPage from './pages/OpportunityDetailsPage';
import EligibilityResultsPage from './pages/EligibilityResultsPage';
import ApplicationTrackerPage from './pages/ApplicationTrackerPage';
import PreparationPlannerPage from './pages/PreparationPlannerPage';
import DeadlineRemindersPage from './pages/DeadlineRemindersPage';
import AgentActivityLogsPage from './pages/AgentActivityLogsPage';
import AdminDashboardPage from './pages/AdminDashboardPage';
import AdminOpportunitiesPage from './pages/AdminOpportunitiesPage';

function HomeRedirect() {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={user.role === 'ADMIN' ? '/admin' : '/dashboard'} replace />;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<HomeRedirect />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />

          <Route
            path="/dashboard"
            element={
              <ProtectedRoute allowedRoles={['STUDENT']}>
                <StudentDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/profile"
            element={
              <ProtectedRoute allowedRoles={['STUDENT']}>
                <StudentProfilePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/upload"
            element={
              <ProtectedRoute allowedRoles={['STUDENT']}>
                <UploadOpportunityPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/opportunities/:id"
            element={
              <ProtectedRoute allowedRoles={['STUDENT', 'ADMIN']}>
                <OpportunityDetailsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/eligibility"
            element={
              <ProtectedRoute allowedRoles={['STUDENT']}>
                <EligibilityResultsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/tracker"
            element={
              <ProtectedRoute allowedRoles={['STUDENT']}>
                <ApplicationTrackerPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/preparation"
            element={
              <ProtectedRoute allowedRoles={['STUDENT']}>
                <PreparationPlannerPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/reminders"
            element={
              <ProtectedRoute allowedRoles={['STUDENT']}>
                <DeadlineRemindersPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/agent-logs"
            element={
              <ProtectedRoute allowedRoles={['STUDENT', 'ADMIN']}>
                <AgentActivityLogsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']}>
                <AdminDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/opportunities"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']}>
                <AdminOpportunitiesPage />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
