export function parseGroqError(detail: unknown): string {
  // Normalise to string — callers may pass a parsed object or undefined
  const raw: string =
    typeof detail === 'string'
      ? detail
      : detail != null
      ? JSON.stringify(detail)
      : '';

  try {
    const parsed = JSON.parse(raw);
    const err = parsed?.error;
    if (!err) return raw;

    const msg: string = err.message ?? '';
    const code: string = err.code ?? err.type ?? '';

    if (code === 'rate_limit_exceeded') {
      // Extract "try again in Xs" from the message if present
      const match = msg.match(/try again in ([^.]+)/i);
      const wait = match ? ` Try again in ${match[1]}.` : '';
      // Distinguish token-per-day vs requests-per-minute
      if (msg.includes('tokens per day') || msg.includes('TPD')) {
        return `Daily token limit reached for this model.${wait}`;
      }
      if (msg.includes('tokens per minute') || msg.includes('TPM')) {
        return `Token rate limit hit.${wait}`;
      }
      return `Rate limit exceeded.${wait}`;
    }

    if (code === 'invalid_api_key' || msg.toLowerCase().includes('api key')) {
      return 'Invalid API key — check your Groq key in Settings.';
    }

    if (code === 'model_not_found' || msg.toLowerCase().includes('model')) {
      return `Model not found: "${err.param ?? msg}". Check your model name in Settings.`;
    }

    // Fallback: first 120 chars of the raw message
    return msg.length > 0 ? msg.slice(0, 120) : raw.slice(0, 120);
  } catch {
    return raw.slice(0, 120);
  }
}
