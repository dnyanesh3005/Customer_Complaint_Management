import React from 'react';
import ComplaintForm from '../features/complaints/ComplaintForm';
import AIAssistant from '../features/aiAssistant/AIAssistant';

export default function LogComplaintPage() {
  return (
    <div className="log-complaint-layout">
      {/* Left panel: Log Complaint form — independently scrollable */}
      <div className="form-scroll-panel">
        <ComplaintForm />
      </div>

      {/* Right panel: AI Assistant intake & Q&A */}
      <div>
        <AIAssistant />
      </div>
    </div>
  );
}
