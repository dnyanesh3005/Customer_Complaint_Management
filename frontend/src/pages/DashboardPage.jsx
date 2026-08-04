import React from 'react';
import Dashboard from '../features/dashboard/Dashboard';

export default function DashboardPage() {
  return (
    <div>
      <div className="page-header">
        <div className="page-header-left">
          <h1>Quality Complaints Dashboard</h1>
          <p className="page-subtitle">Overview of logged complaints, regulatory triage, and CAPA status</p>
        </div>
      </div>
      <Dashboard />
    </div>
  );
}
