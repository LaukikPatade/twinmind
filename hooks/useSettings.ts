'use client';

import { useEffect } from 'react';
import { useStore } from '@/lib/store';
import { DEFAULT_SETTINGS } from '@/lib/prompts';
import type { AppSettings } from '@/lib/types';

const STORAGE_KEY = 'twinmind_settings';

export function useSettings() {
  const { settings, updateSettings } = useStore();

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const saved: Partial<AppSettings> = JSON.parse(raw);
        updateSettings({ ...DEFAULT_SETTINGS, ...saved });
      }
    } catch {
      // corrupted storage — use defaults
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // storage quota exceeded — ignore
    }
  }, [settings]);

  return { settings, updateSettings };
}
