const stripHtmlAndUnescape = (raw: string): string =>
  raw
    .replace(/&quot;|&#34;|&#x22;/gi, '"')
    .replace(/&#39;|&#x27;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&amp;/gi, '&')
    .replace(/<[^>]*>?/gm, '')
    .trim();

export const parseBackendError = (
  err: any,
  fallback = 'Something went wrong. Please try again.'
): string => {
  let errorMsg = fallback;

  let data = err?.response?.data || err?.data || err;
  if (typeof data === 'string') {
    try {
      data = JSON.parse(data);
    } catch {
      // keep original string
    }
  }

  if (data?._server_messages) {
    try {
      const messagesStrArray =
        typeof data._server_messages === 'string'
          ? JSON.parse(data._server_messages)
          : data._server_messages;

      if (Array.isArray(messagesStrArray) && messagesStrArray.length > 0) {
        const extracted = messagesStrArray
          .map((item: any) => {
            try {
              const parsed = typeof item === 'string' ? JSON.parse(item) : item;
              return parsed?.message ? stripHtmlAndUnescape(String(parsed.message)) : '';
            } catch {
              return typeof item === 'string' ? stripHtmlAndUnescape(item) : '';
            }
          })
          .filter(Boolean);

        if (extracted.length > 0) {
          return extracted.join(', ');
        }
      }
    } catch {
      // fall through
    }
  }

  if (data?.message?.message) {
    return stripHtmlAndUnescape(String(data.message.message)) || errorMsg;
  }

  if (typeof data?.message === 'string' && !data.message.includes('Traceback')) {
    return stripHtmlAndUnescape(data.message) || errorMsg;
  }

  if (data?.exception && typeof data.exception === 'string') {
    const idx = data.exception.indexOf(':');
    const cleaned = idx !== -1 ? data.exception.slice(idx + 1).trim() : data.exception;
    if (cleaned && !cleaned.includes('Traceback')) {
      return stripHtmlAndUnescape(cleaned) || errorMsg;
    }
  }

  if (
    err?.message &&
    typeof err.message === 'string' &&
    !err.message.includes('Traceback') &&
    !/^Request failed with status code \d+/i.test(err.message.trim())
  ) {
    return stripHtmlAndUnescape(err.message) || errorMsg;
  }

  return errorMsg;
};
