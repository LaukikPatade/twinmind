# TwinMind Live Suggestions

> Built by [Laukik Patade](https://github.com/LaukikPatade) with [Claude Code](https://claude.ai/code) as an AI coding assistant. All architecture, product, and design decisions are my own.

A real-time AI meeting copilot. Records microphone audio, transcribes it with Groq Whisper, and surfaces contextually-relevant suggestion cards every 30 seconds. Clicking a card streams a detailed answer into the chat panel, which also accepts free-form questions grounded in the live transcript.

## Setup

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000), click **Settings**, paste your [Groq API key](https://console.groq.com/keys), and start a meeting.

## Stack

| Layer | Choice |
|-------|--------|
| Framework | Next.js 16 (App Router) |
| State | Zustand |
| Transcription | Groq Whisper Large V3 |
| LLM | `openai/gpt-oss-120b` |
| Styling | Plain CSS custom properties |

## Architecture

```
useAudioRecorder (30s stop/restart)
        │
        ▼
 /api/transcribe  ──►  Groq Whisper  ──►  transcript chunks
                                                  │
                                    app/page.tsx (30s timer)
                                                  │
                                                  ▼
                               /api/suggestions  ──►  Groq LLM  ──►  suggestion cards
                                                                            │
                                                              SuggestionsPanel (click)
                                                                            │
                                                                            ▼
                                                           /api/chat (SSE stream)  ──►  ChatPanel
```

All Groq calls are proxied through Next.js API routes. The API key is passed as a request header and never stored server-side or embedded in the client bundle.

## Prompt Design

### Live suggestions

Suggestions are only useful when they're specific to the current conversational moment. The prompt instructs the model to first classify what just happened — question asked, claim made, decision needed, stat cited — then apply type-selection rules:

- If a question was explicitly asked → include an `answer` type
- If a stat or claim was stated → consider a `fact_check`
- Topic shift or open discussion → mix `question` + `talking_point`

Each suggestion includes a `quote` field: the exact words the user can say out loud right now.

### Click-to-expand

When a card is clicked, the suggestion's type, title, and preview are injected alongside the full transcript. The response is structured into three sections: **Why this matters** (grounded in what was just said), a type-specific content section, and **Next step**.

### Chat

The full rolling transcript is injected as system context. The persona is direct and second-person — answers grounded in the conversation, no preamble, bullets for lists.

## Audio Recording

Uses the **stop/restart cycle** pattern rather than `timeslice`. The `timeslice` approach produces continuation blobs without valid audio headers that Whisper rejects. Stop/restart fires `onstop` with a complete audio file every 30 seconds on the same stream (no re-prompt for mic permissions).

MIME type detection tries `audio/webm;codecs=opus` → `audio/webm` → `audio/ogg;codecs=opus` → `audio/mp4` (Safari) at runtime. If construction fails with the detected type, falls back to browser defaults.

A **Transcribe Now** button appears in the mic row during recording to flush the current chunk immediately without waiting for the 30s interval.

## Settings

All parameters are editable in-app with per-field reset buttons:

- **Groq API key** — stored in `localStorage`, never in the JS bundle
- **Models** — text model and Whisper model
- **Context windows** — how many transcript chunks feed suggestions and chat
- **Auto-refresh interval** — 15–120s
- **All three prompts** — editable live with reset to defaults

## Export

The **Export** button downloads a human-readable JSON file:

```json
{
  "exportedAt": "Apr 21, 2026, 11:42:06 PM",
  "meeting": {
    "title": "Product Sync",
    "startedAt": "Apr 21, 2026, 11:36:38 PM",
    "duration": "5m 27s"
  },
  "transcript": [
    { "time": "Apr 21, 2026, 11:37:45 PM", "elapsed": "1m 7s", "text": "..." }
  ],
  "suggestions": [
    {
      "time": "...",
      "elapsed": "...",
      "items": [{ "type": "answer", "title": "...", "preview": "...", "quote": "..." }]
    }
  ],
  "chat": [
    { "role": "user", "content": "...", "suggestion": { "type": "answer", "title": "..." } },
    { "role": "assistant", "content": "..." }
  ]
}
```

## Suggestion Response Cache

Clicking the same suggestion card a second time replays the cached response instantly — no API call, no tokens spent. The cache is keyed by suggestion ID (UUID assigned at batch creation) and lives in Zustand memory for the duration of the session. It is cleared when a meeting ends.

## Error Handling

All API errors surface as toast notifications in the bottom-right corner with an 8-second auto-dismiss:

- **Rate limit** — shows the model, limit type, and exact retry countdown extracted from the Groq error
- **Invalid API key** — directs the user to Settings
- **Transcription / chat / suggestions failures** — each category prefixed separately so the source is clear
- **Mic permission denied** — toast on the browser permission error

## Tradeoffs

- **No backend persistence** — all state is in-memory; export is the only way to save a session
- **API key in request headers** — visible in the browser Network tab; acceptable for a user-supplied key flow
- **30s chunks are approximate** — the stop/restart transition adds ~150ms per boundary
- **Suggestion cache is session-only** — cleared on meeting end; repeat clicks within a session are free
