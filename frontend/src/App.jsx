import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout';
import LogComplaintPage from './pages/LogComplaintPage';
import DashboardPage from './pages/DashboardPage';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Layout />}>
        <Route index element={<Navigate to="/log-complaint" replace />} />
        <Route path="log-complaint" element={<LogComplaintPage />} />
        <Route path="dashboard" element={<DashboardPage />} />
        <Route path="*" element={<Navigate to="/log-complaint" replace />} />
      </Route>
    </Routes>
  );
}
