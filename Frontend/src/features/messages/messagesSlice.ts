import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { MessageLogEntry, MessageTemplate } from '@/shared/types';
import { DEFAULT_MESSAGE_TEMPLATES } from '@/shared/utils/messaging/whatsapp';
import type { MessagesData } from '@/shared/utils/storage';

export interface MessagesState {
  templates: MessageTemplate[];
  /** Local log of sent messages (metadata only, kept local per device). */
  log: MessageLogEntry[];
}

const MAX_LOG_ENTRIES = 200;

/**
 * Guarantee an editable Check-in Reminder template exists. The reminder is
 * always editable in the dashboard (kind 'reminder'); if the store has none,
 * the starter default (byte-identical to the hard-coded message) is appended.
 */
function withReminderDefault(templates: MessageTemplate[]): MessageTemplate[] {
  if (templates.some((t) => t.kind === 'reminder')) return templates;
  const reminder =
    DEFAULT_MESSAGE_TEMPLATES.find((t) => t.kind === 'reminder');
  return reminder ? [...templates, reminder] : templates;
}

function seed(stored: MessagesData | null): MessagesState {
  if (stored) {
    // Self-heal: a stored-but-empty template list (e.g. wiped by an earlier
    // logout/cloud-hydration bug) falls back to the starter templates so the
    // WhatsApp template picker is never permanently empty.
    return {
      templates: withReminderDefault(
        stored.templates.length > 0 ? stored.templates : DEFAULT_MESSAGE_TEMPLATES,
      ),
      log: stored.log,
    };
  }
  // Fresh install: ship the editable starter templates.
  return { templates: withReminderDefault(DEFAULT_MESSAGE_TEMPLATES), log: [] };
}

// ARCH-004: initialState is pure (fresh-install seed). Persisted templates/log
// are hydrated at boot via `hydrateMessages`.
const initialState: MessagesState = seed(null);

export const messagesSlice = createSlice({
  name: 'messages',
  initialState,
  reducers: {
    addTemplate(state, action: PayloadAction<MessageTemplate>) {
      state.templates.push(action.payload);
    },
    updateTemplate(state, action: PayloadAction<MessageTemplate>) {
      const idx = state.templates.findIndex((t) => t.id === action.payload.id);
      if (idx >= 0) state.templates[idx] = action.payload;
    },
    deleteTemplate(state, action: PayloadAction<string>) {
      state.templates = state.templates.filter((t) => t.id !== action.payload);
    },
    logMessage(state, action: PayloadAction<MessageLogEntry>) {
      state.log = [action.payload, ...state.log].slice(0, MAX_LOG_ENTRIES);
    },
    clearLog(state) {
      state.log = [];
    },
    hydrateMessageTemplates(state, action: PayloadAction<MessageTemplate[]>) {
      // Missing key on an old cloud file keeps the local (seeded) templates.
      if (Array.isArray(action.payload)) state.templates = withReminderDefault(action.payload);
    },
    /** ARCH-004: boot hydration from the local cache (templates + log). */
    hydrateMessages(state, action: PayloadAction<MessagesData>) {
      const seeded = seed(action.payload);
      state.templates = seeded.templates;
      state.log = seeded.log;
    },
  },
});

export const {
  addTemplate,
  updateTemplate,
  deleteTemplate,
  logMessage,
  clearLog,
  hydrateMessageTemplates,
  hydrateMessages,
} = messagesSlice.actions;

export default messagesSlice.reducer;
