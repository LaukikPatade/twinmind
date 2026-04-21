'use client';

import { RefreshCw, Loader2 } from 'lucide-react';
import { useStore } from '@/lib/store';
import type { Suggestion, SuggestionBatch } from '@/lib/types';

const TYPE_LABELS: Record<string, string> = {
  question: 'Question to ask',
  answer: 'Answer',
  talking_point: 'Talking point',
  fact_check: 'Fact-check',
  clarification: 'Clarification',
};

interface Props {
  onReload: () => void;
  onSuggestionClick: (suggestion: Suggestion) => void;
}

function SuggestionCard({
  suggestion,
  fresh,
  onClick,
}: {
  suggestion: Suggestion;
  fresh: boolean;
  onClick: () => void;
}) {
  return (
    <div
      className={`suggestion-card ${fresh ? 'fresh' : 'stale'} type-${suggestion.type}`}
      onClick={onClick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => e.key === 'Enter' && onClick()}
    >
      <span className={`sug-tag type-${suggestion.type}`}>
        {TYPE_LABELS[suggestion.type] ?? suggestion.type}
      </span>
      <p className="sug-title">{suggestion.title}</p>
      <p className="sug-preview">{suggestion.preview}</p>
      {suggestion.quote && (
        <blockquote className="sug-quote">
          "{suggestion.quote}"
        </blockquote>
      )}
    </div>
  );
}

function BatchBlock({ batch, onSuggestionClick }: { batch: SuggestionBatch; onSuggestionClick: (s: Suggestion) => void }) {
  return (
    <div className="batch-block">
      <div className="batch-divider">
        {new Date(batch.timestamp).toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        })}
      </div>
      {batch.suggestions.map((s) => (
        <SuggestionCard
          key={s.id}
          suggestion={s}
          fresh={batch.isFresh}
          onClick={() => onSuggestionClick(s)}
        />
      ))}
    </div>
  );
}

export default function SuggestionsPanel({ onReload, onSuggestionClick }: Props) {
  const { suggestionBatches, isSuggestionsLoading, countdownSeconds, isRecording } =
    useStore();

  return (
    <div className="col">
      <div className="col-header">
        <span>Live Suggestions</span>
        <span className="muted">{suggestionBatches.length} batch{suggestionBatches.length !== 1 ? 'es' : ''}</span>
      </div>

      <div className="reload-row">
        <button
          className="reload-btn"
          onClick={onReload}
          disabled={isSuggestionsLoading}
        >
          {isSuggestionsLoading ? (
            <Loader2 size={13} className="animate-spin" />
          ) : (
            <RefreshCw size={13} />
          )}
          Reload suggestions
        </button>
        {isRecording && (
          <span className="countdown">auto in {countdownSeconds}s</span>
        )}
      </div>

      <div className="col-body">
        {isSuggestionsLoading && suggestionBatches.length === 0 && (
          <div className="skeleton-wrap">
            {[0, 1, 2].map((i) => (
              <div key={i} className="skeleton-card" />
            ))}
          </div>
        )}

        {!isSuggestionsLoading && suggestionBatches.length === 0 && (
          <p className="empty-state">
            Suggestions appear here once recording starts.
          </p>
        )}

        {suggestionBatches.map((batch) => (
          <BatchBlock key={batch.id} batch={batch} onSuggestionClick={onSuggestionClick} />
        ))}
      </div>
    </div>
  );
}
