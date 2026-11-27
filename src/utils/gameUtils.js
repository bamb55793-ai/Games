export function isSafeIframeUrl(rawUrl) {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  if (trimmed.startsWith('./')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function parseIframeSpec(iframeHtml, fallbackTitle) {
  const trimmed = String(iframeHtml || '').trim();
  if (!trimmed) return null;

  if (isSafeIframeUrl(trimmed) && !trimmed.includes('<')) {
    return {
      src: trimmed,
      title: fallbackTitle,
      allow: 'autoplay; fullscreen; gamepad',
    };
  }

  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(trimmed, 'text/html');
    const iframeEl = doc.querySelector('iframe');
    if (!iframeEl) return null;

    const src = (iframeEl.getAttribute('src') || '').trim();
    if (!isSafeIframeUrl(src)) return null;

    return {
      src,
      title: (iframeEl.getAttribute('title') || '').trim() || fallbackTitle,
      allow: (iframeEl.getAttribute('allow') || '').trim() || 'autoplay; fullscreen; gamepad',
    };
  } catch {
    return null;
  }
}
