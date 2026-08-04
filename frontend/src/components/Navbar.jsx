import React from 'react';
import { NavLink } from 'react-router-dom';
import { LayoutDashboard, FilePlus, FlaskConical } from 'lucide-react';

export default function Navbar() {
  return (
    <nav className="navbar">
      <div className="navbar-inner">
        <NavLink to="/" className="navbar-brand">
          <div className="navbar-logo">
            <FlaskConical size={18} color="white" />
          </div>
          <div>
            <div className="navbar-title">PharmaQMS</div>
            <div className="navbar-subtitle">Customer Complaint Management</div>
          </div>
        </NavLink>

        <div className="navbar-nav">
          <NavLink
            to="/dashboard"
            className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
          >
            <LayoutDashboard size={15} />
            Dashboard
          </NavLink>
          <NavLink
            to="/log-complaint"
            className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
          >
            <FilePlus size={15} />
            Log Complaint
          </NavLink>
        </div>
      </div>
    </nav>
  );
}
