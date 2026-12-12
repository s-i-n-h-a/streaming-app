import Chevron from './Chevron';
import Artwork from './Artwork';
import type { Cover } from './Artwork';
import { collectionHeaders } from './collectionIdentity';
import { useEffect, useRef, useState } from 'react';

type Title = { id: string; title: string; category: string; genre: string; shade: string };
type Collection = { id: string; name: string; description: string; createdAt: string; items: string[]; isMine: boolean; ownerKnown: boolean };
type Props = { titles: Title[]; posterImages: Record<string, Cover>; onOpenTitle: (item: Title) => void; mode?: 'manage' | 'explore'; query?: string; onSelectionChange?: (open: boolean) => void };

async function api(path: string, init?: RequestInit) {
  const response = await fetch(path, { ...init, headers: collectionHeaders(init?.headers) });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'Could not load collections. Check that the Python server is running.');
  return data;
}

export default function Collections({ titles, posterImages, onOpenTitle, mode = 'manage', query = '', onSelectionChange }: Props) {
  const [collections, setCollections] = useState<Collection[]>([]);
  const [selectedId, setSelectedId] = useState(() => new URLSearchParams(location.search).get('collection'));
  const [creating, setCreating] = useState(false);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [titleQuery, setTitleQuery] = useState('');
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
    setDeleting(false);
    setMenuOpen(false);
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
    if (!menuOpen) return;
    const closeOutside = (event: PointerEvent) => { if (!menuRef.current?.contains(event.target as Node)) setMenuOpen(false); };
    const closeEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') setMenuOpen(false); };
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('keydown', closeEscape);
    return () => { document.removeEventListener('pointerdown', closeOutside); document.removeEventListener('keydown', closeEscape); };
  }, [menuOpen]);

  useEffect(() => {
    const update = () => setSelectedId(new URLSearchParams(location.search).get('collection'));
    window.addEventListener('popstate', update);
    return () => window.removeEventListener('popstate', update);
  }, []);
  const create = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true); setError('');
    try {
      const created: Collection = await api('/api/collections', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, description }) });
      setCollections(previous => [created, ...previous]);
      setName(''); setDescription(''); setCreating(false); updateUrl(created.id);
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not create collection.'); }
    finally { setBusy(false); }
  };
  const edit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!current) return;
    setBusy(true); setError('');
    try {
      const updated: Collection = await api(`/api/collections/${current.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, description }) });
      setCollections(previous => previous.map(collection => collection.id === updated.id ? updated : collection));
      setEditing(false);
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not edit collection.'); }
    finally { setBusy(false); }
  };
  const removeCollection = async () => {
    if (!current) return;
    setBusy(true); setError('');
    try {
      await api(`/api/collections/${current.id}`, { method: 'DELETE' });
      setCollections(previous => previous.filter(collection => collection.id !== current.id));
      updateUrl(null);
      setNotice('Collection removed.');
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
  const share = async () => {
    try { const url = new URL(location.href); url.searchParams.set('explore', '1'); await navigator.clipboard.writeText(url.href); setNotice('Link copied.'); }
    catch { setNotice('Copy the link from your browser’s address bar to share this collection.'); }
  };
  return <section className="mb-14" aria-label="Collections">
    {current ? <>
      <button type="button" onClick={() => updateUrl(null)} className="mb-6 flex items-center gap-2 text-sm font-bold text-[#eeeeee]/75 hover:text-[#cdf100]"><Chevron direction="back" /> {mode === 'manage' ? 'My Library' : 'Explore collections'}</button>
      <div className="flex flex-wrap items-start justify-between gap-5">
        <div className="min-w-0 flex-1"><h1 className="break-words text-4xl font-black tracking-[-0.05em]">{current.name}</h1>{current.description && <p className="mt-3 max-w-2xl whitespace-pre-wrap break-words text-sm leading-6 text-[#eeeeee]/75">{current.description}</p>}</div>
        <div className="flex shrink-0 items-center gap-3">
          {mode === 'manage' && <button onClick={() => setAdding(!adding)} className="action-primary px-5 py-3 text-xs font-black">{adding ? 'Done adding' : '+ Add titles'}</button>}
          <div className="relative" ref={menuRef}>
            <button type="button" aria-label="Collection options" aria-expanded={menuOpen} aria-controls="collection-options" onClick={() => setMenuOpen(!menuOpen)} className="grid h-11 w-11 place-items-center rounded-full border border-[#eeeeee]/40 bg-[#003339] text-xl font-black leading-none shadow-lg hover:border-[#cdf100]">⋯</button>
            {menuOpen && <div id="collection-options" className="absolute right-0 top-full z-20 mt-2 w-52 glass-panel border border-[#eeeeee]/25 bg-[#003339] p-1 text-[#eeeeee] shadow-xl">
              {mode === 'manage' && <>
                <button onClick={() => { setName(current.name); setDescription(current.description); setEditing(true); setDeleting(false); setMenuOpen(false); }} className="block w-full rounded-none px-3 py-3 text-left text-sm font-bold hover:bg-[#003339]">Edit</button>
                <button onClick={() => { setDeleting(true); setEditing(false); setMenuOpen(false); }} className="block w-full rounded-none px-3 py-3 text-left text-sm font-bold hover:bg-[#003339]">Remove collection</button>
              </>}
              <button onClick={() => { setMenuOpen(false); void share(); }} className="block w-full rounded-none px-3 py-3 text-left text-sm font-bold hover:bg-[#003339]">Copy collection link</button>
            </div>}
          </div>
        </div>
      </div>
      {editing && <form onSubmit={edit} className="mt-6 grid gap-4 glass-panel border border-[#eeeeee]/25 bg-[#003339] p-5 sm:p-6"><label className="text-sm font-bold">Collection name<input autoFocus required maxLength={60} value={name} onChange={event => setName(event.target.value)} className="mt-2 block w-full rounded-md border border-[#eeeeee]/25 px-3 py-3 font-normal" /></label><label className="text-sm font-bold">Description <span className="font-normal text-[#eeeeee]/75">(optional)</span><textarea maxLength={200} value={description} onChange={event => setDescription(event.target.value)} className="mt-2 block min-h-20 w-full rounded-md border border-[#eeeeee]/25 px-3 py-3 font-normal" /></label><div className="flex gap-3"><button disabled={busy} className="border border-[#eeeeee]/25 bg-[#003339] px-5 py-3 text-xs font-bold text-[#eeeeee] disabled:opacity-50">Save changes</button><button type="button" onClick={() => setEditing(false)} className="border border-[#eeeeee]/25 px-5 py-3 text-xs font-bold">Cancel</button></div></form>}
      {deleting && <div className="mt-6 glass-panel border border-[#eeeeee]/25 bg-[#003339] p-5"><p className="font-bold">Remove this collection?</p><div className="mt-4 flex gap-3"><button disabled={busy} onClick={() => void removeCollection()} className="border border-[#eeeeee]/25 bg-[#003339] px-5 py-3 text-xs font-bold text-[#eeeeee] disabled:opacity-50">Remove</button><button onClick={() => setDeleting(false)} className="border border-[#eeeeee]/25 px-5 py-3 text-xs font-bold">Cancel</button></div></div>}
      {notice && <p role="status" className="mt-4 text-sm font-bold">{notice}</p>}
      {adding && <div className="mt-6 glass-panel border border-[#eeeeee]/25 bg-[#003339] p-5 sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-3"><div><h3 className="text-xl font-black">Add titles</h3><p className="mt-1 text-xs text-[#eeeeee]/75">Choose movies, series or podcasts for this collection.</p></div><label className="text-xs font-bold">Search <input value={titleQuery} onChange={event => setTitleQuery(event.target.value)} className="ml-2 rounded-md border border-[#eeeeee] px-3 py-2 text-sm" placeholder="Title or genre" /></label></div>
        <div className="mt-4 divide-y divide-[#eeeeee]/20 border-t border-[#eeeeee]/20">
          {titles.filter(item => `${item.title} ${item.genre} ${item.category}`.toLowerCase().includes(titleQuery.toLowerCase())).map(item => <div key={item.id} className="flex items-center justify-between gap-3 py-3"><div className="min-w-0"><p className="font-bold">{item.title}</p><p className="text-xs text-[#eeeeee]/75">{item.category} · {item.genre}</p></div><button disabled={busy} onClick={() => void toggle(item)} className={`shrink-0 border border-[#eeeeee]/25 px-4 py-2 text-xs font-bold ${current.items.includes(item.id) ? 'bg-[#003339] text-[#eeeeee]' : 'bg-[#003339] text-[#eeeeee]'}`}>{current.items.includes(item.id) ? 'Added ✓' : '+ Add'}</button></div>)}
        </div>
      </div>}
      <h3 className="mb-4 mt-8 text-xl font-black">In this collection</h3>
      {selectedTitles.length ? <div className="flex flex-wrap gap-5">{selectedTitles.map(item => <article key={item.id} className="glass-panel w-[calc((100vw-60px)/2)] max-w-[190px] shrink-0 border border-[#eeeeee]/25 bg-[#003339]"><button onClick={() => onOpenTitle(item)} className="block w-full text-left"><span className="poster-slot relative block aspect-square overflow-hidden">{posterImages[item.id] && <Artwork cover={posterImages[item.id]} className="absolute inset-0 size-full" />}</span><span className="block p-4"><strong className="block">{item.title}</strong><span className="mt-1 block text-xs text-[#eeeeee]/75">{item.category} · {item.genre}</span></span></button>{mode === 'manage' && <button disabled={busy} onClick={() => void toggle(item)} className="mx-3 mb-3 px-2 py-1 text-xs font-bold underline">Remove</button>}</article>)}</div> : <p className="border border-dashed border-[#eeeeee]/25 p-8 text-sm text-[#eeeeee]/75">No titles yet. Choose “Add titles” to start your collection.</p>}
    </> : <>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4"><div>{mode === 'manage' && <h2 className="mt-1 text-2xl font-black">Collections</h2>}</div>{mode === 'manage' && <button onClick={() => { setCreating(!creating); setError(''); }} className="px-3 py-2 text-xs font-bold text-[#eeeeee]/75 hover:bg-[#003339] hover:text-[#eeeeee]">{creating ? 'Cancel' : 'Create collection'}</button>}</div>
      {selectedId && !loading && <p role="status" className="mb-4 text-sm">Collection not found in this view.</p>}
      {creating && <form onSubmit={create} className="mb-6 grid gap-4 glass-panel border border-[#eeeeee]/25 bg-[#003339] p-5 sm:p-6"><label className="text-sm font-bold">Collection name<input autoFocus required maxLength={60} value={name} onChange={event => setName(event.target.value)} placeholder="e.g. Christmas movies" className="mt-2 block w-full rounded-md border border-[#eeeeee]/25 px-3 py-3 font-normal" /></label><label className="text-sm font-bold">Description <span className="font-normal text-[#eeeeee]/75">(optional)</span><textarea maxLength={200} value={description} onChange={event => setDescription(event.target.value)} placeholder="What makes this collection special?" className="mt-2 block min-h-20 w-full rounded-md border border-[#eeeeee]/25 px-3 py-3 font-normal" /></label><div><button disabled={busy} className="border border-[#eeeeee]/25 bg-[#003339] px-5 py-3 text-xs font-black text-[#eeeeee] disabled:opacity-50">{busy ? 'Creating…' : 'Create collection'}</button></div></form>}
      {loading ? <p className="text-sm text-[#eeeeee]/75">Loading collections…</p> : visibleCollections.length ? <div className="grid max-w-[960px] grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">{visibleCollections.map(collection => { const items = collection.items.map(id => titles.find(item => item.id === id)).filter((item): item is Title => Boolean(item)); const cover = items.find(item => item.category === 'Film') ?? items[0]; return <button key={collection.id} onClick={() => updateUrl(collection.id)} className="group flex min-w-0 items-stretch overflow-hidden rounded-none glass-panel border border-[#eeeeee]/25 bg-[#003339] text-left hover:bg-[#003339]"><span aria-hidden="true" className="poster-slot relative h-16 w-16 shrink-0 overflow-hidden rounded-none">{cover && posterImages[cover.id] && <Artwork cover={posterImages[cover.id]} className="absolute inset-0 size-full" />}</span><span className="flex min-w-0 flex-1 flex-col justify-center px-3 py-2"><strong className="block break-words text-sm font-black text-[#ecffb6]">{collection.name}</strong>{collection.description && <span className="mt-1 block truncate text-xs text-[#eeeeee]/75">{collection.description}</span>}</span></button>})}</div> : !error && <div className="border border-dashed border-[#eeeeee]/25 p-8 text-sm text-[#eeeeee]/75">{mode === 'explore' ? (query.trim() ? 'No collections match your search.' : 'No collections to explore yet.') : 'No collections yet. Create the first one and start adding titles.'}</div>}
    </>}
    {!current && notice && <p role="status" className="mt-4 text-sm font-bold">{notice}</p>}
    {error && <p role="alert" className="mt-4 border border-[#cdf100]/55 bg-[#003339] p-4 text-sm text-[#eeeeee]">{error}</p>}
  </section>;
}
