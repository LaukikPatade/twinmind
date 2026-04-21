import { NextRequest, NextResponse } from 'next/server';

export const maxDuration = 30;

function extractJson(raw: string): string {
  // Strip markdown fences
  let s = raw
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  // If there's preamble text, find the first { and last } to extract the JSON object
  const start = s.indexOf('{');
  const end = s.lastIndexOf('}');
  if (start !== -1 && end !== -1 && end > start) {
    s = s.slice(start, end + 1);
  }
  return s;
}

export async function POST(req: NextRequest) {
  const apiKey = req.headers.get('x-groq-key');
  if (!apiKey) {
    return NextResponse.json({ error: 'Missing API key' }, { status: 401 });
  }

  const { recentTranscript, model, systemPrompt } = await req.json();

  if (!recentTranscript?.trim()) {
    return NextResponse.json({ error: 'No transcript content' }, { status: 400 });
  }

  const userMessage = `## Recent Conversation Transcript\n\n${recentTranscript}\n\n---\nAnalyze the above and generate exactly 3 suggestions as JSON.`;

  try {
    const groqRes = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: model || 'openai/gpt-oss-120b',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userMessage },
        ],
        temperature: 0.4,
        max_tokens: 1200,
      }),
    });

    if (!groqRes.ok) {
      const err = await groqRes.text();
      console.error('Groq suggestions error:', err);
      return NextResponse.json({ error: 'Groq API error', detail: err }, { status: groqRes.status });
    }

    const data = await groqRes.json();
    const raw = data.choices?.[0]?.message?.content ?? '{}';

    let parsed: { suggestions?: unknown[] };
    try {
      parsed = JSON.parse(extractJson(raw));
    } catch {
      console.error('Failed to parse suggestions JSON:', raw);
      return NextResponse.json({ error: 'Invalid JSON from model', raw }, { status: 500 });
    }

    if (!Array.isArray(parsed.suggestions) || parsed.suggestions.length === 0) {
      return NextResponse.json({ error: 'Missing suggestions array', raw }, { status: 500 });
    }

    return NextResponse.json({ suggestions: parsed.suggestions });
  } catch (err) {
    console.error('Suggestions fetch error:', err);
    return NextResponse.json({ error: 'Network error' }, { status: 500 });
  }
}
