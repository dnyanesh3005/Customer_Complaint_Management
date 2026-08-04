import { createSlice } from '@reduxjs/toolkit';

const initialState = {
  // Upload state
  uploadProgress: 0,
  uploadStep: '',
  isExtracting: false,
  extractionError: null,
  extractionDone: false,

  // Paste text mode
  pasteText: '',
  showPasteArea: false,

  // Chat
  chatMessages: [
    {
      role: 'assistant',
      content:
        'Upload a complaint document or paste text above. I will automatically extract the details and populate the form for you.',
    },
  ],
  chatInput: '',
  chatLoading: false,
  chatError: null,

  // Current context for chat
  complaintContext: null,
};

const aiAssistantSlice = createSlice({
  name: 'aiAssistant',
  initialState,
  reducers: {
    setExtracting: (state, action) => {
      state.isExtracting = action.payload;
      if (action.payload) {
        state.extractionDone = false;
        state.extractionError = null;
      }
    },
    setUploadProgress: (state, action) => {
      state.uploadProgress = action.payload.progress;
      state.uploadStep = action.payload.step;
    },
    setExtractionError: (state, action) => {
      state.extractionError = action.payload;
      state.isExtracting = false;
      state.uploadProgress = 0;
    },
    setExtractionDone: (state) => {
      state.isExtracting = false;
      state.extractionDone = true;
      state.uploadProgress = 100;
    },
    resetExtraction: (state) => {
      state.uploadProgress = 0;
      state.uploadStep = '';
      state.isExtracting = false;
      state.extractionError = null;
      state.extractionDone = false;
    },
    setPasteText: (state, action) => {
      state.pasteText = action.payload;
    },
    togglePasteArea: (state) => {
      state.showPasteArea = !state.showPasteArea;
    },
    addChatMessage: (state, action) => {
      state.chatMessages.push(action.payload);
    },
    setChatInput: (state, action) => {
      state.chatInput = action.payload;
    },
    setChatLoading: (state, action) => {
      state.chatLoading = action.payload;
    },
    setChatError: (state, action) => {
      state.chatError = action.payload;
    },
    setComplaintContext: (state, action) => {
      state.complaintContext = action.payload;
    },
    resetAssistant: (state) => {
      return {
        ...initialState,
        chatMessages: [
          {
            role: 'assistant',
            content:
              'Upload a complaint document or paste text above. I will automatically extract the details and populate the form for you.',
          },
        ],
      };
    },
  },
});

export const {
  setExtracting,
  setUploadProgress,
  setExtractionError,
  setExtractionDone,
  resetExtraction,
  setPasteText,
  togglePasteArea,
  addChatMessage,
  setChatInput,
  setChatLoading,
  setChatError,
  setComplaintContext,
  resetAssistant,
} = aiAssistantSlice.actions;

export default aiAssistantSlice.reducer;
