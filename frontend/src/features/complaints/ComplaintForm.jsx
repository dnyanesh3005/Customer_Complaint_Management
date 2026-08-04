import React, { useState, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  RotateCcw, AlertTriangle, CheckCircle, Shield,
  CheckSquare, GitBranch, Copy, FileText, Activity, Sparkles, Loader,
  Database,
} from 'lucide-react';
import {
  setFormField, resetForm, createComplaint,
} from './complaintsSlice';
import { resetAssistant } from '../aiAssistant/aiAssistantSlice';
import { agentApi } from '../../services/api';

const COMPLAINT_SOURCES = ['Pharmacy', 'Email', 'Phone', 'Customer Portal', 'Field Visit', 'Regulatory Body', 'Written Letter', 'Fax'];
const SEVERITY_LEVELS = ['Critical', 'Major', 'Minor'];
const PRIORITY_LEVELS = ['High', 'Medium', 'Low'];
const STATUSES = ['Pending Triage', 'Under Review', 'Under Investigation', 'CAPA Initiated', 'Closed'];

function Field({ label, children, span }) {
  return (
    <div className="form-group" style={span ? { gridColumn: 'span 2' } : {}}>
      <label className="form-label">{label}</label>
      {children}
    </div>
  );
}

export default function ComplaintForm() {
  const dispatch = useDispatch();
  const { form, formSaving, formSaveError, lastSavedComplaint } = useSelector((s) => s.complaints);

  // Bonus features state
  const [activeBonusTab, setActiveBonusTab] = useState(null);
  const [completenessData, setCompletenessData] = useState(null);
  const [rcaData, setRcaData] = useState(null);
  const [rcaLoading, setRcaLoading] = useState(false);
  const [duplicateData, setDuplicateData] = useState(null);
  const [duplicateLoading, setDuplicateLoading] = useState(false);
  const [capaData, setCapaData] = useState(null);
  const [capaLoading, setCapaLoading] = useState(false);
  const [summaryData, setSummaryData] = useState(null);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [riskData, setRiskData] = useState(null);
  const [riskLoading, setRiskLoading] = useState(false);

  const handleChange = (field) => (e) => {
    const value = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    dispatch(setFormField({ field, value }));
  };

  const handleReset = () => {
    dispatch(resetForm());
    dispatch(resetAssistant());
    setActiveBonusTab(null);
    setCompletenessData(null);
    setRcaData(null);
    setDuplicateData(null);
    setCapaData(null);
    setSummaryData(null);
    setRiskData(null);
  };

  const handleSave = () => {
    const payload = {
      ...form,
      quantity_affected: form.quantity_affected ? parseFloat(form.quantity_affected) : null,
      ai_extraction_confidence: form.ai_extraction_confidence
        ? parseFloat(form.ai_extraction_confidence) : null,
      manufacturing_date: form.manufacturing_date || null,
      expiry_date: form.expiry_date || null,
      complaint_date: form.complaint_date || null,
    };
    dispatch(createComplaint(payload));
  };

  const isPopulated = (val) => val && val !== '';

  const checkCompleteness = async () => {
    try {
      const res = await agentApi.completenessCheck(form);
      setCompletenessData(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    checkCompleteness();
  }, [form]);

  const handleRootCause = async () => {
    setRcaLoading(true);
    try {
      const res = await agentApi.rootCause(form);
      setRcaData(res.data.root_cause_analysis);
      dispatch(setFormField({ field: 'root_cause_analysis', value: res.data.root_cause_analysis }));
    } catch {
      setRcaData('Failed to generate Root Cause Analysis. Check connection.');
    } finally { setRcaLoading(false); }
  };

  const handleDuplicateCheck = async () => {
    setDuplicateLoading(true);
    try {
      const res = await agentApi.checkDuplicates(form.product_name, form.batch_lot_number);
      setDuplicateData(res.data);
    } catch {
      setDuplicateData({ duplicates_found: false, matches: [] });
    } finally { setDuplicateLoading(false); }
  };

  const handleCapa = async () => {
    setCapaLoading(true);
    try {
      const res = await agentApi.capaRecommendation(form);
      setCapaData(res.data.capa_recommendation);
      dispatch(setFormField({ field: 'capa_recommendation', value: res.data.capa_recommendation }));
    } catch {
      setCapaData('Failed to generate CAPA recommendations.');
    } finally { setCapaLoading(false); }
  };

  const handleSummary = async () => {
    setSummaryLoading(true);
    try {
      const res = await agentApi.summary(form);
      setSummaryData(res.data.ai_summary);
      dispatch(setFormField({ field: 'ai_summary', value: res.data.ai_summary }));
    } catch {
      setSummaryData('Failed to generate AI summary.');
    } finally { setSummaryLoading(false); }
  };

  const handleRisk = async () => {
    setRiskLoading(true);
    try {
      const res = await agentApi.riskClassification(form);
      setRiskData(res.data);
      if (res.data.suggested_next_action) {
        dispatch(setFormField({ field: 'suggested_next_action', value: res.data.suggested_next_action }));
      }
    } catch {
      setRiskData(null);
    } finally { setRiskLoading(false); }
  };

  const isReady = completenessData?.ready_to_commit || false;
  const canSave = !formSaving && (form.customer_name || form.product_name);

  return (
    <div style={{
      background: '#FFFFFF',
      border: '1px solid #E2E8F0',
      borderRadius: 12,
      padding: '28px 28px 0 28px',
      boxShadow: '0 1px 4px rgba(0,0,0,0.04)',
    }}>
      {/* ── Header ── */}
      <div style={{
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'space-between',
        marginBottom: 28,
      }}>
        <div>
          <h1 style={{ fontSize: '1.45rem', fontWeight: 800, color: '#0F172A', marginBottom: 4, letterSpacing: '-0.02em' }}>
            Log Customer Complaint
          </h1>
          <p style={{ fontSize: '0.82rem', color: '#64748B' }}>
            API &amp; FDF{' '}
            <span style={{ color: '#2563EB', fontWeight: 600 }}>Quality Assurance Module</span>
          </p>
        </div>
        {isReady ? (
          <span className="badge-ready">● Ready to Commit</span>
        ) : (
          <span style={{
            background: '#FFFBEB',
            border: '1px solid #FDE68A',
            color: '#92400E',
            padding: '5px 14px',
            borderRadius: 999,
            fontSize: '0.75rem',
            fontWeight: 700,
            display: 'flex',
            alignItems: 'center',
            gap: 6,
          }}>
            <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#F59E0B', display: 'inline-block' }} />
            {form.status || 'Pending Triage'}
          </span>
        )}
      </div>

      {/* Success Banner */}
      {lastSavedComplaint && (
        <div className="alert alert-success" style={{ marginBottom: 20 }}>
          <CheckCircle size={15} style={{ flexShrink: 0 }} />
          <span>Complaint <strong>{lastSavedComplaint.complaint_number}</strong> saved successfully!</span>
        </div>
      )}

      {/* FAR Warning */}
      {form.far_required && (
        <div className="far-banner" style={{ marginBottom: 20 }}>
          <AlertTriangle size={16} />
          <strong>FDA Field Alert Report (FAR) Required</strong> — This complaint may require regulatory reporting per 21 CFR 314.81. Escalate to Regulatory Affairs immediately.
        </div>
      )}

      {/* Error */}
      {formSaveError && (
        <div className="alert alert-error" style={{ marginBottom: 16 }}>
          <AlertTriangle size={14} />
          {formSaveError}
        </div>
      )}

      {/* ── Section 1: Origin & Customer Details ── */}
      <div style={{ marginBottom: 28 }}>
        <div style={{
          fontSize: '0.68rem', fontWeight: 700, textTransform: 'uppercase',
          letterSpacing: '0.1em', color: '#94A3B8', marginBottom: 16,
        }}>
          1. ORIGIN &amp; CUSTOMER DETAILS
        </div>
        <div className="form-grid">
          <Field label="Complaint Source">
            <select
              className={`form-select${isPopulated(form.complaint_source) ? ' ai-populated' : ''}`}
              value={form.complaint_source}
              onChange={handleChange('complaint_source')}
            >
              <option value="">Awaiting AI extraction...</option>
              {COMPLAINT_SOURCES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </Field>

          <Field label="Customer Name">
            <input
              className={`form-input${isPopulated(form.customer_name) ? ' ai-populated' : ''}`}
              placeholder="Awaiting AI extraction..."
              value={form.customer_name}
              onChange={handleChange('customer_name')}
            />
          </Field>

          <Field label="Customer Company / Organization">
            <input
              className={`form-input${isPopulated(form.customer_company) ? ' ai-populated' : ''}`}
              placeholder="Awaiting AI extraction..."
              value={form.customer_company}
              onChange={handleChange('customer_company')}
            />
          </Field>

          <Field label="Customer Country">
            <input
              className={`form-input${isPopulated(form.customer_country) ? ' ai-populated' : ''}`}
              placeholder="Awaiting AI extraction..."
              value={form.customer_country}
              onChange={handleChange('customer_country')}
            />
          </Field>
        </div>
      </div>

      {/* ── Section 2: Product & Batch Identification ── */}
      <div style={{ marginBottom: 28 }}>
        <div style={{
          fontSize: '0.68rem', fontWeight: 700, textTransform: 'uppercase',
          letterSpacing: '0.1em', color: '#94A3B8', marginBottom: 16,
        }}>
          2. PRODUCT &amp; BATCH IDENTIFICATION
        </div>
        <div className="form-grid">
          <Field label="Product Name">
            <input
              className={`form-input${isPopulated(form.product_name) ? ' ai-populated' : ''}`}
              placeholder="Awaiting AI extraction..."
              value={form.product_name}
              onChange={handleChange('product_name')}
            />
          </Field>

          <Field label="Product Strength/Grade">
            <input
              className={`form-input${isPopulated(form.product_strength) ? ' ai-populated' : ''}`}
              placeholder="Awaiting AI extraction..."
              value={form.product_strength}
              onChange={handleChange('product_strength')}
            />
          </Field>

          <Field label="Batch/Lot Number">
            <input
              className={`form-input${isPopulated(form.batch_lot_number) ? ' ai-populated' : ''}`}
              placeholder="Awaiting AI extraction..."
              value={form.batch_lot_number}
              onChange={handleChange('batch_lot_number')}
            />
          </Field>

          <Field label="Quantity Affected">
            <input
              className={`form-input${isPopulated(form.quantity_affected) ? ' ai-populated' : ''}`}
              placeholder="Awaiting AI extraction..."
              value={form.quantity_affected}
              onChange={handleChange('quantity_affected')}
            />
          </Field>

          <Field label="Manufacturing Date">
            <div style={{ position: 'relative' }}>
              <input
                type="text"
                className={`form-input${isPopulated(form.manufacturing_date) ? ' ai-populated' : ''}`}
                placeholder="Awaiting AI extraction..."
                value={form.manufacturing_date}
                onChange={handleChange('manufacturing_date')}
                style={{ paddingRight: 36 }}
              />
              <span style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', color: '#94A3B8', pointerEvents: 'none', fontSize: '1rem' }}>📅</span>
            </div>
          </Field>

          <Field label="Expiry Date">
            <div style={{ position: 'relative' }}>
              <input
                type="text"
                className={`form-input${isPopulated(form.expiry_date) ? ' ai-populated' : ''}`}
                placeholder="Awaiting AI extraction..."
                value={form.expiry_date}
                onChange={handleChange('expiry_date')}
                style={{ paddingRight: 36 }}
              />
              <span style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', color: '#94A3B8', pointerEvents: 'none', fontSize: '1rem' }}>📅</span>
            </div>
          </Field>
        </div>
      </div>

      {/* ── Section 3: Complaint Details ── */}
      <div style={{ marginBottom: 28 }}>
        <div style={{
          fontSize: '0.68rem', fontWeight: 700, textTransform: 'uppercase',
          letterSpacing: '0.1em', color: '#94A3B8', marginBottom: 16,
        }}>
          3. COMPLAINT DETAILS
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <Field label="Complaint Type">
            <input
              className={`form-input${isPopulated(form.complaint_type) ? ' ai-populated' : ''}`}
              placeholder="Awaiting AI extraction..."
              value={form.complaint_type}
              onChange={handleChange('complaint_type')}
            />
          </Field>

          <Field label="Detailed Complaint Description" span>
            <textarea
              className={`form-textarea${isPopulated(form.detailed_description) ? ' ai-populated' : ''}`}
              placeholder="Awaiting AI extraction..."
              value={form.detailed_description}
              onChange={handleChange('detailed_description')}
              rows={4}
            />
          </Field>
        </div>
      </div>

      {/* ── Section 4: Initial Assessment & Priority ── */}
      <div style={{ marginBottom: 20 }}>
        <div style={{
          fontSize: '0.68rem', fontWeight: 700, textTransform: 'uppercase',
          letterSpacing: '0.1em', color: '#94A3B8', marginBottom: 16,
        }}>
          4. INITIAL ASSESSMENT &amp; PRIORITY
        </div>
        <div className="form-grid">
          <Field label="Initial Severity">
            <select
              className={`form-select${isPopulated(form.initial_severity) ? ' ai-populated' : ''}`}
              value={form.initial_severity}
              onChange={handleChange('initial_severity')}
            >
              <option value="">Awaiting AI extraction...</option>
              {SEVERITY_LEVELS.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </Field>

          <Field label="Priority">
            <select
              className={`form-select${isPopulated(form.priority) ? ' ai-populated' : ''}`}
              value={form.priority}
              onChange={handleChange('priority')}
            >
              <option value="">Awaiting AI extraction...</option>
              {PRIORITY_LEVELS.map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
          </Field>
        </div>

        {/* AI Copilot Risk Assessment Card */}
        <div style={{
          marginTop: 16,
          background: '#F5F3FF',
          border: '1.5px solid #C4B5FD',
          borderRadius: 10,
          padding: '16px 18px',
        }}>
          <div style={{
            display: 'flex', alignItems: 'center', gap: 8,
            fontWeight: 700, fontSize: '0.95rem', color: '#4C1D95',
            marginBottom: 16,
          }}>
            <Shield size={18} color="#7C3AED" />
            AI Copilot Risk Assessment
          </div>

          <div className="form-grid" style={{ marginBottom: 16 }}>
            <div>
              <div style={{ fontSize: '0.65rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.1em', color: '#7C3AED', marginBottom: 8 }}>
                SEVERITY (SUGGESTED)
              </div>
              <input
                className={`form-input${isPopulated(form.initial_severity) ? ' ai-populated' : ''}`}
                placeholder="Awaiting AI extraction..."
                value={form.initial_severity}
                onChange={handleChange('initial_severity')}
              />
            </div>
            <div>
              <div style={{ fontSize: '0.65rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.1em', color: '#7C3AED', marginBottom: 8 }}>
                SUGGESTED NEXT ACTION
              </div>
              <input
                className={`form-input${isPopulated(form.suggested_next_action) ? ' ai-populated' : ''}`}
                placeholder="Awaiting AI extraction..."
                value={form.suggested_next_action}
                onChange={handleChange('suggested_next_action')}
              />
            </div>
          </div>

          <div>
            <div style={{ fontSize: '0.65rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.1em', color: '#7C3AED', marginBottom: 8 }}>
              INITIAL RISK ASSESSMENT
            </div>
            <textarea
              className={`form-textarea${isPopulated(form.initial_risk_assessment) ? ' ai-populated' : ''}`}
              placeholder="AI will synthesize risk reasoning here..."
              value={form.initial_risk_assessment}
              onChange={handleChange('initial_risk_assessment')}
              rows={3}
            />
          </div>
        </div>
      </div>

      {/* ── Bonus AI Features Toolbar ── */}
      <div style={{ paddingTop: 16, paddingBottom: 8 }}>
        <div style={{
          fontSize: '0.65rem', fontWeight: 700, textTransform: 'uppercase',
          letterSpacing: '0.1em', color: '#94A3B8', marginBottom: 10,
          display: 'flex', alignItems: 'center', gap: 6,
        }}>
          <Sparkles size={12} color="#7C3AED" />
          BONUS AI FEATURES &amp; INTEL
        </div>

        <div className="bonus-features-bar">
          <button
            className={`bonus-tab-btn${activeBonusTab === 'completeness' ? ' active' : ''}`}
            onClick={() => { setActiveBonusTab(activeBonusTab === 'completeness' ? null : 'completeness'); checkCompleteness(); }}
          >
            <CheckSquare size={13} /> Completeness ({completenessData?.completeness_score || 0}%)
          </button>
          <button
            className={`bonus-tab-btn${activeBonusTab === 'rca' ? ' active' : ''}`}
            onClick={() => { setActiveBonusTab(activeBonusTab === 'rca' ? null : 'rca'); if (!rcaData) handleRootCause(); }}
          >
            <GitBranch size={13} /> Root Cause
          </button>
          <button
            className={`bonus-tab-btn${activeBonusTab === 'duplicate' ? ' active' : ''}`}
            onClick={() => { setActiveBonusTab(activeBonusTab === 'duplicate' ? null : 'duplicate'); handleDuplicateCheck(); }}
          >
            <Copy size={13} /> Duplicate Check
          </button>
          <button
            className={`bonus-tab-btn${activeBonusTab === 'capa' ? ' active' : ''}`}
            onClick={() => { setActiveBonusTab(activeBonusTab === 'capa' ? null : 'capa'); if (!capaData) handleCapa(); }}
          >
            <Shield size={13} /> CAPA
          </button>
          <button
            className={`bonus-tab-btn${activeBonusTab === 'summary' ? ' active' : ''}`}
            onClick={() => { setActiveBonusTab(activeBonusTab === 'summary' ? null : 'summary'); if (!summaryData) handleSummary(); }}
          >
            <FileText size={13} /> Summary
          </button>
          <button
            className={`bonus-tab-btn${activeBonusTab === 'risk' ? ' active' : ''}`}
            onClick={() => { setActiveBonusTab(activeBonusTab === 'risk' ? null : 'risk'); handleRisk(); }}
          >
            <Activity size={13} /> Risk Class
          </button>
        </div>

        {/* Bonus Panels */}
        {activeBonusTab === 'completeness' && (
          <div className="bonus-panel">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong>📋 Complaint Completeness</strong>
              <span className={`badge ${completenessData?.ready_to_commit ? 'badge-closed' : 'badge-pending'}`}>
                {completenessData?.completeness_score}% ({completenessData?.filled_count}/{completenessData?.total_fields} Fields)
              </span>
            </div>
            <div className="progress-track" style={{ height: 8 }}>
              <div className="progress-fill" style={{ width: `${completenessData?.completeness_score || 0}%` }} />
            </div>
            {completenessData?.missing_fields?.length > 0 ? (
              <div className="alert alert-warning" style={{ fontSize: '0.8rem' }}>
                <AlertTriangle size={14} style={{ flexShrink: 0 }} />
                <div><strong>Missing:</strong> {completenessData.missing_fields.join(', ')}</div>
              </div>
            ) : (
              <div className="alert alert-success" style={{ fontSize: '0.8rem' }}>
                <CheckCircle size={14} style={{ flexShrink: 0 }} />
                <span>All mandatory fields complete! Ready for QA Triage.</span>
              </div>
            )}
          </div>
        )}
        {activeBonusTab === 'rca' && (
          <div className="bonus-panel">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong>🌿 Root Cause Analysis (5-Whys)</strong>
              <button className="btn btn-ghost btn-sm" onClick={handleRootCause} disabled={rcaLoading}>
                {rcaLoading ? <Loader size={12} /> : 'Re-analyze'}
              </button>
            </div>
            {rcaLoading ? (
              <div style={{ textAlign: 'center', color: '#64748B', padding: 12 }}>Generating hypothesis...</div>
            ) : (
              <div className="alert alert-info" style={{ whiteSpace: 'pre-wrap', fontSize: '0.82rem', lineHeight: 1.6 }}>
                {rcaData || form.root_cause_analysis || 'No Root Cause Analysis generated yet.'}
              </div>
            )}
          </div>
        )}
        {activeBonusTab === 'duplicate' && (
          <div className="bonus-panel">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong>🔍 Duplicate Detection</strong>
              <button className="btn btn-ghost btn-sm" onClick={handleDuplicateCheck} disabled={duplicateLoading}>
                {duplicateLoading ? <Loader size={12} /> : 'Scan DB'}
              </button>
            </div>
            {duplicateLoading ? (
              <div style={{ textAlign: 'center', color: '#64748B', padding: 12 }}>Scanning historical complaints...</div>
            ) : duplicateData?.duplicates_found ? (
              <div className="alert alert-warning" style={{ fontSize: '0.8rem' }}>
                ⚠️ Found {duplicateData.match_count} potential duplicate(s). Check manually.
              </div>
            ) : (
              <div className="alert alert-success" style={{ fontSize: '0.8rem' }}>
                <CheckCircle size={14} /> <span>No duplicates found.</span>
              </div>
            )}
          </div>
        )}
        {activeBonusTab === 'capa' && (
          <div className="bonus-panel">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong>🛡️ CAPA Recommendations (ICH Q10)</strong>
              <button className="btn btn-ghost btn-sm" onClick={handleCapa} disabled={capaLoading}>
                {capaLoading ? <Loader size={12} /> : 'Regenerate'}
              </button>
            </div>
            {capaLoading ? (
              <div style={{ textAlign: 'center', color: '#64748B', padding: 12 }}>Formulating CAPA...</div>
            ) : (
              <div className="alert alert-warning" style={{ whiteSpace: 'pre-wrap', fontSize: '0.82rem', lineHeight: 1.6 }}>
                {capaData || form.capa_recommendation || 'Click Regenerate to generate CAPA.'}
              </div>
            )}
          </div>
        )}
        {activeBonusTab === 'summary' && (
          <div className="bonus-panel">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong>📄 Executive QMS Summary</strong>
              <button className="btn btn-ghost btn-sm" onClick={handleSummary} disabled={summaryLoading}>
                {summaryLoading ? <Loader size={12} /> : 'Generate'}
              </button>
            </div>
            {summaryLoading ? (
              <div style={{ textAlign: 'center', color: '#64748B', padding: 12 }}>Synthesizing summary...</div>
            ) : (
              <div className="alert alert-info" style={{ fontSize: '0.82rem', lineHeight: 1.6 }}>
                {summaryData || form.ai_summary || 'Click Generate to create executive summary.'}
              </div>
            )}
          </div>
        )}
        {activeBonusTab === 'risk' && (
          <div className="bonus-panel">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong>⚡ ICH Q9 Risk Classification</strong>
              <button className="btn btn-ghost btn-sm" onClick={handleRisk} disabled={riskLoading}>
                {riskLoading ? <Loader size={12} /> : 'Calculate'}
              </button>
            </div>
            {riskLoading ? (
              <div style={{ textAlign: 'center', color: '#64748B', padding: 12 }}>Evaluating RPN...</div>
            ) : riskData ? (
              <div style={{ fontSize: '0.82rem', display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                  <span className={`badge ${riskData.severity_level === 'Critical' ? 'badge-critical' : 'badge-major'}`}>
                    Risk Tier: {riskData.risk_tier}
                  </span>
                  <span>RPN: <strong>{riskData.risk_priority_number}/27</strong></span>
                </div>
                <div className="alert alert-info">Action: <strong>{riskData.suggested_next_action}</strong></div>
              </div>
            ) : (
              <div style={{ color: '#94A3B8', fontSize: '0.8rem' }}>Click Calculate to run ICH Q9 Risk Matrix.</div>
            )}
          </div>
        )}
      </div>

      {/* ── Form Actions ── */}
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: '16px 0',
        borderTop: '1px solid #F1F5F9',
        marginTop: 8,
        position: 'sticky',
        bottom: 0,
        background: '#FFFFFF',
        zIndex: 10,
      }}>
        <button className="btn btn-secondary" onClick={handleReset}>
          <RotateCcw size={14} />
          Reset Form
        </button>
        <button
          className="btn btn-primary btn-lg"
          onClick={handleSave}
          disabled={!canSave}
          style={{ opacity: canSave ? 1 : 0.5, gap: 8 }}
        >
          {formSaving
            ? <><span className="spinner" />&nbsp;Saving...</>
            : <><Database size={15} /> Complete QMS Log</>}
        </button>
      </div>
    </div>
  );
}
