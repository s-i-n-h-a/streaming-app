import Chevron from './Chevron';
import Plus from './Plus';
import Artwork from './Artwork';
import type { Cover } from './Artwork';
import { collectionHeaders } from './collectionIdentity';
import { useEffect, useState } from 'react';
import { formatTitleMetadata, type TitleMetadata } from './titleMetadata';

type Title = TitleMetadata & { id: string; title: string; category: string; shade: string };
type Collection = { id: string; name: string; description: string; createdAt: string; items: string[]; isMine: boolean; ownerKnown: boolean };
type Props = { titles: Title[]; libraryIds?: string[]; recentIds?: string[]; posterImages: Record<string, Cover>; onOpenTitle: (item: Title) => void; mode?: 'manage' | 'explore'; query?: string; onSelectionChange?: (open: boolean) => void };

async function api(path: string, init?: RequestInit) {
  const response = await fetch(path, { ...init, headers: collectionHeaders(init?.headers) });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'Could not load collections. Check that the Python server is running.');
  return data;
}

export default function Collections({ titles, libraryIds = [], recentIds = [], posterImages, onOpenTitle, mode = 'manage', query = '', onSelectionChange }: Props) {
  const [collections, setCollections] = useState<Collection[]>([]);
  const [selectedId, setSelectedId] = useState(() => new URLSearchParams(location.search).get('collection'));
  const [creating, setCreating] = useState(false);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState(false);
  const [cardMenuId, setCardMenuId] = useState<string | null>(null);
  const [editTarget, setEditTarget] = useState<Collection | null>(null);
  const [pendingCollectionDeletion, setPendingCollectionDeletion] = useState<Collection | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [pendingRemoval, setPendingRemoval] = useState<Title | null>(null);
  const [titleQuery, setTitleQuery] = useState('');
  const [addSource, setAddSource] = useState<'All' | 'From library' | 'Recently watched'>('All');
  const isInView = (collection: Collection) => mode === 'explore' ? collection.ownerKnown && !collection.isMine : collection.isMine || !collection.ownerKnown;
  const current = collections.find(collection => collection.id === selectedId && isInView(collection));
  const visibleCollections = collections.filter(collection => isInView(collection) && (mode !== 'explore' || `${collection.name} ${collection.description}`.toLowerCase().includes(query.trim().toLowerCase())));
  const selectedTitles = current ? current.items.map(id => titles.find(item => item.id === id)).filter((item): item is Title => Boolean(item)) : [];
  const updateUrl = (id: string | null) => {
    const url = new URL(location.href);
    if (id) url.searchParams.set('collection', id); else url.searchParams.delete('collection');
    if (mode === 'explore') url.searchParams.set('explore', '1'); else url.searchParams.delete('explore');
    history.replaceState(null, '', url);
    setSelectedId(id);
    setAdding(false);
    setEditing(false);
    setCardMenuId(null);
    setEditTarget(null);
    setPendingRemoval(null);
    setNotice('');
  };
  const load = async () => {
    try { setCollections(await api('/api/collections')); setError(''); }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not load collections.'); }
    finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, []);
  useEffect(() => {
    onSelectionChange?.(Boolean(current) || (loading && Boolean(selectedId)));
  }, [current?.id, loading, selectedId, onSelectionChange]);
  useEffect(() => {
    if (!cardMenuId) return;
    const closeOutside = (event: PointerEvent) => { if (!(event.target as Element).closest('[data-collection-menu]')) setCardMenuId(null); };
    const closeEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') setCardMenuId(null); };
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('keydown', closeEscape);
    return () => { document.removeEventListener('pointerdown', closeOutside); document.removeEventListener('keydown', closeEscape); };
  }, [cardMenuId]);

  useEffect(() => {
    const update = () => setSelectedId(new URLSearchParams(location.search).get('collection'));
    window.addEventListener('popstate', update);
    return () => window.removeEventListener('popstate', update);
  }, []);
  const create = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true); setError('');
    try {
      const created: Collection = await api('/api/collections', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, description: '' }) });
      setCollections(previous => [created, ...previous]);
      setName(''); setCreating(false); updateUrl(created.id);
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not create collection.'); }
    finally { setBusy(false); }
  };
  const edit = async (event: React.FormEvent) => {
    event.preventDefault();
    const target = editTarget ?? current;
    if (!target) return;
    setBusy(true); setError('');
    try {
      const updated: Collection = await api(`/api/collections/${target.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, description }) });
      setCollections(previous => previous.map(collection => collection.id === updated.id ? updated : collection));
      setEditing(false); setEditTarget(null);
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not edit collection.'); }
    finally { setBusy(false); }
  };
  const removeCollection = async (target: Collection | undefined = current) => {
    if (!target) return;
    setBusy(true); setError('');
    try {
      await api(`/api/collections/${target.id}`, { method: 'DELETE' });
      setCollections(previous => previous.filter(collection => collection.id !== target.id));
      if (current?.id === target.id) updateUrl(null);
      setPendingCollectionDeletion(null);
      setCardMenuId(null);
      setNotice('');
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not remove collection.'); }
    finally { setBusy(false); }
  };
  const toggle = async (item: Title) => {
    if (!current) return;
    setBusy(true); setError('');
    try {
      const updated: Collection = await api(`/api/collections/${current.id}/items/${item.id}`, { method: current.items.includes(item.id) ? 'DELETE' : 'PUT' });
      setCollections(previous => previous.map(collection => collection.id === updated.id ? updated : collection));
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not update collection.'); }
    finally { setBusy(false); }
  };
  const share = async (target: Collection) => {
    try { const url = new URL(location.href); url.searchParams.set('collection', target.id); url.searchParams.set('explore', '1'); await navigator.clipboard.writeText(url.href); setNotice('Link copied.'); }
    catch { setNotice('Copy the link from your browser’s address bar to share this collection.'); }
  };
  return <section className="mb-14" aria-label="Collections">
    {current ? <>
      <button type="button" onClick={() => updateUrl(null)} className="shelf-action mb-6 inline-flex items-center gap-2 px-3 py-2 text-base font-bold"><Chevron direction="back" /> {mode === 'manage' ? 'My Library' : 'Explore collections'}</button>
      <div className="flex items-start justify-between gap-4"><div className="min-w-0"><h2 className="break-words text-4xl font-black tracking-[-0.05em]">{current.name}</h2>{current.description && <p className="mt-3 max-w-2xl whitespace-pre-wrap break-words text-sm leading-6 text-[#eeeeee]/75">{current.description}</p>}</div>{mode === 'manage' && <div data-collection-menu className="relative shrink-0"><button type="button" aria-label={`Options for ${current.name}`} aria-expanded={cardMenuId === current.id} onClick={() => setCardMenuId(cardMenuId === current.id ? null : current.id)} className="grid size-11 place-items-center text-2xl leading-none hover:text-[#cdf100]">⋯</button>{cardMenuId === current.id && <div className="collection-actions-menu absolute right-0 top-full z-30 mt-1 w-48 rounded-xl border border-[#eeeeee]/25 p-1 shadow-xl"><button type="button" onClick={() => { setPendingCollectionDeletion(current); setCardMenuId(null); }} className="block w-full rounded-lg px-3 py-2 text-left text-sm font-bold hover:bg-[#003339]">Delete collection</button><button type="button" onClick={() => { setEditTarget(current); setName(current.name); setDescription(current.description); setEditing(true); setCardMenuId(null); }} className="block w-full rounded-lg px-3 py-2 text-left text-sm font-bold hover:bg-[#003339]">Edit collection</button><button type="button" onClick={() => { setCardMenuId(null); void share(current); }} className="block w-full rounded-lg px-3 py-2 text-left text-sm font-bold hover:bg-[#003339]">Copy link</button></div>}</div>}</div>
      {editing && editTarget?.id === current.id && <form onSubmit={edit} className="popup-surface mt-6 grid gap-4 rounded-2xl border border-[#eeeeee]/25 p-5 sm:p-6"><label className="text-sm font-bold">Collection name<input autoFocus required maxLength={60} value={name} onChange={event => setName(event.target.value)} className="mt-2 block w-full rounded-xl border border-[#eeeeee]/25 px-3 py-3 font-normal" /></label><div className="flex gap-3"><button disabled={busy} className="action-primary px-5 py-3 text-xs font-black">Save changes</button><button type="button" onClick={() => { setEditing(false); setEditTarget(null); }} className="shelf-action px-5 py-3 text-xs font-bold">Cancel</button></div></form>}
      {notice && <p role="status" className="mt-4 text-sm font-bold">{notice}</p>}
      {adding && <div className="mt-6 glass-panel border border-[#eeeeee]/25 bg-[#003339] p-5 sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-3"><h3 className="text-xl font-black">Add titles</h3><label className="pill-control flex h-10 w-full max-w-[260px] items-center gap-2 rounded-full border border-[#eeeeee]/30 bg-transparent px-4 text-[#eeeeee]"><svg aria-hidden="true" viewBox="0 0 24 24" className="size-[17px] shrink-0 fill-none stroke-current stroke-2"><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></svg><input type="search" aria-label="Find a title for this collection" value={titleQuery} onChange={event => setTitleQuery(event.target.value)} className="min-w-0 flex-1 bg-transparent text-sm outline-none" placeholder="Find a movie or series" /></label></div>
        <div role="group" aria-label="Choose titles from" className="mt-4 flex flex-wrap gap-2">{(['All', 'From library', 'Recently watched'] as const).map(source => <button key={source} type="button" aria-pressed={addSource === source} onClick={() => setAddSource(source)} className="border border-[#eeeeee]/25 px-4 py-2 text-xs font-bold">{source}</button>)}</div>
        <div className="mt-4 divide-y divide-[#eeeeee]/20 border-t border-[#eeeeee]/20">
          {titles.filter(item => item.title.toLowerCase().includes(titleQuery.trim().toLowerCase()) && (addSource === 'All' || (addSource === 'From library' ? libraryIds.includes(item.id) : recentIds.includes(item.id)))).map(item => <div key={item.id} className="flex items-center justify-between gap-3 py-3"><p className="min-w-0 font-bold">{item.title}</p><button disabled={busy} onClick={() => void toggle(item)} aria-label={current.items.includes(item.id) ? `Remove ${item.title} from collection` : `Add ${item.title} to collection`} aria-pressed={current.items.includes(item.id)} className="inline-flex size-10 shrink-0 items-center justify-center border-0 bg-transparent text-xs font-bold text-[#eeeeee] hover:text-[#cdf100]">{current.items.includes(item.id) ? '✓' : <Plus />}</button></div>)}
        </div>
        <div className="mt-5 flex justify-end"><button type="button" onClick={() => setAdding(false)} className="action-primary px-5 py-2 text-sm font-bold">Done</button></div>
      </div>}
      <h3 className="mb-4 mt-8 text-xl font-black">In this collection</h3>
      <div className="flex flex-wrap gap-5">{selectedTitles.map(item => <article key={item.id} className="group relative w-[calc((100vw-60px)/2)] max-w-[190px] shrink-0">
        <div className="poster-slot relative aspect-square overflow-hidden rounded-xl">{posterImages[item.id] ? <Artwork cover={posterImages[item.id]} className="absolute inset-0 size-full transition-transform duration-500 group-hover:scale-105" /> : <span aria-hidden="true" className="absolute inset-0 grid place-items-center text-4xl text-[#eeeeee]/50">▶</span>}</div>
        <h4 className="mt-3 font-bold tracking-tight"><button onClick={() => onOpenTitle(item)} aria-label={`View ${item.title}`} className="block w-full truncate rounded-xl text-left before:absolute before:inset-0 before:rounded-xl focus-visible:before:ring-2 focus-visible:before:ring-[#cdf100]">{item.title}</button></h4>
        <p className="mt-1 text-xs text-[#eeeeee]/75">{formatTitleMetadata(item)}</p>
        {mode === 'manage' && <button type="button" disabled={busy} onClick={() => setPendingRemoval(item)} aria-label={`Remove ${item.title} from collection`} className="absolute right-2 top-2 z-10 grid size-8 place-items-center text-2xl font-light leading-none text-[#eeeeee] drop-shadow-[0_1px_3px_#202020] hover:text-[#cdf100]">×</button>}
      </article>)}
      {mode === 'manage' && !adding && <button type="button" onClick={() => setAdding(true)} className="flex w-[calc((100vw-60px)/2)] max-w-[190px] shrink-0 flex-col items-center justify-center gap-1 self-start rounded-xl border border-dashed border-[#eeeeee]/40 text-sm font-bold hover:border-[#cdf100] hover:text-[#cdf100] aspect-square"><span aria-hidden="true" className="text-5xl font-light leading-none text-[#cdf100]">+</span>Add titles</button>}
      {mode === 'explore' && !selectedTitles.length && <p className="w-full rounded-2xl border border-dashed border-[#eeeeee]/30 p-6 text-sm text-[#eeeeee]/75">No titles yet.</p>}
      </div>
      {pendingRemoval && <div role="dialog" aria-modal="true" aria-label="Remove from collection" className="fixed inset-0 z-50 grid place-items-center bg-[#202020]/80 p-5" onKeyDown={event => { if (event.key === 'Escape') setPendingRemoval(null); }}><div className="popup-surface w-full max-w-md rounded-2xl border border-[#eeeeee]/25 p-6 shadow-2xl"><h3 className="text-xl font-bold">Do you want to remove this {pendingRemoval.category === 'Series' ? 'series' : 'movie'} from the collection?</h3><p className="mt-2 text-sm text-[#eeeeee]/75">{pendingRemoval.title}</p><div className="mt-6 flex justify-end gap-3"><button type="button" onClick={() => setPendingRemoval(null)} className="shelf-action px-4 py-2 text-sm font-bold">Cancel</button><button type="button" disabled={busy} onClick={async () => { const item = pendingRemoval; await toggle(item); setPendingRemoval(null); }} className="action-primary px-4 py-2 text-sm font-bold">Remove</button></div></div></div>}

    </> : <>
      <div className="mb-5">{mode === 'manage' && <h2 className="mt-1 text-2xl font-black">Collections</h2>}</div>
      {selectedId && !loading && <p role="status" className="mb-4 text-sm">Collection not found in this view.</p>}
      {creating && <form onSubmit={create} className="mb-6 grid gap-4 glass-panel rounded-2xl border border-[#eeeeee]/25 bg-[#003339] p-5 sm:p-6"><label className="text-sm font-bold">Collection name<input autoFocus required maxLength={60} value={name} onChange={event => setName(event.target.value)} placeholder="e.g. Christmas movies" className="mt-2 block w-full rounded-xl border border-[#eeeeee]/25 px-3 py-3 font-normal" /></label><div className="flex gap-3"><button disabled={busy} className="action-primary px-5 py-3 text-xs font-black disabled:opacity-50">{busy ? 'Creating…' : 'Create'}</button><button type="button" onClick={() => setCreating(false)} className="shelf-action px-5 py-3 text-xs font-bold">Cancel</button></div></form>}
      {loading ? <p className="text-sm text-[#eeeeee]/75">Loading collections…</p> : <div className="grid max-w-[960px] grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
        {visibleCollections.map(collection => <button key={collection.id} type="button" onClick={() => updateUrl(collection.id)} className="glass-panel flex min-h-24 min-w-0 items-center justify-between gap-3 rounded-2xl border px-5 py-4 text-left"><strong className="min-w-0 break-words text-xl font-bold">{collection.name}</strong><Chevron /></button>)}
        {mode === 'manage' && !creating && <button type="button" onClick={() => { setCreating(true); setError(''); }} className="flex min-h-24 items-center justify-between gap-3 rounded-2xl border border-dashed border-[#eeeeee]/40 px-5 py-4 text-left text-xl font-bold hover:border-[#cdf100]"><span>{'Create collection'}</span><span aria-hidden="true" className="text-4xl font-light leading-none text-[#cdf100]">+</span></button>}
        {mode === 'explore' && visibleCollections.length === 0 && !error && <p className="col-span-full rounded-2xl border border-dashed border-[#eeeeee]/25 p-8 text-sm text-[#eeeeee]/75">{query.trim() ? 'No collections match your search.' : 'No collections to explore yet.'}</p>}
      </div>}
    </>}
    {pendingCollectionDeletion && <div role="dialog" aria-modal="true" aria-label="Remove collection" className="fixed inset-0 z-50 grid place-items-center bg-[#202020]/80 p-5"><div className="popup-surface w-full max-w-md rounded-2xl border border-[#eeeeee]/25 p-6 shadow-2xl"><h3 className="text-xl font-bold">Remove {pendingCollectionDeletion.name}?</h3><p className="mt-2 text-sm text-[#eeeeee]/75">This will remove the collection and its title list.</p><div className="mt-6 flex justify-end gap-3"><button type="button" onClick={() => setPendingCollectionDeletion(null)} className="shelf-action px-4 py-2 text-sm font-bold">Cancel</button><button type="button" disabled={busy} onClick={() => void removeCollection(pendingCollectionDeletion)} className="action-primary px-4 py-2 text-sm font-bold">Remove</button></div></div></div>}
    {!current && notice && <p role="status" className="mt-4 text-sm font-bold">{notice}</p>}
    {error && <p role="alert" className="mt-4 border border-[#cdf100]/55 bg-[#003339] p-4 text-sm text-[#eeeeee]">{error}</p>}
  </section>;
}
