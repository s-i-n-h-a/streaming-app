// Temporary prototype identity: each browser has its own random collection key.
export function collectionHeaders(extra?: HeadersInit): Headers {
  const headers = new Headers(extra);
  try {
    const key = 'collection-browser-token';
    let token = localStorage.getItem(key);
    if (!token || !/^[0-9a-f]{64}$/.test(token)) {
      const bytes = crypto.getRandomValues(new Uint8Array(32));
      token = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
      localStorage.setItem(key, token);
    }
    headers.set('X-Collection-Token', token);
  } catch {
    throw new Error('Enable browser storage to use collections.');
  }
  return headers;
}
