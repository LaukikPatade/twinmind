'use client';

import { create } from 'zustand';
import type { TranscriptChunk, SuggestionBatch, ChatMessage, AppSettings, Meeting } from './types';
import { DEFAULT_SETTINGS } from './prompts';

export interface Toast {
  id: string;
  message: string;
  type: 'error' | 'warning' | 'info';
}

interface AppState {
  isRecording: boolean;
  isTranscribing: boolean;
  isSuggestionsLoading: boolean;
  countdownSeconds: number;
  isSettingsOpen: boolean;

  meeting: Meeting | null;

  transcriptChunks: TranscriptChunk[];
  suggestionBatches: SuggestionBatch[];
  chatMessages: ChatMessage[];
  toasts: Toast[];
  suggestionCache: Record<string, string>;

  settings: AppSettings;

  setRecording: (v: boolean) => void;
  setTranscribing: (v: boolean) => void;
  setSuggestionsLoading: (v: boolean) => void;
  setCountdown: (v: number) => void;
  setSettingsOpen: (v: boolean) => void;
  addToast: (message: string, type?: Toast['type']) => void;
  dismissToast: (id: string) => void;

  startMeeting: (meeting: Meeting) => void;
  endMeeting: () => void;

  addTranscriptChunk: (chunk: TranscriptChunk) => void;
  addSuggestionBatch: (batch: SuggestionBatch) => void;
  addChatMessage: (msg: ChatMessage) => void;
  updateStreamingMessage: (id: string, delta: string) => void;
  finalizeStreamingMessage: (id: string) => void;

  updateSettings: (partial: Partial<AppSettings>) => void;
  cacheSuggestionResponse: (suggestionId: string, content: string) => void;
}

export const useStore = create<AppState>()((set) => ({
  isRecording: false,
  isTranscribing: false,
  isSuggestionsLoading: false,
  countdownSeconds: 30,
  isSettingsOpen: false,

  meeting: null,

  transcriptChunks: [],
  suggestionBatches: [],
  chatMessages: [],
  toasts: [],
  suggestionCache: {},

  settings: DEFAULT_SETTINGS,

  setRecording: (v) => set({ isRecording: v }),
  setTranscribing: (v) => set({ isTranscribing: v }),
  setSuggestionsLoading: (v) => set({ isSuggestionsLoading: v }),
  setCountdown: (v) => set({ countdownSeconds: v }),
  setSettingsOpen: (v) => set({ isSettingsOpen: v }),
  addToast: (message, type = 'error') =>
    set((s) => ({
      toasts: [...s.toasts, { id: crypto.randomUUID(), message, type }],
    })),
  dismissToast: (id) =>
    set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

  startMeeting: (meeting) =>
    set({ meeting, transcriptChunks: [], suggestionBatches: [], chatMessages: [], suggestionCache: {} }),
  endMeeting: () =>
    set({ meeting: null, transcriptChunks: [], suggestionBatches: [], chatMessages: [], suggestionCache: {} }),

  addTranscriptChunk: (chunk) =>
    set((s) => ({ transcriptChunks: [...s.transcriptChunks, chunk] })),

  addSuggestionBatch: (batch) =>
    set((s) => ({
      suggestionBatches: [
        batch,
        ...s.suggestionBatches.map((b) => ({ ...b, isFresh: false })),
      ],
    })),

  addChatMessage: (msg) =>
    set((s) => ({ chatMessages: [...s.chatMessages, msg] })),

  updateStreamingMessage: (id, delta) =>
    set((s) => ({
      chatMessages: s.chatMessages.map((m) =>
        m.id === id ? { ...m, content: m.content + delta } : m
      ),
    })),

  finalizeStreamingMessage: (id) =>
    set((s) => ({
      chatMessages: s.chatMessages.map((m) =>
        m.id === id ? { ...m, isStreaming: false } : m
      ),
    })),

  updateSettings: (partial) =>
    set((s) => ({ settings: { ...s.settings, ...partial } })),

  cacheSuggestionResponse: (suggestionId, content) =>
    set((s) => ({ suggestionCache: { ...s.suggestionCache, [suggestionId]: content } })),
}));
