'use client';

import { useEffect, useRef, useState } from 'react';
import { Send } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { useStore } from '@/lib/store';
import type { ChatMessage } from '@/lib/types';

const TYPE_LABELS: Record<string, string> = {
  question: 'Question to ask',
  answer: 'Answer',
  talking_point: 'Talking point',
  fact_check: 'Fact-check',
  clarification: 'Clarification',
};

function Avatar({ role }: { role: 'user' | 'assistant' }) {
  return (
    <div className={`chat-avatar ${role}`}>
      {role === 'user' ? 'Y' : 'T'}
    </div>
  );
}

function UserMessage({ msg }: { msg: ChatMessage }) {
  if (msg.suggestionContext) {
    const { type, title, preview } = msg.suggestionContext;
    return (
      <div className="chat-row user">
        <div className="chat-content">
          <span className="chat-sender">You · suggestion</span>
          <div className="msg-bubble suggestion-trigger">
            <span className={`sug-tag type-${type}`}>{TYPE_LABELS[type] ?? type}</span>
            <p className="trigger-title">{title}</p>
            <p className="trigger-preview">{preview}</p>
          </div>
        </div>
        <Avatar role="user" />
      </div>
    );
  }
  return (
    <div className="chat-row user">
      <div className="chat-content">
        <span className="chat-sender">You</span>
        <div className="msg-bubble">{msg.content}</div>
      </div>
      <Avatar role="user" />
    </div>
  );
}

function AssistantMessage({ msg }: { msg: ChatMessage }) {
  return (
    <div className="chat-row assistant">
      <Avatar role="assistant" />
      <div className="chat-content">
        <span className="chat-sender">TwinMind</span>
        <div className="msg-bubble assistant-bubble">
          <div className="markdown">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>{msg.content}</ReactMarkdown>
            {msg.isStreaming && <span className="cursor">▋</span>}
          </div>
        </div>
      </div>
    </div>
  );
}

interface Props {
  onSendMessage: (text: string) => void;
}

export default function ChatPanel({ onSendMessage }: Props) {
  const { chatMessages } = useStore();
  const [input, setInput] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages.length, chatMessages[chatMessages.length - 1]?.content?.length]);

  const handleSend = () => {
    const text = input.trim();
    if (!text) return;
    onSendMessage(text);
    setInput('');
  };

  return (
    <div className="col chat-col">
      <div className="col-header">
        <span>Chat</span>
        <span className="muted">session-only</span>
      </div>

      <div className="col-body">
        {chatMessages.length === 0 ? (
          <p className="empty-state">Click a suggestion or type a question below.</p>
        ) : (
          chatMessages.map((msg) =>
            msg.role === 'user'
              ? <UserMessage key={msg.id} msg={msg} />
              : <AssistantMessage key={msg.id} msg={msg} />
          )
        )}
        <div ref={bottomRef} />
      </div>

      <div className="chat-input-row">
        <input
          className="chat-input"
          placeholder="Ask anything…"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              handleSend();
            }
          }}
        />
        <button className="send-btn" onClick={handleSend} title="Send">
          <Send size={15} />
        </button>
      </div>
    </div>
  );
}
