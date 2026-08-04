import React from 'react';

const STATUS_MAP = {
  'Pending Triage': 'badge-pending',
  'Under Review': 'badge-review',
  'Under Investigation': 'badge-investigation',
  'CAPA Initiated': 'badge-capa',
  'Closed': 'badge-closed',
  'Rejected': 'badge-rejected',
};

const SEVERITY_MAP = {
  'Critical': 'badge-critical',
  'Major': 'badge-major',
  'Minor': 'badge-minor',
};

const STATUS_DOTS = {
  'Pending Triage': '🟡',
  'Under Review': '🔵',
  'Under Investigation': '🟣',
  'CAPA Initiated': '🟠',
  'Closed': '🟢',
  'Rejected': '🔴',
};

export function StatusBadge({ status }) {
  if (!status) return null;
  const cls = STATUS_MAP[status] || 'badge-review';
  const dot = STATUS_DOTS[status] || '⚪';
  return (
    <span className={`badge ${cls}`}>
      <span style={{ fontSize: '0.6rem' }}>{dot}</span>
      {status}
    </span>
  );
}

export function SeverityBadge({ severity }) {
  if (!severity) return null;
  const cls = SEVERITY_MAP[severity] || 'badge-minor';
  return <span className={`badge ${cls}`}>{severity}</span>;
}

export function PriorityBadge({ priority }) {
  const map = {
    High: { cls: 'badge-critical', icon: '↑' },
    Medium: { cls: 'badge-major', icon: '→' },
    Low: { cls: 'badge-minor', icon: '↓' },
  };
  const config = map[priority] || { cls: 'badge-minor', icon: '—' };
  return (
    <span className={`badge ${config.cls}`}>
      {config.icon} {priority}
    </span>
  );
}
