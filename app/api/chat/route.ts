import { NextRequest } from 'next/server';

export const maxDuration = 30;

export async function POST(req: NextRequest) {
  const apiKey = req.headers.get('x-groq-key');
  if (!apiKey) {
    return new Response(JSON.stringify({ error: 'Missing API key' }), { status: 401 });
  }

  const { messages, model, systemPrompt, transcriptContext } = await req.json();

  const systemContent = transcriptContext
    ? `${systemPrompt}\n\n## Full Conversation Transcript\n\n${transcriptContext}`
    : systemPrompt;

  try {
    const groqRes = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: model || 'openai/gpt-oss-120b',
        messages: [{ role: 'system', content: systemContent }, ...messages],
        temperature: 0.6,
        max_tokens: 1024,
        stream: true,
      }),
    });

    if (!groqRes.ok) {
      const err = await groqRes.text();
      console.error('Groq chat error:', err);
      return new Response(
        JSON.stringify({ error: 'Groq API error', detail: err }),
        { status: groqRes.status, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Pass the SSE stream directly through — zero buffering, minimum latency
    return new Response(groqRes.body, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
      },
    });
  } catch (err) {
    console.error('Chat fetch error:', err);
    return new Response(JSON.stringify({ error: 'Network error' }), { status: 500 });
  }
}
