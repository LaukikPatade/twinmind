'use client';

import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Loader2, ArrowDown, RefreshCw } from 'lucide-react';
import { useStore } from '@/lib/store';
import { useAudioRecorder } from '@/hooks/useAudioRecorder';
import type { TranscriptChunk } from '@/lib/types';

function ChunkView({ chunk }: { chunk: TranscriptChunk }) {
  const ts = new Date(chunk.timestamp).toLocaleTimeString([], {
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  });
  return (
    <div className="transcript-chunk">
      <span className="chunk-ts">{ts}</span>
      <span>{chunk.text}</span>
    </div>
  );
}

export default function TranscriptPanel() {
  const { transcriptChunks, isTranscribing, settings } = useStore();
  const { isRecording, startRecording, stopRecording, flushChunk } = useAudioRecorder();
  const bottomRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const [showScrollBtn, setShowScrollBtn] = useState(false);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [transcriptChunks.length]);

  const handleScroll = () => {
    const el = bodyRef.current;
    if (!el) return;
    setShowScrollBtn(el.scrollHeight - el.scrollTop - el.clientHeight > 80);
  };

  const scrollToBottom = () => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const toggleRecording = () => {
    if (!settings.groqApiKey) {
      alert('Please add your Groq API key in Settings first.');
      return;
    }
    isRecording ? stopRecording() : startRecording();
  };

  return (
    <div className="col">
      <div className="col-header">
        <span>Mic &amp; Transcript</span>
        <span className={`status-dot ${isRecording ? 'recording' : ''}`}>
          {isRecording ? '● recording' : 'idle'}
        </span>
      </div>

      <div className="mic-row">
        <button
          onClick={toggleRecording}
          className={`mic-btn ${isRecording ? 'active' : ''}`}
          title={isRecording ? 'Stop recording' : 'Start recording'}
        >
          {isRecording ? <MicOff size={18} /> : <Mic size={18} />}
        </button>
        <span className="mic-status">
          {isTranscribing ? (
            <span className="flex items-center gap-1 text-accent">
              <Loader2 size={12} className="animate-spin" />
              Transcribing…
            </span>
          ) : isRecording ? (
            'Listening… chunk every 30s'
          ) : (
            'Click mic to start'
          )}
        </span>
        {isRecording && (
          <button
            className="flush-btn"
            onClick={flushChunk}
            disabled={isTranscribing}
            title="Transcribe now"
          >
            <RefreshCw size={12} />
            Now
          </button>
        )}
      </div>

      <div className="col-body-wrap">
        <div className="col-body" ref={bodyRef} onScroll={handleScroll}>
          {transcriptChunks.length === 0 ? (
            <p className="empty-state">No transcript yet — start the mic.</p>
          ) : (
            transcriptChunks.map((chunk) => (
              <ChunkView key={chunk.id} chunk={chunk} />
            ))
          )}
          <div ref={bottomRef} />
        </div>
        {showScrollBtn && (
          <button className="scroll-to-bottom" onClick={scrollToBottom} title="Jump to latest">
            <ArrowDown size={14} />
          </button>
        )}
      </div>
    </div>
  );
}
