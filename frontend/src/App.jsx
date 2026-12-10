import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';

import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import DashboardPage from './pages/DashboardPage';
import ForestsPage from './pages/ForestsPage';
import WildlifePage from './pages/WildlifePage';
import GisMapPage from './pages/GisMapPage';
import IncidentsPage from './pages/IncidentsPage';
import CitizenReportPage from './pages/CitizenReportPage';
import CitizenTrackingPage from './pages/CitizenTrackingPage';
import OfficersPage from './pages/OfficersPage';
import UsersPage from './pages/UsersPage';
import PatrolsPage from './pages/PatrolsPage';
import InspectionsPage from './pages/InspectionsPage';
import FirePage from './pages/FirePage';
import NotificationsPage from './pages/NotificationsPage';
import ReportsPage from './pages/ReportsPage';
import DocumentsPage from './pages/DocumentsPage';
import SettingsPage from './pages/SettingsPage';
import ProfilePage from './pages/ProfilePage';
import AiAssistantPage from './pages/AiAssistantPage';
import AiConfigPage from './pages/AiConfigPage';

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route
              path="/public-report"
              element={
                <div className="container py-4">
                  <CitizenReportPage />
                </div>
              }
            />
            <Route
              path="/public-track"
              element={
                <div className="container py-4">
                  <CitizenTrackingPage />
                </div>
              }
            />

            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <Layout />
                </ProtectedRoute>
              }
            >
              <Route index element={<DashboardPage />} />
              <Route path="ai-assistant" element={<AiAssistantPage />} />
              <Route path="forests" element={<ForestsPage />} />
              <Route path="wildlife" element={<WildlifePage />} />
              <Route path="gis" element={<GisMapPage />} />
              <Route
                path="incidents"
                element={
                  <ProtectedRoute roles={['admin', 'officer', 'ranger']}>
                    <IncidentsPage />
                  </ProtectedRoute>
                }
              />
              <Route path="citizen-report" element={<CitizenReportPage />} />
              <Route path="track-report" element={<CitizenTrackingPage />} />
              <Route
                path="officers"
                element={
                  <ProtectedRoute roles={['admin', 'officer', 'ranger']}>
                    <OfficersPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="users"
                element={
                  <ProtectedRoute roles={['admin', 'superadmin']}>
                    <UsersPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="ai-config"
                element={
                  <ProtectedRoute roles={['admin', 'superadmin']}>
                    <AiConfigPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="patrols"
                element={
                  <ProtectedRoute roles={['admin', 'officer', 'ranger']}>
                    <PatrolsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="inspections"
                element={
                  <ProtectedRoute roles={['admin', 'officer', 'ranger']}>
                    <InspectionsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="fire"
                element={
                  <ProtectedRoute roles={['admin', 'officer', 'ranger']}>
                    <FirePage />
                  </ProtectedRoute>
                }
              />
              <Route path="notifications" element={<NotificationsPage />} />
              <Route
                path="reports"
                element={
                  <ProtectedRoute roles={['admin', 'officer', 'ranger']}>
                    <ReportsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="documents"
                element={
                  <ProtectedRoute roles={['admin', 'officer', 'ranger']}>
                    <DocumentsPage />
                  </ProtectedRoute>
                }
              />
              <Route path="settings" element={<SettingsPage />} />
              <Route path="profile" element={<ProfilePage />} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}
