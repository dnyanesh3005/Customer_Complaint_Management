import { configureStore } from '@reduxjs/toolkit';
import complaintsReducer from '../features/complaints/complaintsSlice';
import aiAssistantReducer from '../features/aiAssistant/aiAssistantSlice';

export const store = configureStore({
  reducer: {
    complaints: complaintsReducer,
    aiAssistant: aiAssistantReducer,
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: {
        // Ignore these non-serializable values in state
        ignoredActions: ['complaints/create/fulfilled'],
      },
    }),
});

export default store;
