import axios from 'axios';

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';

const api = axios.create({
  baseURL: API_BASE,
  headers: { 'Content-Type': 'application/json' },
});

// ─── Complaints CRUD ───────────────────────────────────
export const complaintsApi = {
  list: (params) => api.get('/api/v1/complaints', { params }),
  get: (id) => api.get(`/api/v1/complaints/${id}`),
  create: (data) => api.post('/api/v1/complaints', data),
  update: (id, data) => api.patch(`/api/v1/complaints/${id}`, data),
  updateStatus: (id, status) => api.patch(`/api/v1/complaints/${id}/status`, { status }),
  delete: (id) => api.delete(`/api/v1/complaints/${id}`),
  stats: () => api.get('/api/v1/complaints/stats'),
};

// ─── AI Agent ──────────────────────────────────────────
export const agentApi = {
  extractFromText: (text, filename) =>
    `${API_BASE}/api/v1/agent/extract-text`,

  chat: (messages, complaintContext) =>
    api.post('/api/v1/agent/chat', {
      messages,
      complaint_context: complaintContext,
    }),

  completenessCheck: (complaintData) =>
    api.post('/api/v1/agent/completeness-check', { complaint_data: complaintData }),

  rootCause: (complaintData) =>
    api.post('/api/v1/agent/root-cause', { complaint_data: complaintData }),

  checkDuplicates: (productName, batchLotNumber) =>
    api.post('/api/v1/agent/check-duplicates', { product_name: productName, batch_lot_number: batchLotNumber }),

  capaRecommendation: (complaintData) =>
    api.post('/api/v1/agent/capa-recommendation', { complaint_data: complaintData }),

  summary: (complaintData) =>
    api.post('/api/v1/agent/summary', { complaint_data: complaintData }),

  riskClassification: (complaintData) =>
    api.post('/api/v1/agent/risk-classification', { complaint_data: complaintData }),
};

export default api;
