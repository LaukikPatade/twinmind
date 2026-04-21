export type SuggestionType =
  | 'question'
  | 'answer'
  | 'talking_point'
  | 'fact_check'
  | 'clarification';

export interface Meeting {
  id: string;
  title: string;
  startedAt: number;
}

export interface TranscriptChunk {
  id: string;
  timestamp: number;
  text: string;
}

export interface Suggestion {
  id: string;
  type: SuggestionType;
  title: string;
  preview: string;
  quote?: string;
}

export interface SuggestionBatch {
  id: string;
  timestamp: number;
  suggestions: Suggestion[];
  isFresh: boolean;
}

export interface SuggestionContext {
  type: SuggestionType;
  title: string;
  preview: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  sourceSuggestionId?: string;
  suggestionContext?: SuggestionContext;
  isStreaming?: boolean;
}

export interface AppSettings {
  groqApiKey: string;
  textModel: string;
  whisperModel: string;
  transcriptContextChunks: number;
  chatContextChunks: number;
  suggestionIntervalSec: number;
  suggestionsSystemPrompt: string;
  expandedAnswerPrompt: string;
  chatSystemPrompt: string;
}

export interface SessionExport {
  exportedAt: string;
  meeting: {
    title: string;
    startedAt: string;
    duration: string;
  } | null;
  transcript: {
    time: string;
    elapsed: string;
    text: string;
  }[];
  suggestions: {
    time: string;
    elapsed: string;
    items: {
      type: SuggestionType;
      title: string;
      preview: string;
      quote?: string;
    }[];
  }[];
  chat: {
    role: 'user' | 'assistant';
    content: string;
    suggestion?: {
      type: SuggestionType;
      title: string;
    };
  }[];
}
