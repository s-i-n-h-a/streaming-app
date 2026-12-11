import Switch from './Switch';
import { useEffect, useState } from 'react';
import { collectionHeaders } from './collectionIdentity';

export default function CollectionPrivacy() {
  const [isPublic, setIsPublic] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      try {
        const response = await fetch('/api/collections/privacy', { headers: collectionHeaders(), signal: controller.signal });
        if (!response.ok) throw new Error('Could not load collection privacy.');
        const result = await response.json();
        if (!controller.signal.aborted) setIsPublic(result.public);
      } catch (err) { if (!controller.signal.aborted) setError(err instanceof Error ? err.message : 'Could not load collection privacy.'); }
    };
    void load();
    return () => controller.abort();
  }, []);
  const change = async () => {
    if (isPublic === null) return;
    setBusy(true); setError('');
    try {
      const response = await fetch('/api/collections/privacy', { method: 'PUT', headers: collectionHeaders({ 'Content-Type': 'application/json' }), body: JSON.stringify({ public: !isPublic }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not update collection privacy.');
      setIsPublic(result.public);
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not update collection privacy.'); }
    finally { setBusy(false); }
  };
  return <div className="glass-panel border border-[#eeeeee]/25 bg-[#003339] p-6"><h2 className="text-xl font-black">Collections</h2><div className="mt-5 flex items-center justify-between gap-4"><div><p className="text-sm font-bold">Public collections</p><p className="mt-1 text-xs leading-5 text-[#eeeeee]/75">Let others discover collections created in this browser.</p></div><Switch label="Public collections" checked={isPublic === true} disabled={busy || isPublic === null} onChange={() => void change()} /></div>{error && <p role="alert" className="mt-3 text-xs text-[#eeeeee]">{error}</p>}</div>;
}
