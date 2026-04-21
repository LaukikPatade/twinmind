'use client';

import { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import { useStore } from '@/lib/store';
import {
  DEFAULT_SETTINGS,
  DEFAULT_SUGGESTIONS_SYSTEM_PROMPT,
  DEFAULT_EXPANDED_ANSWER_PROMPT,
  DEFAULT_CHAT_SYSTEM_PROMPT,
} from '@/lib/prompts';

export default function SettingsModal() {
  const { isSettingsOpen, setSettingsOpen, settings, updateSettings } = useStore();
  const [local, setLocal] = useState(settings);

  useEffect(() => {
    if (isSettingsOpen) setLocal(settings);
  }, [isSettingsOpen, settings]);

  if (!isSettingsOpen) return null;

  const set = (key: keyof typeof local, value: string | number) =>
    setLocal((prev) => ({ ...prev, [key]: value }));

  const save = () => {
    updateSettings(local);
    setSettingsOpen(false);
  };

  return (
    <div className="modal-overlay" onClick={() => setSettingsOpen(false)}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Settings</h2>
          <button onClick={() => setSettingsOpen(false)} className="icon-btn">
            <X size={16} />
          </button>
        </div>

        <div className="modal-body">
          {/* API & Model */}
          <section className="settings-section">
            <h3>API &amp; Model</h3>
            <label>
              Groq API Key
              <input
                type="password"
                value={local.groqApiKey}
                onChange={(e) => set('groqApiKey', e.target.value)}
                placeholder="gsk_…"
              />
            </label>
            <label>
              Text Model
              <input
                type="text"
                value={local.textModel}
                onChange={(e) => set('textModel', e.target.value)}
              />
            </label>
            <label>
              Whisper Model
              <input
                type="text"
                value={local.whisperModel}
                onChange={(e) => set('whisperModel', e.target.value)}
              />
            </label>
          </section>

          {/* Context Windows */}
          <section className="settings-section">
            <h3>Context Windows</h3>
            <label>
              Suggestion context (last N chunks, 1 chunk ≈ 30s)
              <div className="slider-row">
                <input
                  type="range"
                  min={1}
                  max={20}
                  value={local.transcriptContextChunks}
                  onChange={(e) => set('transcriptContextChunks', Number(e.target.value))}
                />
                <span>{local.transcriptContextChunks}</span>
              </div>
            </label>
            <label>
              Chat context (last N chunks)
              <div className="slider-row">
                <input
                  type="range"
                  min={3}
                  max={30}
                  value={local.chatContextChunks}
                  onChange={(e) => set('chatContextChunks', Number(e.target.value))}
                />
                <span>{local.chatContextChunks}</span>
              </div>
            </label>
          </section>

          {/* Timing */}
          <section className="settings-section">
            <h3>Auto-refresh Interval</h3>
            <label>
              Seconds between suggestion refreshes
              <div className="slider-row">
                <input
                  type="range"
                  min={15}
                  max={120}
                  step={5}
                  value={local.suggestionIntervalSec}
                  onChange={(e) => set('suggestionIntervalSec', Number(e.target.value))}
                />
                <span>{local.suggestionIntervalSec}s</span>
              </div>
            </label>
          </section>

          {/* Prompts */}
          <section className="settings-section">
            <h3>Prompts</h3>
            <label>
              Live Suggestions System Prompt
              <div className="prompt-actions">
                <button
                  className="reset-btn"
                  onClick={() => set('suggestionsSystemPrompt', DEFAULT_SUGGESTIONS_SYSTEM_PROMPT)}
                >
                  Reset to default
                </button>
              </div>
              <textarea
                rows={8}
                value={local.suggestionsSystemPrompt}
                onChange={(e) => set('suggestionsSystemPrompt', e.target.value)}
              />
            </label>
            <label>
              Expanded Answer Prompt
              <div className="prompt-actions">
                <button
                  className="reset-btn"
                  onClick={() => set('expandedAnswerPrompt', DEFAULT_EXPANDED_ANSWER_PROMPT)}
                >
                  Reset to default
                </button>
              </div>
              <textarea
                rows={6}
                value={local.expandedAnswerPrompt}
                onChange={(e) => set('expandedAnswerPrompt', e.target.value)}
              />
            </label>
            <label>
              Chat System Prompt
              <div className="prompt-actions">
                <button
                  className="reset-btn"
                  onClick={() => set('chatSystemPrompt', DEFAULT_CHAT_SYSTEM_PROMPT)}
                >
                  Reset to default
                </button>
              </div>
              <textarea
                rows={6}
                value={local.chatSystemPrompt}
                onChange={(e) => set('chatSystemPrompt', e.target.value)}
              />
            </label>
          </section>

          <section className="settings-section">
            <button
              className="reset-btn danger"
              onClick={() => setLocal(DEFAULT_SETTINGS)}
            >
              Reset all to defaults
            </button>
          </section>
        </div>

        <div className="modal-footer">
          <button className="btn-secondary" onClick={() => setSettingsOpen(false)}>
            Cancel
          </button>
          <button className="btn-primary" onClick={save}>
            Save
          </button>
        </div>
      </div>
    </div>
  );
}
