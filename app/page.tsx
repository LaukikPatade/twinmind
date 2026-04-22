'use client';

import { useEffect, useRef, useCallback, useState } from 'react';
import { useStore } from '@/lib/store';
import { useSettings } from '@/hooks/useSettings';
import TranscriptPanel from '@/components/TranscriptPanel';
import SuggestionsPanel from '@/components/SuggestionsPanel';
import ChatPanel from '@/components/ChatPanel';
import SettingsModal from '@/components/SettingsModal';
import TopBar from '@/components/TopBar';
import MeetingStart from '@/components/MeetingStart';
import ToastStack from '@/components/ToastStack';
import { parseGroqError } from '@/lib/errors';
import type { Suggestion, SessionExport } from '@/lib/types';

export default function Page() {
  useSettings(); // hydrates settings from localStorage

  const {
    isRecording,
    transcriptChunks,
    settings,
    meeting,
    addSuggestionBatch,
    setSuggestionsLoading,
    setCountdown,
    addChatMessage,
    updateStreamingMessage,
    finalizeStreamingMessage,
    addToast,
    suggestionCache,
    cacheSuggestionResponse,
  } = useStore();

  const countdownRef = useRef(settings.suggestionIntervalSec);

  // ── Fetch suggestions ──────────────────────────────────────────────────────
  // Reads state at call time via getState() so this function's identity is
  // stable and does NOT reset the countdown timer when new chunks arrive.
  const fetchSuggestions = useCallback(async () => {
    const { settings: s, transcriptChunks: chunks } = useStore.getState();
    if (!s.groqApiKey || chunks.length === 0) return;

    const recent = chunks
      .slice(-s.transcriptContextChunks)
      .map((c) => c.text)
      .join('\n\n');

    setSuggestionsLoading(true);
    try {
      const res = await fetch('/api/suggestions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-groq-key': s.groqApiKey,
        },
        body: JSON.stringify({
          recentTranscript: recent,
          model: s.textModel,
          systemPrompt: s.suggestionsSystemPrompt,
        }),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        addToast(`Suggestions: ${parseGroqError(body.detail ?? body.error ?? 'Unknown error')}`);
        return;
      }

      const data = await res.json();
      addSuggestionBatch({
        id: crypto.randomUUID(),
        timestamp: Date.now(),
        suggestions: (data.suggestions as Suggestion[]).map((sg) => ({
          ...sg,
          id: crypto.randomUUID(),
        })),
        isFresh: true,
      });
    } catch (err) {
      addToast(`Suggestions unavailable: ${err instanceof Error ? err.message : 'Network error'}`);
    } finally {
      setSuggestionsLoading(false);
    }
  }, [addSuggestionBatch, setSuggestionsLoading, addToast]);

  // ── Auto-refresh countdown ─────────────────────────────────────────────────
  useEffect(() => {
    if (!isRecording) return;

    countdownRef.current = settings.suggestionIntervalSec;
    setCountdown(countdownRef.current);

    const tick = setInterval(() => {
      countdownRef.current -= 1;
      setCountdown(countdownRef.current);
      if (countdownRef.current <= 0) {
        countdownRef.current = settings.suggestionIntervalSec;
        setCountdown(countdownRef.current);
        fetchSuggestions();
      }
    }, 1000);

    return () => clearInterval(tick);
  }, [isRecording, settings.suggestionIntervalSec, fetchSuggestions, setCountdown]);

  // ── Stream a chat response ─────────────────────────────────────────────────
  const streamChatResponse = useCallback(
    async (userContent: string, systemPromptOverride?: string, suggestionId?: string) => {
      const assistantId = crypto.randomUUID();
      addChatMessage({ id: assistantId, role: 'assistant', content: '', isStreaming: true });

      const transcriptContext = transcriptChunks
        .slice(-settings.chatContextChunks)
        .map(
          (c) =>
            `[${new Date(c.timestamp).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
            })}] ${c.text}`
        )
        .join('\n');

      try {
        const res = await fetch('/api/chat', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-groq-key': settings.groqApiKey,
          },
          body: JSON.stringify({
            messages: [{ role: 'user', content: userContent }],
            model: settings.textModel,
            systemPrompt: systemPromptOverride ?? settings.chatSystemPrompt,
            transcriptContext,
          }),
        });

        if (!res.ok || !res.body) {
          const body = await res.json().catch(() => ({}));
          const msg = parseGroqError(body.detail ?? body.error ?? 'Unknown error');
          updateStreamingMessage(assistantId, `_Error: ${msg}_`);
          finalizeStreamingMessage(assistantId);
          addToast(`Chat: ${msg}`);
          return;
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let leftover = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (!value) continue;

          // value may arrive as Buffer (Node.js) or Uint8Array (browser) —
          // convert explicitly so TextDecoder always receives a BufferSource
          const decoded = decoder.decode(
            value instanceof Uint8Array ? value : new Uint8Array(value),
            { stream: true }
          );
          const lines = (leftover + decoded).split('\n');
          leftover = lines.pop() ?? '';

          for (const line of lines) {
            if (typeof line !== 'string') continue;
            const trimmed = line.trim();
            if (!trimmed.startsWith('data:')) continue;
            const data = trimmed.slice(5).trim();
            if (!data || data === '[DONE]') continue;
            try {
              const parsed = JSON.parse(data);
              const delta = parsed?.choices?.[0]?.delta?.content;
              if (typeof delta === 'string' && delta) {
                updateStreamingMessage(assistantId, delta);
              }
            } catch {
              // incomplete chunk — wait for next read
            }
          }
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Network error';
        updateStreamingMessage(assistantId, `_Error: ${msg}_`);
        addToast(`Chat unavailable: ${msg}`);
      } finally {
        finalizeStreamingMessage(assistantId);
        // Cache the completed response so repeat clicks are instant
        if (suggestionId) {
          const content = useStore.getState().chatMessages.find((m) => m.id === assistantId)?.content;
          if (content) cacheSuggestionResponse(suggestionId, content);
        }
      }
    },
    [
      settings.groqApiKey,
      settings.textModel,
      settings.chatContextChunks,
      settings.chatSystemPrompt,
      transcriptChunks,
      addChatMessage,
      updateStreamingMessage,
      finalizeStreamingMessage,
      cacheSuggestionResponse,
    ]
  );

  // ── Handle suggestion card click ───────────────────────────────────────────
  const handleSuggestionClick = useCallback(
    (suggestion: Suggestion) => {
      addChatMessage({
        id: crypto.randomUUID(),
        role: 'user',
        content: suggestion.title,
        sourceSuggestionId: suggestion.id,
        suggestionContext: {
          type: suggestion.type,
          title: suggestion.title,
          preview: suggestion.preview,
        },
      });

      // Replay cached response instantly — no API call needed
      const cached = suggestionCache[suggestion.id];
      if (cached) {
        addChatMessage({ id: crypto.randomUUID(), role: 'assistant', content: cached });
        return;
      }

      const userContent = `[${suggestion.type.toUpperCase()}] ${suggestion.title}\n\n${suggestion.preview}`;
      const expandedPrompt = `${settings.expandedAnswerPrompt}\n\n## Suggestion Clicked\nType: ${suggestion.type}\nTitle: ${suggestion.title}\nPreview: ${suggestion.preview}\n\nRespond using the required structure.`;
      streamChatResponse(userContent, expandedPrompt, suggestion.id);
    },
    [settings.expandedAnswerPrompt, addChatMessage, streamChatResponse, suggestionCache]
  );

  // ── Handle direct chat message ─────────────────────────────────────────────
  const handleSendMessage = useCallback(
    (text: string) => {
      addChatMessage({ id: crypto.randomUUID(), role: 'user', content: text });
      streamChatResponse(text);
    },
    [addChatMessage, streamChatResponse]
  );

  // ── Resizable columns ─────────────────────────────────────────────────────
  // widths[0] and widths[1] are percentages; col 2 gets the remainder via flex:1
  const [widths, setWidths] = useState([33.33, 33.33]);
  const layoutRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ handle: 0 | 1; startX: number; startWidths: number[] } | null>(null);

  const onHandleMouseDown = useCallback(
    (handle: 0 | 1) => (e: React.MouseEvent) => {
      e.preventDefault();
      dragRef.current = { handle, startX: e.clientX, startWidths: [...widths] };
    },
    [widths]
  );

  useEffect(() => {
    const onMouseMove = (e: MouseEvent) => {
      const d = dragRef.current;
      if (!d || !layoutRef.current) return;
      const containerW = layoutRef.current.clientWidth;
      const deltaPct = ((e.clientX - d.startX) / containerW) * 100;
      const next = [...d.startWidths];
      const MIN = 15;
      if (d.handle === 0) {
        next[0] = Math.max(MIN, Math.min(d.startWidths[0] + deltaPct, 100 - MIN * 2));
      } else {
        next[1] = Math.max(MIN, Math.min(d.startWidths[1] + deltaPct, 100 - next[0] - MIN));
      }
      setWidths(next);
    };
    const onMouseUp = () => { dragRef.current = null; };
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, []);

  // ── Export session ─────────────────────────────────────────────────────────
  const handleExport = useCallback(() => {
    const state = useStore.getState();
    const startedAt = state.meeting?.startedAt ?? Date.now();

    const fmt = (ms: number) =>
      new Date(ms).toLocaleString(undefined, {
        year: 'numeric', month: 'short', day: 'numeric',
        hour: '2-digit', minute: '2-digit', second: '2-digit',
      });

    const elapsed = (ms: number) => {
      const s = Math.floor((ms - startedAt) / 1000);
      const m = Math.floor(s / 60);
      const h = Math.floor(m / 60);
      return h > 0
        ? `${h}h ${m % 60}m ${s % 60}s`
        : m > 0
        ? `${m}m ${s % 60}s`
        : `${s}s`;
    };

    const durationMs = Date.now() - startedAt;
    const durationSec = Math.floor(durationMs / 1000);
    const durationMin = Math.floor(durationSec / 60);
    const durationStr = durationMin > 0
      ? `${durationMin}m ${durationSec % 60}s`
      : `${durationSec}s`;

    const payload: SessionExport = {
      exportedAt: fmt(Date.now()),
      meeting: state.meeting ? {
        title: state.meeting.title,
        startedAt: fmt(state.meeting.startedAt),
        duration: durationStr,
      } : null,
      transcript: state.transcriptChunks.map((c) => ({
        time: fmt(c.timestamp),
        elapsed: elapsed(c.timestamp),
        text: c.text,
      })),
      suggestions: [...state.suggestionBatches].reverse().map((b) => ({
        time: fmt(b.timestamp),
        elapsed: elapsed(b.timestamp),
        items: b.suggestions.map(({ type, title, preview, quote }) => ({
          type, title, preview, ...(quote ? { quote } : {}),
        })),
      })),
      chat: state.chatMessages
        .filter((m) => !m.isStreaming)
        .map((m) => ({
          role: m.role,
          content: m.content,
          ...(m.suggestionContext ? {
            suggestion: {
              type: m.suggestionContext.type,
              title: m.suggestionContext.title,
            },
          } : {}),
        })),
    };

    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `twinmind-${state.meeting?.title.replace(/\s+/g, '-') ?? 'session'}-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, []);

  if (!meeting) {
    return (
      <>
        <MeetingStart />
        <SettingsModal />
        <ToastStack />
      </>
    );
  }

  return (
    <div className="app">
      <TopBar onExport={handleExport} />
      <ToastStack />
      <div className="layout" ref={layoutRef}>
        <div style={{ width: `${widths[0]}%`, minWidth: '180px', display: 'flex', flexDirection: 'column' }}>
          <TranscriptPanel />
        </div>
        <div className="resize-handle" onMouseDown={onHandleMouseDown(0)} />
        <div style={{ width: `${widths[1]}%`, minWidth: '180px', display: 'flex', flexDirection: 'column' }}>
          <SuggestionsPanel
            onReload={fetchSuggestions}
            onSuggestionClick={handleSuggestionClick}
          />
        </div>
        <div className="resize-handle" onMouseDown={onHandleMouseDown(1)} />
        <div style={{ flex: 1, minWidth: '180px', display: 'flex', flexDirection: 'column' }}>
          <ChatPanel onSendMessage={handleSendMessage} />
        </div>
      </div>
      <SettingsModal />
    </div>
  );
}
