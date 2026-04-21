'use client';

import { useState } from 'react';
import { Mic, Settings } from 'lucide-react';
import { useStore } from '@/lib/store';

export default function MeetingStart() {
  const { setSettingsOpen, settings, startMeeting } = useStore();
  const [title, setTitle] = useState('');

  const handleStart = () => {
    const resolvedTitle =
      title.trim() ||
      `Meeting · ${new Date().toLocaleString([], {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })}`;

    startMeeting({
      id: crypto.randomUUID(),
      title: resolvedTitle,
      startedAt: Date.now(),
    });
  };

  return (
    <div className="landing">
      <div className="landing-card">
        <div className="landing-logo">TwinMind</div>
        <p className="landing-sub">Real-time meeting copilot</p>

        <div className="landing-form">
          <input
            className="landing-input"
            placeholder="Meeting title (optional)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleStart()}
            autoFocus
          />
          <button
            className="landing-start-btn"
            onClick={handleStart}
            disabled={!settings.groqApiKey}
          >
            <Mic size={16} />
            Start Meeting
          </button>
          {!settings.groqApiKey && (
            <p className="landing-warn">
              ⚠ Add your Groq API key in Settings before starting.
            </p>
          )}
        </div>

        <button className="landing-settings" onClick={() => setSettingsOpen(true)}>
          <Settings size={13} />
          Settings
        </button>
      </div>
    </div>
  );
}
