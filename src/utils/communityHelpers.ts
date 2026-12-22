/**
 * Unwraps Frappe community detail payloads across possible response shapes.
 */
export function extractCommunityDetailsPayload(res: any): Record<string, any> | null {
  const candidate =
    res?.data?.message?.data ??
    res?.message?.data ??
    res?.data?.data ??
    res?.message ??
    res?.data ??
    null;

  if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) {
    return null;
  }
  return candidate;
}

/**
 * Unwraps Frappe post detail payloads across possible response shapes.
 */
export function extractPostDetailsPayload(res: any): Record<string, any> | null {
  const candidate =
    res?.message?.data ??
    res?.data?.data ??
    res?.message ??
    res?.data ??
    null;

  if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) {
    return null;
  }
  return candidate;
}

/**
 * Extracts a human-readable error message from Axios/Frappe error responses.
 */
export function extractCommunityErrorMessage(err: any, fallback: string): string {
  const cleanText = (val: string) =>
    val
      .replace(/&quot;|&#34;|&#x22;/gi, '"')
      .replace(/&#39;|&#x27;|&apos;/gi, "'")
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>')
      .replace(/&amp;/gi, '&')
      .replace(/<[^>]*>/g, '')
      .trim();

  const data = err?.response?.data ?? err?.data;
  if (data) {
    if (typeof data?._server_messages === 'string') {
      try {
        const outer = JSON.parse(data._server_messages);
        if (Array.isArray(outer) && outer.length > 0) {
          const inner = typeof outer[0] === 'string' ? JSON.parse(outer[0]) : outer[0];
          if (inner?.message) {
            const msg = cleanText(String(inner.message));
            if (msg) return msg;
          }
        }
      } catch {}
    }
    if (typeof data.message === 'string' && data.message.trim() && !data.message.includes('Traceback')) {
      return cleanText(data.message);
    }
    if (typeof data.message === 'object' && data.message?.message) {
      return cleanText(String(data.message.message));
    }
    if (typeof data.message === 'object' && data.message?.error) {
      return cleanText(String(data.message.error));
    }
    if (typeof data.exception === 'string' && data.exception.trim()) {
      const idx = data.exception.indexOf(':');
      const cleaned = idx !== -1 ? data.exception.slice(idx + 1).trim() : data.exception;
      if (cleaned && !cleaned.includes('Traceback')) return cleanText(cleaned);
    }
    if (typeof data.error === 'string' && data.error.trim()) return cleanText(data.error);
  }
  if (
    typeof err?.message === 'string' &&
    err.message.trim() &&
    !err.message.includes('Traceback') &&
    !/^Request failed with status code \d+/i.test(err.message.trim())
  ) {
    return cleanText(err.message);
  }
  return fallback;
}
