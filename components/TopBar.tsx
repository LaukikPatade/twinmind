'use client';

import { Settings, Download, Square } from 'lucide-react';
import { useStore } from '@/lib/store';

interface Props {
  onExport: () => void;
}

export default function TopBar({ onExport }: Props) {
  const { setSettingsOpen, meeting, endMeeting, isRecording, addToast } = useStore();

  const handleEndMeeting = () => {
    if (isRecording) {
      addToast('Stop the mic before ending the meeting.', 'warning');
      return;
    }
    if (confirm('End this meeting? All unsaved data will be lost.')) endMeeting();
  };

  return (
    <div className="topbar">
      <div className="topbar-title">
        <span className="logo">TwinMind</span>
        {meeting && (
          <>
            <span className="topbar-divider">/</span>
            <span className="meeting-title">{meeting.title}</span>
          </>
        )}
      </div>
      <div className="topbar-actions">
        <button className="icon-btn" onClick={onExport} title="Export session as JSON">
          <Download size={16} />
          <span>Export</span>
        </button>
        <button
          className="icon-btn"
          onClick={() => setSettingsOpen(true)}
          title="Settings"
        >
          <Settings size={16} />
          <span>Settings</span>
        </button>
        {meeting && (
          <button
            className="icon-btn danger"
            onClick={handleEndMeeting}
            title="End meeting"
          >
            <Square size={14} />
            <span>End</span>
          </button>
        )}
      </div>
    </div>
  );
}
