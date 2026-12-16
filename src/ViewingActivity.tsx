import { useState } from 'react';
import { collectionHeaders } from './collectionIdentity';
import { collectPrototypeData } from './dataExport';
import type { Account } from './Accounts';
import type { ActivityEntry } from './activity';

type Props = { account?: Account | null; activity: ActivityEntry[]; onClear: () => void; titleIds: string[]; preferences: Record<string, boolean> };


export default function ViewingActivity({ account, activity, onClear, titleIds, preferences }: Props) {
  const [expanded, setExpanded] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const exportData = async () => {
    setBusy(true); setError(''); setMessage('');
    try {
      const data = await collectPrototypeData({ storage: localStorage, request: fetch, collectionHeaders: collectionHeaders(), activity, titleIds, preferences, account });
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
      const link = document.createElement('a');
      link.href = url; link.download = 'my-streaming-data.json';
      document.body.appendChild(link); link.click(); link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setMessage('Your data has been downloaded.');
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not download your data.'); }
    finally { setBusy(false); }
  };

  return <section className="glass-panel border border-[#eeeeee]/25 bg-[#003339] p-6">
    <h2 className="text-xl font-black">Your data & viewing activity</h2>
    <div className="mt-5 divide-y divide-[#eeeeee]/20 border-y border-[#eeeeee]/20">
      <div className="flex flex-wrap items-center justify-between gap-4 py-4"><div><p className="text-sm font-bold">Viewing activity</p><p className="mt-1 text-xs text-[#eeeeee]/75">{account ? 'Titles played while signed in.' : 'Titles played in this browser.'}</p></div><button type="button" onClick={() => setExpanded(!expanded)} aria-expanded={expanded} className="border border-[#eeeeee]/25 px-4 py-2 text-xs font-bold">{expanded ? 'Hide' : 'View activity'}</button></div>
      {expanded && <div className="py-4">{activity.length ? <><ul className="divide-y divide-[#eeeeee]/20">{activity.map(entry => <li key={`${entry.id}-${entry.episode ?? ''}`} className="flex flex-wrap items-center justify-between gap-2 py-3"><div><p className="text-sm font-bold">{entry.title}{entry.episode !== null ? ` · Episode ${entry.episode}` : ''}</p><p className="mt-1 text-xs text-[#eeeeee]/75">{entry.category} · {entry.genre}</p></div><time dateTime={entry.playedAt} className="text-xs text-[#eeeeee]/75">{new Date(entry.playedAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</time></li>)}</ul>{confirmClear ? <div className="mt-4 flex flex-wrap items-center gap-3 text-xs"><span>Clear viewing activity?</span><button type="button" onClick={() => { onClear(); setConfirmClear(false); }} className="font-bold underline">Clear</button><button type="button" onClick={() => setConfirmClear(false)} className="font-bold underline">Cancel</button></div> : <button type="button" onClick={() => setConfirmClear(true)} className="mt-4 text-xs font-bold underline">Clear activity</button>}</> : <p className="text-sm text-[#eeeeee]/75">No viewing activity yet.</p>}</div>}
      <div className="flex flex-wrap items-center justify-between gap-4 py-4"><div><p className="text-sm font-bold">Download my data</p><p className="mt-1 text-xs leading-5 text-[#eeeeee]/75">{account ? 'Save a copy of your account data and activity.' : 'Save a copy of your local profile, saved titles and activity.'}</p></div><button type="button" disabled={busy} onClick={() => void exportData()} className="border border-[#eeeeee]/25 px-4 py-2 text-xs font-bold disabled:opacity-50">{busy ? 'Preparing…' : 'Download'}</button></div>
    </div>
    {message && <p role="status" className="mt-4 text-xs font-bold">{message}</p>}{error && <p role="alert" className="mt-4 text-xs text-[#eeeeee]">{error}</p>}
  </section>;
}
