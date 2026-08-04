import React, { useRef, useState, useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Send, Upload, FileText, AlertTriangle, CheckCircle, Info } from 'lucide-react';
import {
  setExtracting, setUploadProgress, setExtractionError, setExtractionDone,
  setPasteText, togglePasteArea, addChatMessage, setChatInput,
  setChatLoading, resetExtraction,
} from './aiAssistantSlice';
import { setFormFromExtraction, setFormField } from '../complaints/complaintsSlice';
import { agentApi } from '../../services/api';

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';

export default function AIAssistant() {
  const dispatch = useDispatch();
  const {
    uploadProgress, uploadStep, isExtracting, extractionError, extractionDone,
    pasteText, showPasteArea, chatMessages, chatInput, chatLoading,
  } = useSelector((s) => s.aiAssistant);
  const form = useSelector((s) => s.complaints.form);

  const fileInputRef = useRef(null);
  const chatEndRef = useRef(null);
  const [dragOver, setDragOver] = useState(false);

  const buildContext = () => {
    const f = form;
    return `
Customer: ${f.customer_name || 'N/A'} (${f.customer_company || 'N/A'})
Product: ${f.product_name || 'N/A'} ${f.product_strength || ''}
Batch: ${f.batch_lot_number || 'N/A'}
Type: ${f.complaint_type || 'N/A'}
Severity: ${f.initial_severity || 'N/A'} | Priority: ${f.priority || 'N/A'}
FAR Required: ${f.far_required ? 'YES' : 'No'}
Description: ${f.detailed_description || 'N/A'}
`.trim();
  };

  const streamExtract = useCallback(async (url, body, isFile = false) => {
    dispatch(setExtracting(true));
    dispatch(setUploadProgress({ progress: 5, step: 'Connecting to AI agent...' }));

    try {
      let response;
      if (isFile) {
        response = await fetch(url, { method: 'POST', body });
      } else {
        response = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });
      }

      if (!response.ok) {
        const err = await response.json().catch(() => ({ detail: 'Server error' }));
        dispatch(setExtractionError(err.detail || 'Extraction failed'));
        return;
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          const raw = line.slice(6).trim();
          if (!raw) continue;
          try {
            const event = JSON.parse(raw);
            if (event.type === 'progress') {
              dispatch(setUploadProgress({ progress: event.progress, step: event.step }));
            } else if (event.type === 'result') {
              dispatch(setFormFromExtraction(event.data));
              dispatch(setExtractionDone());
              dispatch(addChatMessage({
                role: 'assistant',
                content: `✅ Extraction complete! I've populated the form with the details.${event.data.far_required ? ' ⚠️ **FDA Field Alert Report (FAR) may be required** for this complaint.' : ''} Confidence: ${Math.round((event.data.ai_extraction_confidence || 0.85) * 100)}%. Feel free to ask me any questions about this complaint.`,
              }));
              if (event.data.detailed_description) {
                dispatch(setFormField({ field: 'raw_document_text', value: pasteText || 'Uploaded file' }));
              }
            } else if (event.type === 'error') {
              dispatch(setExtractionError(event.message));
            }
          } catch (_) {}
        }
      }
    } catch (err) {
      dispatch(setExtractionError(err.message || 'Network error. Is the backend running?'));
    }
  }, [dispatch, pasteText]);

  const handleFileUpload = useCallback(async (file) => {
    if (!file) return;
    const allowed = ['pdf', 'txt', 'eml', 'docx'];
    const ext = file.name.split('.').pop().toLowerCase();
    if (!allowed.includes(ext)) {
      dispatch(setExtractionError(`Unsupported file type: .${ext}. Use PDF, TXT, EML, or DOCX.`));
      return;
    }
    dispatch(setFormField({ field: 'document_filename', value: file.name }));
    const formData = new FormData();
    formData.append('file', file);
    await streamExtract(`${API_BASE}/api/v1/agent/extract-file`, formData, true);
  }, [dispatch, streamExtract]);

  const handleDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFileUpload(file);
  };

  const handlePasteSubmit = async () => {
    if (!pasteText.trim()) return;
    await streamExtract(`${API_BASE}/api/v1/agent/extract-text`, {
      text: pasteText,
      filename: 'pasted_text',
    });
  };

  const handleChat = async () => {
    const text = chatInput.trim();
    if (!text || chatLoading) return;
    dispatch(setChatInput(''));
    dispatch(addChatMessage({ role: 'user', content: text }));
    dispatch(setChatLoading(true));
    try {
      const allMsgs = [...chatMessages, { role: 'user', content: text }];
      const res = await agentApi.chat(allMsgs, buildContext());
      dispatch(addChatMessage({ role: 'assistant', content: res.data.response }));
    } catch {
      dispatch(addChatMessage({
        role: 'assistant',
        content: '⚠️ Sorry, I could not process your request. Please check the backend connection.',
      }));
    } finally {
      dispatch(setChatLoading(false));
      setTimeout(() => chatEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleChat();
    }
  };

  return (
    <div className="assistant-panel">
      {/* ── Header ── */}
      <div className="assistant-header">
        <div className="assistant-header-title">
          {/* Sparkle star icon */}
          <div className="assistant-icon" style={{ background: 'none', padding: 0, width: 22, height: 22 }}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
              <path d="M12 2L14.09 8.26L20 9.27L16 13.14L17.18 19.02L12 16L6.82 19.02L8 13.14L4 9.27L9.91 8.26L12 2Z"
                fill="none" stroke="#2563EB" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <span style={{ fontSize: '0.9rem', fontWeight: 700, color: '#0F172A' }}>
            AI Complaint Intake Assistant
          </span>
        </div>
        <span className="beta-badge">BETA</span>
      </div>

      <div className="assistant-body">
        {/* ── Upload Zone (visible before extraction) ── */}
        {!isExtracting && !extractionDone && (
          <>
            {/* Drop Zone */}
            <div
              className={`drop-zone${dragOver ? ' drag-over' : ''}`}
              style={{ padding: '32px 20px' }}
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => e.key === 'Enter' && fileInputRef.current?.click()}
            >
              {/* Cloud Upload Icon */}
              <div style={{ marginBottom: 10, opacity: 0.55 }}>
                <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#64748B" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="16 16 12 12 8 16" />
                  <line x1="12" y1="12" x2="12" y2="21" />
                  <path d="M20.39 18.39A5 5 0 0 0 18 9h-1.26A8 8 0 1 0 3 16.3" />
                </svg>
              </div>
              <div style={{ fontSize: '0.85rem', color: '#475569', lineHeight: 1.6 }}>
                Drag &amp; drop complaint document here<br />
                or <span className="drop-zone-link">click to browse</span>
              </div>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.txt,.eml,.docx"
              style={{ display: 'none' }}
              onChange={(e) => handleFileUpload(e.target.files[0])}
            />

            {/* OR divider */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, color: '#94A3B8', fontSize: '0.75rem' }}>
              <hr style={{ flex: 1, border: 'none', borderTop: '1px solid #E2E8F0', margin: 0 }} />
              OR
              <hr style={{ flex: 1, border: 'none', borderTop: '1px solid #E2E8F0', margin: 0 }} />
            </div>

            {/* Paste Button */}
            <button
              className="btn btn-secondary"
              onClick={() => dispatch(togglePasteArea())}
              style={{ width: '100%', justifyContent: 'center', background: '#F8FAFC' }}
            >
              <FileText size={15} />
              Paste Complaint Text / Email
            </button>

            {/* Paste textarea */}
            {showPasteArea && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <textarea
                  className="paste-area"
                  placeholder="Paste complaint email, document text, or any complaint description here..."
                  value={pasteText}
                  onChange={(e) => dispatch(setPasteText(e.target.value))}
                  rows={5}
                />
                <button
                  className="btn btn-primary"
                  onClick={handlePasteSubmit}
                  disabled={!pasteText.trim()}
                  style={{ alignSelf: 'flex-end' }}
                >
                  <Upload size={14} />
                  Analyze Text
                </button>
              </div>
            )}

            {/* Format info box — green style matching screenshot */}
            <div style={{
              background: '#F0FDF4',
              border: '1px solid #BBF7D0',
              borderRadius: 8,
              padding: '10px 14px',
              display: 'flex',
              gap: 10,
              alignItems: 'flex-start',
              fontSize: '0.78rem',
              color: '#166534',
            }}>
              <Info size={15} style={{ flexShrink: 0, marginTop: 1 }} />
              <div>
                <div style={{ fontWeight: 600 }}>Supported formats: PDF, DOCX, TXT, EML</div>
                <div style={{ opacity: 0.75 }}>Max file size: 10MB</div>
              </div>
            </div>
          </>
        )}

        {/* ── Extraction Progress ── */}
        {(isExtracting || extractionDone) && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{
              display: 'flex', justifyContent: 'space-between', alignItems: 'center',
              fontSize: '0.75rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#64748B',
            }}>
              <span>Extraction Progress</span>
              <span style={{ color: uploadProgress === 100 ? '#166534' : '#2563EB' }}>{uploadProgress}%</span>
            </div>
            <div className="progress-track">
              <div className="progress-fill" style={{ width: `${uploadProgress}%` }} />
            </div>
            <div style={{ fontSize: '0.8rem', color: '#64748B', marginTop: 4 }}>
              {uploadProgress < 100 ? (
                <span className="dots-loading">{uploadStep || 'Processing'}</span>
              ) : (
                <span style={{ color: '#166534', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <CheckCircle size={14} /> {uploadStep}
                </span>
              )}
            </div>
            {extractionDone && (
              <button
                className="btn btn-secondary btn-sm"
                onClick={() => { dispatch(resetExtraction()); dispatch(setPasteText('')); }}
                style={{ marginTop: 4 }}
              >
                <Upload size={13} /> Upload Another Document
              </button>
            )}
          </div>
        )}

        {/* ── Extraction Error ── */}
        {extractionError && (
          <div className="alert alert-error">
            <AlertTriangle size={14} style={{ flexShrink: 0, marginTop: 2 }} />
            <div>
              <strong>Extraction Error</strong><br />
              {extractionError}
              <br />
              <button
                className="btn btn-ghost btn-sm"
                style={{ marginTop: 6, padding: '3px 0', color: 'inherit' }}
                onClick={() => dispatch(resetExtraction())}
              >
                Try again
              </button>
            </div>
          </div>
        )}

        {/* ── AI ASSISTANT label ── */}
        <div style={{
          fontSize: '0.68rem', fontWeight: 700, textTransform: 'uppercase',
          letterSpacing: '0.1em', color: '#94A3B8',
        }}>
          AI ASSISTANT
        </div>

        {/* ── Chat messages ── */}
        <div className="chat-messages">
          {chatMessages.map((msg, i) => (
            <div key={i} className={`chat-message${msg.role === 'user' ? ' user' : ''}`}>
              <div className={`chat-avatar ${msg.role === 'user' ? 'user' : 'ai'}`} style={{ fontSize: '0.85rem' }}>
                {msg.role === 'user' ? '👤' : (
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2">
                    <path d="M12 2L14.09 8.26L20 9.27L16 13.14L17.18 19.02L12 16L6.82 19.02L8 13.14L4 9.27L9.91 8.26L12 2Z" />
                  </svg>
                )}
              </div>
              <div className={`chat-bubble ${msg.role === 'user' ? 'user' : 'ai'}`}>
                {msg.content}
              </div>
            </div>
          ))}
          {chatLoading && (
            <div className="chat-message">
              <div className="chat-avatar ai">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2">
                  <path d="M12 2L14.09 8.26L20 9.27L16 13.14L17.18 19.02L12 16L6.82 19.02L8 13.14L4 9.27L9.91 8.26L12 2Z" />
                </svg>
              </div>
              <div className="chat-bubble ai">
                <span className="dots-loading">Thinking</span>
              </div>
            </div>
          )}
          <div ref={chatEndRef} />
        </div>
      </div>

      {/* ── Chat Footer ── */}
      <div className="assistant-footer">
        <div className="chat-input-row">
          <textarea
            className="chat-input"
            placeholder="Ask me anything about this complaint..."
            value={chatInput}
            onChange={(e) => dispatch(setChatInput(e.target.value))}
            onKeyDown={handleKeyDown}
            rows={1}
          />
          <button
            className="chat-send-btn"
            onClick={handleChat}
            disabled={!chatInput.trim() || chatLoading}
            title="Send message"
            style={{
              background: (!chatInput.trim() || chatLoading) ? '#CBD5E1' : '#2563EB',
              transition: 'background 0.2s',
            }}
          >
            <Send size={15} />
          </button>
        </div>
        <div style={{ fontSize: '0.7rem', color: '#94A3B8', marginTop: 7, textAlign: 'center' }}>
          AI responses may contain errors. Please verify information.
        </div>
      </div>
    </div>
  );
}
