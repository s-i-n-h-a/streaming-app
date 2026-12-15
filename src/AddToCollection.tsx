import CloseButton from './CloseButton';
import { collectionHeaders } from './collectionIdentity';
import { useEffect, useRef, useState } from 'react';

type Collection = { id: string; name: string; description: string; items: string[]; isMine: boolean; ownerKnown: boolean };
type Props = { titleId: string; category: 'Film' | 'Series'; onClose: () => void };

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

  const close = () => dialogRef.current?.close();

  return <dialog ref={dialogRef} onClose={onClose} aria-labelledby="add-collection-title" style={{ backdropFilter: 'none', WebkitBackdropFilter: 'none' }} className="collection-dialog m-auto max-h-[min(85dvh,40rem)] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-3xl border border-[#eeeeee]/15 bg-[#003339] p-5 text-[#eeeeee] backdrop:bg-[#202020]/75 sm:p-7">
    <div className="flex items-start justify-between gap-4">
      <div>
        <h2 id="add-collection-title" className="text-2xl tracking-tight">Add to collection</h2>
        <p className="mt-1 text-sm text-[#eeeeee]/75">Your {category === 'Series' ? 'series' : 'movie'} is saved. Do you want to add it to a collection?</p>
      </div>
      <CloseButton label="Close" onClick={close} />
    </div>

    {loading ? <p className="mt-6 text-sm text-[#eeeeee]/75">Loading collections…</p> : (
      <ul className="mt-5 grid gap-2">
        {collections.length ? collections.map(collection => {
          const included = collection.items.includes(titleId);
          return <li key={collection.id}>
            <button type="button" disabled={busy} aria-pressed={included} aria-label={`Include in ${collection.name}`} onClick={() => void toggle(collection)} className="collection-choice flex w-full items-center gap-3 rounded-xl border border-[#eeeeee]/15 px-5 py-2.5 text-left disabled:opacity-50">
              <svg aria-hidden="true" viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-[#cdf100]"><path d="M3 19V6a1 1 0 0 1 1-1h5l2 2h9a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1Z" /></svg>
              <span className="min-w-0 flex-1 break-words text-sm font-bold">{collection.name}</span>
              {included ? <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center text-[#cdf100]"><svg viewBox="0 0 24 24" className="size-6 fill-none stroke-current" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="m4.5 12.5 5 5L19.5 7" /></svg></span> : <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center text-3xl font-light leading-none text-[#cdf100]">+</span>}
            </button>
          </li>;
        }) : !error && <li className="text-sm text-[#eeeeee]/75">No collections yet.</li>}
      </ul>
    )}

    {creating ? <form onSubmit={create} className="mt-5 grid gap-3">
      <label className="text-sm font-bold">Collection name
        <input autoFocus required maxLength={60} value={name} onChange={event => setName(event.target.value)} className="mt-2 block w-full rounded-xl border border-[#eeeeee]/25 bg-[#202020] px-3 py-2.5 font-normal" />
      </label>
      <div className="flex flex-wrap gap-2">
        <button disabled={busy} className="action-primary px-4 py-2 text-xs font-bold disabled:opacity-50">Create and add</button>
        <button type="button" disabled={busy} onClick={() => setCreating(false)} className="shelf-action px-4 py-2 text-xs font-bold">Cancel</button>
      </div>
    </form> : <button type="button" disabled={busy || loading} onClick={() => setCreating(true)} className="mt-4 flex min-h-24 w-full items-center justify-between gap-3 rounded-2xl border border-dashed border-[#eeeeee]/40 px-5 py-4 text-left text-xl font-bold hover:border-[#cdf100] disabled:opacity-50"><span>Create new collection</span><span aria-hidden="true" className="grid size-10 shrink-0 place-items-center text-3xl font-light leading-none text-[#cdf100]">+</span></button>}
    <div className="mt-5 flex justify-end"><button type="button" onClick={close} className="action-primary min-h-10 px-5 py-2 text-sm font-bold">Done</button></div>
    {error && <p role="alert" className="mt-4 text-sm text-[#eeeeee]">{error}</p>}
  </dialog>;
}
