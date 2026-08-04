import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { complaintsApi } from '../../services/api';

// ─── Async Thunks ─────────────────────────────────────────────────────────────
export const fetchComplaints = createAsyncThunk(
  'complaints/fetchAll',
  async (params, { rejectWithValue }) => {
    try {
      const res = await complaintsApi.list(params);
      return res.data;
    } catch (err) {
      return rejectWithValue(err.response?.data?.detail || 'Failed to fetch complaints');
    }
  }
);

export const fetchStats = createAsyncThunk(
  'complaints/fetchStats',
  async (_, { rejectWithValue }) => {
    try {
      const res = await complaintsApi.stats();
      return res.data;
    } catch (err) {
      return rejectWithValue(err.response?.data?.detail || 'Failed to fetch stats');
    }
  }
);

export const createComplaint = createAsyncThunk(
  'complaints/create',
  async (data, { rejectWithValue }) => {
    try {
      const res = await complaintsApi.create(data);
      return res.data;
    } catch (err) {
      return rejectWithValue(err.response?.data?.detail || 'Failed to create complaint');
    }
  }
);

export const updateComplaintStatus = createAsyncThunk(
  'complaints/updateStatus',
  async ({ id, status }, { rejectWithValue }) => {
    try {
      const res = await complaintsApi.updateStatus(id, status);
      return res.data;
    } catch (err) {
      return rejectWithValue(err.response?.data?.detail || 'Failed to update status');
    }
  }
);

export const deleteComplaint = createAsyncThunk(
  'complaints/delete',
  async (id, { rejectWithValue }) => {
    try {
      await complaintsApi.delete(id);
      return id;
    } catch (err) {
      return rejectWithValue(err.response?.data?.detail || 'Failed to delete');
    }
  }
);

// ─── Initial State ────────────────────────────────────────────────────────────
const initialFormState = {
  complaint_source: '',
  customer_name: '',
  customer_email: '',
  customer_company: '',
  customer_country: '',
  product_name: '',
  product_strength: '',
  batch_lot_number: '',
  manufacturing_date: '',
  expiry_date: '',
  quantity_affected: '',
  quantity_unit: 'units',
  complaint_type: '',
  complaint_category: '',
  originating_site_block: '',
  impacted_npm: '',
  complaint_date: '',
  detailed_description: '',
  initial_severity: '',
  priority: '',
  status: 'Pending Triage',
  suggested_next_action: '',
  initial_risk_assessment: '',
  root_cause_analysis: '',
  far_required: false,
  regulatory_notes: '',
  capa_recommendation: '',
  ai_summary: '',
  ai_extraction_confidence: null,
  raw_document_text: '',
  document_filename: '',
};

const initialState = {
  // List
  complaints: [],
  total: 0,
  page: 1,
  pageSize: 20,
  filters: {},
  listLoading: false,
  listError: null,

  // Stats
  stats: {
    total: 0,
    pending_triage: 0,
    under_review: 0,
    critical: 0,
    closed: 0,
    far_required: 0,
  },

  // Form
  form: { ...initialFormState },
  formSaving: false,
  formSaveError: null,
  lastSavedComplaint: null,
};

// ─── Slice ────────────────────────────────────────────────────────────────────
const complaintsSlice = createSlice({
  name: 'complaints',
  initialState,
  reducers: {
    setFormField: (state, action) => {
      const { field, value } = action.payload;
      state.form[field] = value;
    },
    setFormFromExtraction: (state, action) => {
      const data = action.payload || {};
      Object.keys(data).forEach((key) => {
        if (key in state.form && data[key] !== null && data[key] !== undefined && data[key] !== '') {
          state.form[key] = String(data[key]);
        }
      });
      if ('far_required' in data && data.far_required !== null && data.far_required !== undefined) {
        state.form.far_required = Boolean(data.far_required);
      }
    },
    resetForm: (state) => {
      state.form = { ...initialFormState };
      state.formSaveError = null;
      state.lastSavedComplaint = null;
    },
    setFilters: (state, action) => {
      state.filters = action.payload;
      state.page = 1;
    },
    setPage: (state, action) => {
      state.page = action.payload;
    },
    clearListError: (state) => {
      state.listError = null;
    },
  },
  extraReducers: (builder) => {
    // Fetch list
    builder
      .addCase(fetchComplaints.pending, (state) => {
        state.listLoading = true;
        state.listError = null;
      })
      .addCase(fetchComplaints.fulfilled, (state, action) => {
        state.listLoading = false;
        state.complaints = action.payload.complaints;
        state.total = action.payload.total;
      })
      .addCase(fetchComplaints.rejected, (state, action) => {
        state.listLoading = false;
        state.listError = action.payload;
      });

    // Stats
    builder.addCase(fetchStats.fulfilled, (state, action) => {
      state.stats = action.payload;
    });

    // Create
    builder
      .addCase(createComplaint.pending, (state) => {
        state.formSaving = true;
        state.formSaveError = null;
      })
      .addCase(createComplaint.fulfilled, (state, action) => {
        state.formSaving = false;
        state.lastSavedComplaint = action.payload;
        state.complaints.unshift(action.payload);
        state.total += 1;
        state.form = { ...initialFormState };
      })
      .addCase(createComplaint.rejected, (state, action) => {
        state.formSaving = false;
        state.formSaveError = action.payload;
      });

    // Update status
    builder.addCase(updateComplaintStatus.fulfilled, (state, action) => {
      const idx = state.complaints.findIndex((c) => c.id === action.payload.id);
      if (idx >= 0) state.complaints[idx] = action.payload;
    });

    // Delete
    builder.addCase(deleteComplaint.fulfilled, (state, action) => {
      state.complaints = state.complaints.filter((c) => c.id !== action.payload);
      state.total = Math.max(0, state.total - 1);
    });
  },
});

export const {
  setFormField,
  setFormFromExtraction,
  resetForm,
  setFilters,
  setPage,
  clearListError,
} = complaintsSlice.actions;

export default complaintsSlice.reducer;
