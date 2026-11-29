import React, { Suspense, lazy } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { AppConfigProvider } from './context/AppConfigContext';
import { AuthProvider } from './context/AuthContext';
import Home from './pages/Home';

const Configurator = lazy(() => import('./pages/Configurator'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const UserDashboard = lazy(() => import('./pages/UserDashboard'));
const Login = lazy(() => import('./pages/Login'));

const RouteLoader = () => (
  <div className="min-h-dvh w-full flex items-center justify-center bg-[#F8F9FA] text-gray-700">
    <div className="flex flex-col items-center gap-3">
      <div className="w-8 h-8 rounded-full border-2 border-gray-200 border-t-orange-600 animate-spin" />
      <span className="text-xs font-bold uppercase tracking-wider text-gray-500">
        Loading Studio…
      </span>
    </div>
  </div>
);

export default function App() {
  return (
    <AppConfigProvider>
      <AuthProvider>
        <Suspense fallback={<RouteLoader />}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/configurator" element={<Configurator />} />
            <Route path="/login" element={<Login />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/user-dashboard" element={<UserDashboard />} />
            <Route path="/user" element={<Navigate to="/user-dashboard" replace />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </AuthProvider>
    </AppConfigProvider>
  );
}
