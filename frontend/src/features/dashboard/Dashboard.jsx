import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  Search, Filter, Eye, Trash2, AlertTriangle, AlertCircle,
  FileCheck, Clock, CheckCircle, ShieldAlert, RefreshCw
} from 'lucide-react';
import {
  fetchComplaints, fetchStats, updateComplaintStatus, deleteComplaint, setFilters, setPage
} from '../complaints/complaintsSlice';
import { StatusBadge, SeverityBadge, PriorityBadge } from '../../components/StatusBadge';
import { complaintsApi } from '../../services/api';

const STATUSES = ['All', 'Pending Triage', 'Under Review', 'Under Investigation', 'CAPA Initiated', 'Closed'];
const SEVERITIES = ['All', 'Critical', 'Major', 'Minor'];

export default function Dashboard() {
  const dispatch = useDispatch();
  const {
    complaints, total, page, pageSize, stats, listLoading, listError
  } = useSelector((state) => state.complaints);

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('All');
  const [selectedSeverity, setSelectedSeverity] = useState('All');
  const [selectedComplaint, setSelectedComplaint] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const loadData = () => {
    const params = { page, page_size: pageSize };
    if (selectedStatus !== 'All') params.status = selectedStatus;
    if (selectedSeverity !== 'All') params.severity = selectedSeverity;
    if (searchTerm.trim()) params.search = searchTerm.trim();

    dispatch(fetchComplaints(params));
    dispatch(fetchStats());
  };

  useEffect(() => {
    loadData();
  }, [dispatch, page, selectedStatus, selectedSeverity]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    loadData();
  };

  const handleRowClick = async (id) => {
    try {
      const res = await complaintsApi.get(id);
      setSelectedComplaint(res.data);
      setIsModalOpen(true);
    } catch (err) {
      alert('Failed to load complaint details');
    }
  };

  const handleStatusChangeInModal = async (newStatus) => {
    if (!selectedComplaint) return;
    setUpdatingStatus(true);
    try {
      await dispatch(updateComplaintStatus({ id: selectedComplaint.id, status: newStatus })).unwrap();
      setSelectedComplaint((prev) => prev ? { ...prev, status: newStatus } : null);
      dispatch(fetchStats());
    } catch (err) {
      alert('Failed to update status');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleDelete = async (e, id) => {
    e.stopPropagation();
    if (window.confirm('Are you sure you want to delete this complaint record?')) {
      await dispatch(deleteComplaint(id));
      dispatch(fetchStats());
    }
  };

  return (
    <div className="dashboard-container">
      {/* ── Stats Summary Cards ── */}
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-label">Total Complaints</div>
          <div className="stat-value" style={{ color: 'var(--text-primary)' }}>{stats.total}</div>
          <div className="text-xs text-muted">Total logged in system</div>
        </div>

        <div className="stat-card">
          <div className="stat-label">Pending Triage</div>
          <div className="stat-value" style={{ color: 'var(--status-pending)' }}>{stats.pending_triage}</div>
          <div className="text-xs text-muted">Awaiting initial QA assessment</div>
        </div>

        <div className="stat-card">
          <div className="stat-label">Under Review</div>
          <div className="stat-value" style={{ color: 'var(--status-review)' }}>{stats.under_review}</div>
          <div className="text-xs text-muted">Investigation in progress</div>
        </div>

        <div className="stat-card">
          <div className="stat-label">Critical Severity</div>
          <div className="stat-value" style={{ color: 'var(--severity-critical)' }}>{stats.critical}</div>
          <div className="text-xs text-muted">High risk to patient safety</div>
        </div>

        <div className="stat-card">
          <div className="stat-label">FAR Required</div>
          <div className="stat-value" style={{ color: '#F87171' }}>{stats.far_required}</div>
          <div className="text-xs text-muted">FDA Field Alert Report triggered</div>
        </div>

        <div className="stat-card">
          <div className="stat-label">Closed</div>
          <div className="stat-value" style={{ color: 'var(--status-closed)' }}>{stats.closed}</div>
          <div className="text-xs text-muted">Resolved &amp; archived</div>
        </div>
      </div>

      {/* ── Filter & Search Bar ── */}
      <div className="card" style={{ marginBottom: 20, padding: '16px' }}>
        <form onSubmit={handleSearchSubmit} className="filter-bar">
          <div className="search-input-wrapper">
            <Search className="search-icon" size={16} />
            <input
              type="text"
              className="search-input"
              placeholder="Search by customer, product, batch, or CC-number..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 500 }}>Status:</span>
            <select
              className="filter-select"
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
            >
              {STATUSES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>

          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 500 }}>Severity:</span>
            <select
              className="filter-select"
              value={selectedSeverity}
              onChange={(e) => setSelectedSeverity(e.target.value)}
            >
              {SEVERITIES.map((sev) => (
                <option key={sev} value={sev}>{sev}</option>
              ))}
            </select>
          </div>

          <button type="submit" className="btn btn-secondary btn-sm">
            <Filter size={14} /> Filter
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={loadData} title="Refresh">
            <RefreshCw size={14} />
          </button>
        </form>
      </div>

      {/* ── Complaints Data Table ── */}
      <div className="table-wrapper">
        {listLoading ? (
          <div style={{ padding: '60px', textAlign: 'center', color: 'var(--text-muted)' }}>
            <span className="spinner" style={{ width: 28, height: 28, marginBottom: 12 }} /><br />
            Loading complaints data...
          </div>
        ) : listError ? (
          <div className="alert alert-error" style={{ margin: 20 }}>
            <AlertCircle size={16} />
            {listError}
          </div>
        ) : complaints.length === 0 ? (
          <div style={{ padding: '60px', textAlign: 'center', color: 'var(--text-muted)' }}>
            <div style={{ fontSize: '2rem', marginBottom: 8 }}>📋</div>
            <strong>No complaints found</strong>
            <p style={{ fontSize: '0.8rem', marginTop: 4 }}>Try clearing your filters or log a new complaint.</p>
          </div>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>Complaint ID</th>
                <th>Customer</th>
                <th>Product &amp; Strength</th>
                <th>Batch / Lot</th>
                <th>Type</th>
                <th>Severity</th>
                <th>Status</th>
                <th>Date</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {complaints.map((item) => (
                <tr key={item.id} onClick={() => handleRowClick(item.id)}>
                  <td style={{ fontWeight: 600, color: 'var(--brand-primary)' }}>
                    {item.complaint_number}
                    {item.far_required && (
                      <span title="FAR Required" style={{ marginLeft: 6, color: 'var(--severity-critical)', fontSize: '0.75rem' }}>
                        ⚠️
                      </span>
                    )}
                  </td>
                  <td>
                    <div style={{ fontWeight: 500 }}>{item.customer_name || 'N/A'}</div>
                    <div className="text-xs text-muted">{item.customer_company || ''}</div>
                  </td>
                  <td>
                    <div>{item.product_name || 'Unidentified Product'}</div>
                    <div className="text-xs text-muted">{item.product_strength || ''}</div>
                  </td>
                  <td style={{ fontFamily: 'monospace', fontSize: '0.8rem' }}>
                    {item.batch_lot_number || '—'}
                  </td>
                  <td>{item.complaint_type || 'General'}</td>
                  <td><SeverityBadge severity={item.initial_severity} /></td>
                  <td><StatusBadge status={item.status} /></td>
                  <td className="text-xs text-muted">
                    {item.created_at ? new Date(item.created_at).toLocaleDateString() : '—'}
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    <div style={{ display: 'inline-flex', gap: 6 }} onClick={(e) => e.stopPropagation()}>
                      <button
                        className="btn btn-ghost btn-sm"
                        onClick={() => handleRowClick(item.id)}
                        title="View detail"
                      >
                        <Eye size={14} />
                      </button>
                      <button
                        className="btn btn-ghost btn-sm"
                        style={{ color: 'var(--severity-critical)' }}
                        onClick={(e) => handleDelete(e, item.id)}
                        title="Delete complaint"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* ── Detail Modal ── */}
      {isModalOpen && selectedComplaint && (
        <div className="modal-overlay" onClick={() => setIsModalOpen(false)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <h2 style={{ fontSize: '1.25rem' }}>{selectedComplaint.complaint_number}</h2>
                  <StatusBadge status={selectedComplaint.status} />
                  <SeverityBadge severity={selectedComplaint.initial_severity} />
                </div>
                <div className="text-xs text-muted" style={{ marginTop: 4 }}>
                  Logged on {new Date(selectedComplaint.created_at).toLocaleString()}
                </div>
              </div>
              <button className="btn btn-ghost btn-sm" onClick={() => setIsModalOpen(false)}>✕</button>
            </div>

            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
              {/* FAR Alert */}
              {selectedComplaint.far_required && (
                <div className="far-banner">
                  <AlertTriangle size={18} />
                  <div>
                    <strong>FDA Field Alert Report (FAR) Required</strong><br />
                    This complaint triggers mandatory regulatory reporting requirements per 21 CFR 314.81.
                  </div>
                </div>
              )}

              {/* Status Update Control */}
              <div className="alert alert-info" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontWeight: 600 }}>Update Complaint Lifecycle Status:</span>
                <select
                  className="form-select"
                  style={{ width: 'auto', background: 'var(--surface-card)' }}
                  value={selectedComplaint.status}
                  disabled={updatingStatus}
                  onChange={(e) => handleStatusChangeInModal(e.target.value)}
                >
                  {STATUSES.filter(s => s !== 'All').map((st) => (
                    <option key={st} value={st}>{st}</option>
                  ))}
                </select>
              </div>

              {/* Customer & Origin */}
              <div>
                <div className="form-section-title">Customer &amp; Origin Details</div>
                <div className="form-grid">
                  <div><strong>Customer Name:</strong> {selectedComplaint.customer_name || 'N/A'}</div>
                  <div><strong>Company:</strong> {selectedComplaint.customer_company || 'N/A'}</div>
                  <div><strong>Email:</strong> {selectedComplaint.customer_email || 'N/A'}</div>
                  <div><strong>Country:</strong> {selectedComplaint.customer_country || 'N/A'}</div>
                  <div><strong>Source Channel:</strong> {selectedComplaint.complaint_source || 'N/A'}</div>
                </div>
              </div>

              {/* Product & Batch */}
              <div>
                <div className="form-section-title">Product &amp; Batch Information</div>
                <div className="form-grid">
                  <div><strong>Product Name:</strong> {selectedComplaint.product_name || 'N/A'}</div>
                  <div><strong>Strength/Grade:</strong> {selectedComplaint.product_strength || 'N/A'}</div>
                  <div><strong>Batch/Lot Number:</strong> {selectedComplaint.batch_lot_number || 'N/A'}</div>
                  <div><strong>Quantity Affected:</strong> {selectedComplaint.quantity_affected ? `${selectedComplaint.quantity_affected} ${selectedComplaint.quantity_unit || ''}` : 'N/A'}</div>
                  <div><strong>Manufacturing Date:</strong> {selectedComplaint.manufacturing_date || 'N/A'}</div>
                  <div><strong>Expiry Date:</strong> {selectedComplaint.expiry_date || 'N/A'}</div>
                </div>
              </div>

              {/* Complaint Details */}
              <div>
                <div className="form-section-title">Complaint Description</div>
                <div style={{ background: 'var(--surface-elevated)', padding: '12px 16px', borderRadius: 'var(--radius-md)', fontSize: '0.85rem', lineHeight: 1.6 }}>
                  {selectedComplaint.detailed_description || 'No detailed description available.'}
                </div>
              </div>

              {/* AI Assessment & CAPA */}
              <div>
                <div className="form-section-title">AI Triage &amp; CAPA Assessment</div>
                {selectedComplaint.capa_recommendation && (
                  <div className="alert alert-warning" style={{ marginBottom: 10 }}>
                    <div>
                      <strong>Recommended CAPA Actions:</strong><br />
                      {selectedComplaint.capa_recommendation}
                    </div>
                  </div>
                )}
                {selectedComplaint.regulatory_notes && (
                  <div className="alert alert-info">
                    <div>
                      <strong>Regulatory Obligations:</strong><br />
                      {selectedComplaint.regulatory_notes}
                    </div>
                  </div>
                )}
              </div>

              {/* Document Text */}
              {selectedComplaint.raw_document_text && (
                <div>
                  <div className="form-section-title">Raw Document Text</div>
                  <pre style={{
                    background: 'var(--surface-elevated)',
                    padding: '12px',
                    borderRadius: 'var(--radius-md)',
                    fontSize: '0.75rem',
                    maxHeight: '150px',
                    overflowY: 'auto',
                    whiteSpace: 'pre-wrap',
                    color: 'var(--text-secondary)'
                  }}>
                    {selectedComplaint.raw_document_text}
                  </pre>
                </div>
              )}
            </div>

            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setIsModalOpen(false)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
