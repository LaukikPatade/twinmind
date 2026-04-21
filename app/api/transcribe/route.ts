import { NextRequest, NextResponse } from 'next/server';

export const maxDuration = 30;

export async function POST(req: NextRequest) {
  const apiKey = req.headers.get('x-groq-key');
  if (!apiKey) {
    return NextResponse.json({ error: 'Missing API key' }, { status: 401 });
  }

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json({ error: 'Invalid form data' }, { status: 400 });
  }

  const file = formData.get('file') as File | null;
  const model = (formData.get('model') as string) || 'whisper-large-v3';

  if (!file) {
    return NextResponse.json({ error: 'No audio file provided' }, { status: 400 });
  }

  // Convert the parsed File to an ArrayBuffer + Blob so Node.js fetch serializes
  // the multipart body correctly when forwarding to Groq.
  let fileBlob: Blob;
  try {
    const buf = await file.arrayBuffer();
    fileBlob = new Blob([buf], { type: file.type || 'audio/webm' });
  } catch (err) {
    console.error('Failed to read audio buffer:', err);
    return NextResponse.json({ error: 'Failed to read audio file' }, { status: 400 });
  }

  const groqForm = new FormData();
  groqForm.append('file', fileBlob, file.name || 'audio.webm');
  groqForm.append('model', model);
  groqForm.append('response_format', 'json');
  groqForm.append('language', 'en');

  try {
    const groqRes = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        // No Content-Type — fetch sets multipart/form-data with boundary automatically
      },
      body: groqForm,
    });

    if (!groqRes.ok) {
      const err = await groqRes.text();
      console.error('Groq transcription error:', err);
      return NextResponse.json({ error: 'Groq API error', detail: err }, { status: groqRes.status });
    }

    const data = await groqRes.json();
    return NextResponse.json({ text: data.text ?? '' });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error('Transcribe fetch error:', message);
    return NextResponse.json({ error: 'Network error', detail: message }, { status: 500 });
  }
}
