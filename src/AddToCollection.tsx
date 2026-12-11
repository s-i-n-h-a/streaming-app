import { collectionHeaders } from './collectionIdentity';
import { useEffect, useRef, useState } from 'react';

type Collection = { id: string; name: string; description: string; items: string[]; isMine: boolean; ownerKnown: boolean };
type Props = { titleId: string; category: string; onClose: () => void };

async function api(path: string, init?: RequestInit): Promise<Collection | Collection[]> {
  const response = await fetch(path, { ...init, headers: collectionHeaders(init?.headers) });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'Could not load collections. Check that the server is running.');
  return data;
}

export default function AddToCollection({ titleId, category, onClose }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const titleType = category === 'Film' ? 'movie' : category === 'Series' ? 'series' : 'podcast';

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    api('/api/collections', { signal: controller.signal })
      .then(data => setCollections((data as Collection[]).filter(collection => collection.isMine || !collection.ownerKnown)))
      .catch(err => { if (!controller.signal.aborted) setError(err.message || 'Could not load collections.'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, []);

  const toggle = async (collection: Collection) => {
    setBusy(true); setError('');
    try {
      const updated = await api(`/api/collections/${collection.id}/items/${titleId}`, { method: collection.items.includes(titleId) ? 'DELETE' : 'PUT' }) as Collection;
      setCollections(current => current.map(item => item.id === updated.id ? updated : item));
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not update collection.'); }
    finally { setBusy(false); }
  };

  const create = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true); setError('');
    try {
      const created = await api('/api/collections', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, description: '' }) }) as Collection;
      setCollections(current => [created, ...current]);
      setName(''); setCreating(false);
      // Keep the new collection visible if adding the title fails, so it can be retried.
      const updated = await api(`/api/collections/${created.id}/items/${titleId}`, { method: 'PUT' }) as Collection;
      setCollections(current => current.map(item => item.id === updated.id ? updated : item));
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not create collection.'); }
    finally { setBusy(false); }
  };

  return <dialog ref={dialogRef} onClose={onClose} aria-labelledby="add-collection-title" className="collection-dialog m-auto max-h-[min(85dvh,40rem)] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-3xl border border-[#eeeeee]/25 bg-[#003339] p-5 text-[#eeeeee] shadow-2xl backdrop:bg-[#003339]/55 sm:p-7">
    <div className="flex items-start justify-between gap-4">
      <h2 id="add-collection-title" className="text-2xl font-black tracking-tight">Save this {titleType} to a collection</h2>
      <button type="button" onClick={onClose} aria-label="Close" className="grid size-9 shrink-0 place-items-center border border-[#eeeeee]/25 text-xl leading-none">×</button>
    </div>
    {loading ? <p className="mt-6 text-sm text-[#eeeeee]/75">Loading collections…</p> : <div className="mt-5 divide-y divide-[#eeeeee] border-y border-[#eeeeee]">
      {collections.length ? collections.map(collection => <div key={collection.id} className="flex items-center justify-between gap-4 py-3"><span className="min-w-0 break-words font-bold">{collection.name}</span><button type="button" disabled={busy} onClick={() => void toggle(collection)} className={`shrink-0 rounded-full border px-4 py-2 text-xs font-bold disabled:opacity-50 ${collection.items.includes(titleId) ? 'border-[#eeeeee]/40 bg-[#003339] text-[#eeeeee]' : 'border-[#cdf100] bg-[#cdf100] text-[#202020]'}`}>{collection.items.includes(titleId) ? 'Remove' : 'Add'}</button></div>) : <p className="py-4 text-sm text-[#eeeeee]/75">No collections yet.</p>}
    </div>}
    {creating ? <form onSubmit={create} className="mt-5 grid gap-3"><label className="text-sm font-bold">Collection name<input autoFocus required maxLength={60} value={name} onChange={event => setName(event.target.value)} placeholder="Collection name" className="mt-2 block w-full rounded-md glass-panel border border-[#eeeeee]/25 bg-[#003339] px-3 py-3 font-normal" /></label><div className="flex flex-wrap gap-3"><button disabled={busy} className="action-primary px-5 py-3 text-xs font-black disabled:opacity-50">Create and add</button><button type="button" disabled={busy} onClick={() => setCreating(false)} className="border border-[#eeeeee]/25 px-4 py-2 text-xs font-bold">Cancel</button></div></form> : <button type="button" disabled={busy || loading} onClick={() => setCreating(true)} className="mt-5 border border-[#eeeeee]/25 px-4 py-3 text-xs font-bold disabled:opacity-50">+ Create collection</button>}
    {error && <p role="alert" className="mt-4 text-sm text-[#eeeeee]">{error}</p>}
    <div className="mt-6 flex justify-end"><button type="button" onClick={onClose} className="bg-[#003339] px-5 py-3 text-xs font-bold text-[#eeeeee]">Done</button></div>
  </dialog>;
}
