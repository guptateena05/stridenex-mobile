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
  const data = err?.response?.data;
  if (data) {
    if (typeof data?._server_messages === 'string') {
      try {
        const outer = JSON.parse(data._server_messages);
        if (Array.isArray(outer) && outer.length > 0) {
          const inner = typeof outer[0] === 'string' ? JSON.parse(outer[0]) : outer[0];
          if (inner?.message) {
            return String(inner.message).replace(/<[^>]*>/g, '').trim();
          }
        }
      } catch {}
    }
    if (typeof data.message === 'string' && data.message.trim()) return data.message;
    if (typeof data.message === 'object' && data.message?.message) return String(data.message.message);
    if (typeof data.message === 'object' && data.message?.error) return String(data.message.error);
    if (typeof data.exception === 'string' && data.exception.trim()) return data.exception;
    if (typeof data.error === 'string' && data.error.trim()) return data.error;
  }
  if (typeof err?.message === 'string' && err.message.trim()) return err.message;
  return fallback;
}
