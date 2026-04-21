'use client';

import { useRef, useCallback, useEffect } from 'react';
import { useStore } from '@/lib/store';
import { parseGroqError } from '@/lib/errors';

const CHUNK_INTERVAL_MS = 30_000;

function getSupportedMimeType(): string {
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/ogg;codecs=opus',
    'audio/mp4',
  ];
  return candidates.find((t) => MediaRecorder.isTypeSupported(t)) ?? '';
}

export function useAudioRecorder() {
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const mimeTypeRef = useRef<string>('');

  const {
    isRecording, setRecording, setTranscribing,
    addTranscriptChunk, settings, addToast,
  } = useStore();

  const handleAudioBlob = useCallback(
    async (blob: Blob) => {
      if (blob.size < 1000) return;
      if (!settings.groqApiKey) return;

      setTranscribing(true);
      try {
        const ext = mimeTypeRef.current.includes('mp4')
          ? 'mp4'
          : mimeTypeRef.current.includes('ogg')
          ? 'ogg'
          : 'webm';

        const form = new FormData();
        form.append('file', blob, `audio.${ext}`);
        form.append('model', settings.whisperModel);

        const res = await fetch('/api/transcribe', {
          method: 'POST',
          headers: { 'x-groq-key': settings.groqApiKey },
          body: form,
        });

        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          addToast(`Transcription: ${parseGroqError(body.detail ?? body.error ?? 'Failed')}`);
          return;
        }

        const { text } = await res.json();
        if (text?.trim()) {
          addTranscriptChunk({ id: crypto.randomUUID(), timestamp: Date.now(), text: text.trim() });
        }
      } catch (err) {
        addToast(`Transcription failed: ${err instanceof Error ? err.message : 'Network error'}`);
      } finally {
        setTranscribing(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [settings.groqApiKey, settings.whisperModel, setTranscribing, addTranscriptChunk, addToast]
  );

  const startCycle = useCallback(() => {
    if (!streamRef.current) return;

    const mimeType = mimeTypeRef.current;

    // Some browsers report a mime type as supported but throw on start() when
    // combined with bitrate constraints. Try with mime type first, fall back to
    // browser defaults if that fails.
    let recorder: MediaRecorder;
    try {
      recorder = new MediaRecorder(streamRef.current, {
        mimeType: mimeType || undefined,
      });
    } catch {
      try {
        recorder = new MediaRecorder(streamRef.current);
        mimeTypeRef.current = '';
      } catch (err) {
        addToast(`Could not start recording: ${err instanceof Error ? err.message : String(err)}`);
        return;
      }
    }

    chunksRef.current = [];

    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunksRef.current.push(e.data);
    };

    recorder.onstop = () => {
      const blob = new Blob(chunksRef.current, { type: mimeTypeRef.current || 'audio/webm' });
      handleAudioBlob(blob);
    };

    try {
      recorder.start();
    } catch (err) {
      addToast(`Could not start recording: ${err instanceof Error ? err.message : String(err)}`);
      return;
    }
    recorderRef.current = recorder;
  }, [handleAudioBlob, addToast]);

  const startRecording = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          sampleRate: 16_000,
          echoCancellation: true,
          noiseSuppression: true,
        },
      });

      streamRef.current = stream;
      mimeTypeRef.current = getSupportedMimeType();
      setRecording(true);

      startCycle();

      intervalRef.current = setInterval(() => {
        if (recorderRef.current?.state === 'recording') {
          recorderRef.current.stop();
        }
        // brief delay so onstop fires before the new cycle starts
        setTimeout(startCycle, 150);
      }, CHUNK_INTERVAL_MS);
    } catch (err) {
      addToast(`Microphone access denied: ${err instanceof Error ? err.message : 'Check browser permissions.'}`);
    }
  }, [setRecording, startCycle, addToast]);

  // Stops the current chunk early and immediately starts a new one,
  // triggering transcription of whatever has been recorded so far.
  const flushChunk = useCallback(() => {
    if (recorderRef.current?.state === 'recording') {
      recorderRef.current.stop();
      setTimeout(startCycle, 150);
    }
  }, [startCycle]);

  const stopRecording = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    if (recorderRef.current?.state === 'recording') {
      recorderRef.current.stop();
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    recorderRef.current = null;
    setRecording(false);
  }, [setRecording]);

  useEffect(() => {
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  return { isRecording, startRecording, stopRecording, flushChunk };
}
