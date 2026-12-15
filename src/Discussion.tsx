import { useEffect, useState } from 'react';

type Comment = {
  id: string; name: string; body: string; spoiler: boolean; createdAt: string;
  parentId: string | null; deleted: boolean; mine: boolean; likeCount: number; liked: boolean;
};

// A random browser-held key identifies this browser's own comments without accounts.
function getBrowserToken(): string | null {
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

export default function Discussion({ titleId, profilePicture }: { titleId: string; profilePicture?: string }) {
  // The account screen uses Alex as its example profile for the prototype.
  const profileName = 'Alex';
  const [token] = useState(getBrowserToken);
  const [comments, setComments] = useState<Comment[]>([]);
  const [profileLoading, setProfileLoading] = useState(true);
  const [body, setBody] = useState('');
  const [spoiler, setSpoiler] = useState(false);
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [replyBody, setReplyBody] = useState('');
  const [replySpoiler, setReplySpoiler] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const base = `/api/titles/${titleId}/comments`;
  const headers: Record<string, string> = token ? { 'X-Discussion-Token': token } : {};

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError('');
    fetch(base, { signal: controller.signal, headers })
      .then(async response => {
        if (!response.ok) throw new Error('Could not load discussion. Check that the Python server is running.');
        return response.json();
      })
      .then(setComments)
      .catch(err => { if (!controller.signal.aborted) setError(err.message || 'Could not load discussion.'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [titleId, token]);

  // The prototype uses an example profile and keeps comments on the local server.
  useEffect(() => {
    if (!token) { setProfileLoading(false); return; }
    const controller = new AbortController();
    setProfileLoading(true);
    fetch('/api/discussion/profile', { method: 'PUT', headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify({ name: profileName }), signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw new Error('Could not connect your profile to the discussion.');
        if (!controller.signal.aborted) setComments(current => current.map(comment => comment.mine ? { ...comment, name: profileName } : comment));
      })
      .catch(err => { if (!controller.signal.aborted) setError(err.message || 'Could not load your profile.'); })
      .finally(() => { if (!controller.signal.aborted) setProfileLoading(false); });
    return () => controller.abort();
  }, [token, profileName]);

  const request = async (path: string, method: string, data?: object): Promise<Comment> => {
    if (!token) throw new Error('Enable browser storage to post, like or remove comments.');
    const response = await fetch(path, { method, headers: { ...headers, ...(data ? { 'Content-Type': 'application/json' } : {}) }, body: data ? JSON.stringify(data) : undefined });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Could not update discussion.');
    return result;
  };

  const submit = async (event: React.FormEvent, parentId: string | null = null) => {
    event.preventDefault();
    setBusy(true); setError('');
    try {
      const created = await request(base, 'POST', { body: parentId ? replyBody : body, spoiler: parentId ? replySpoiler : spoiler, parentId });
      setComments(current => [created, ...current]);
      if (parentId) { setReplyBody(''); setReplySpoiler(false); setReplyTo(null); }
      else { setBody(''); setSpoiler(false); }
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not post your comment.'); }
    finally { setBusy(false); }
  };

  const act = async (comment: Comment, action: 'like' | 'remove') => {
    setBusy(true); setError('');
    try {
      const updated = action === 'remove'
        ? await request(`${base}/${comment.id}`, 'DELETE')
        : await request(`${base}/${comment.id}/like`, comment.liked ? 'DELETE' : 'PUT');
      setComments(current => current.map(item => item.id === updated.id ? updated : item));
      if (action === 'remove' && replyTo === comment.id) setReplyTo(null);
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not update comment.'); }
    finally { setBusy(false); }
  };

  const renderComment = (comment: Comment, isReply = false) => <article key={comment.id} className={`flex gap-3 py-5 ${isReply ? 'ml-6 border-l border-[#eeeeee]/20 pl-4 sm:ml-12' : ''}`}>
    <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center overflow-hidden rounded-full bg-[#003339] text-xs font-black text-[#eeeeee]">{comment.mine && profilePicture ? <img src={profilePicture} alt="" className="size-full object-cover" /> : comment.name.charAt(0).toUpperCase()}</span>
    <div className="min-w-0 flex-1">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1"><strong className="break-all text-sm">{comment.deleted ? 'Comment removed' : comment.name}</strong><time className="text-xs text-[#eeeeee]/75" dateTime={comment.createdAt}>{new Date(comment.createdAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</time></div>
      {comment.deleted ? <p className="mt-2 text-sm text-[#eeeeee]/75">This comment was removed.</p> : comment.spoiler ? <details className="mt-3"><summary className="cursor-pointer text-xs font-black underline">Contains spoilers · Show comment</summary><p className="mt-3 whitespace-pre-wrap break-words text-sm leading-6">{comment.body}</p></details> : <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6">{comment.body}</p>}
      {!comment.deleted && <div className="mt-3 flex flex-wrap items-center gap-4 text-xs font-bold">
        <button type="button" disabled={busy || !token} onClick={() => void act(comment, 'like')} aria-pressed={comment.liked} className="py-1 disabled:opacity-50">{comment.liked ? '♥ Liked' : '♡ Like'}{comment.likeCount > 0 ? ` · ${comment.likeCount}` : ''}</button>
        {!isReply && <button type="button" disabled={busy || !token || !profileName} onClick={() => { setReplyTo(replyTo === comment.id ? null : comment.id); setReplyBody(''); setReplySpoiler(false); }} className="py-1 disabled:opacity-50">{replyTo === comment.id ? 'Cancel reply' : 'Reply'}</button>}
        {comment.mine && <button type="button" disabled={busy} onClick={() => void act(comment, 'remove')} className="py-1 text-[#eeeeee]/75 disabled:opacity-50">Remove</button>}
      </div>}
      {!isReply && replyTo === comment.id && !comment.deleted && <form onSubmit={event => void submit(event, comment.id)} className="mt-5 grid gap-3"><textarea autoFocus aria-label="Reply" required maxLength={1500} value={replyBody} onChange={event => setReplyBody(event.target.value)} placeholder="Write a reply…" className="comment-field min-h-24 w-full resize-y rounded-2xl border border-[#eeeeee]/25 bg-[#003339] p-4 text-sm text-[#eeeeee]" /><div className="flex flex-wrap items-center justify-end gap-4"><label className="flex items-center gap-2 text-xs font-bold text-[#eeeeee]/75"><input type="checkbox" checked={replySpoiler} onChange={event => setReplySpoiler(event.target.checked)} className="spoiler-toggle size-4" /> Spoiler alert</label><button disabled={busy} className="action-secondary inline-flex items-center gap-1 px-5 py-2.5 text-xs font-bold disabled:opacity-50">Post reply</button></div></form>}
    </div>
  </article>;

  const roots = comments.filter(comment => comment.parentId === null);
  return <section className="mx-auto mt-10 max-w-4xl pt-4" aria-label="Discussion">
    <div className="flex flex-wrap items-end justify-between gap-3"><h2 className="mt-1 text-3xl font-black tracking-tight">What did you think?</h2><span className="text-xs font-bold text-[#eeeeee]/75">{comments.filter(comment => !comment.deleted).length} comments</span></div>

    <form onSubmit={event => void submit(event)} className="mt-7 grid gap-4"><textarea aria-label="Comment" required maxLength={1500} value={body} onChange={event => setBody(event.target.value)} placeholder="Write a comment…" className="comment-field block min-h-36 w-full resize-y rounded-2xl border border-[#eeeeee]/25 bg-[#003339] p-5 text-sm text-[#eeeeee]" /><div className="flex flex-wrap items-center justify-end gap-4"><label className="flex items-center gap-2 text-sm font-bold text-[#eeeeee]/75"><input type="checkbox" checked={spoiler} onChange={event => setSpoiler(event.target.checked)} className="spoiler-toggle size-4" /> Spoiler alert</label><button disabled={busy || !token || !profileName || profileLoading} className="action-secondary inline-flex items-center gap-1 px-6 py-3 text-xs font-black disabled:opacity-50">{busy ? 'Please wait…' : 'Post comment'}</button></div></form>
    {!token && <p role="alert" className="mt-4 text-sm text-[#eeeeee]">Enable browser storage to post, like or remove comments.</p>}
    {error && <p role="alert" className="mt-4 border border-[#cdf100]/55 bg-[#003339] p-4 text-sm text-[#eeeeee]">{error}</p>}
    <div className="mt-8 divide-y divide-[#eeeeee]/10">{loading ? <p className="py-6 text-sm text-[#eeeeee]/75">Loading discussion…</p> : !roots.length ? <p className="py-6 text-sm text-[#eeeeee]/75">No comments yet. Start the conversation.</p> : roots.map(comment => <div key={comment.id}>{renderComment(comment)}{comments.filter(reply => reply.parentId === comment.id).reverse().map(reply => renderComment(reply, true))}</div>)}</div>
  </section>;
}
