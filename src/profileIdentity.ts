export function getDiscussionToken(): string | null {
  try {
    const key = 'discussion-browser-token';
    const saved = localStorage.getItem(key);
    if (saved && /^[0-9a-f]{64}$/.test(saved)) return saved;
    const bytes = crypto.getRandomValues(new Uint8Array(32));
    const token = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
    localStorage.setItem(key, token);
    return token;
  } catch { return null; }
}
