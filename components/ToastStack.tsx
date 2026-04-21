'use client';

import { useEffect } from 'react';
import { X, AlertCircle, AlertTriangle, Info } from 'lucide-react';
import { useStore } from '@/lib/store';
import type { Toast } from '@/lib/store';

const AUTO_DISMISS_MS = 8000;

const ICONS = {
  error:   <AlertCircle size={15} />,
  warning: <AlertTriangle size={15} />,
  info:    <Info size={15} />,
};

const LABELS = {
  error:   'Error',
  warning: 'Warning',
  info:    'Info',
};

function ToastItem({ t, onDismiss }: { t: Toast; onDismiss: () => void }) {
  useEffect(() => {
    const timer = setTimeout(onDismiss, AUTO_DISMISS_MS);
    return () => clearTimeout(timer);
  }, [onDismiss]);

  return (
    <div className={`toast toast-${t.type}`}>
      <span className="toast-icon">{ICONS[t.type]}</span>
      <div className="toast-body">
        <span className="toast-label">{LABELS[t.type]}</span>
        <span className="toast-msg">{t.message}</span>
      </div>
      <button className="toast-close" onClick={onDismiss} aria-label="Dismiss">
        <X size={12} />
      </button>
    </div>
  );
}

export default function ToastStack() {
  const { toasts, dismissToast } = useStore();
  if (toasts.length === 0) return null;

  return (
    <div className="toast-stack">
      {toasts.map((t) => (
        <ToastItem key={t.id} t={t} onDismiss={() => dismissToast(t.id)} />
      ))}
    </div>
  );
}
