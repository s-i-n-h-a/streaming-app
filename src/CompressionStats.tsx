import { useEffect, useState } from 'react';

type Stats = {
  originalBytes: number;
  originalAverageBitrate: number;
  renditions: { profile: string; bytes: number; averageBitrate: number; reductionPercent: number }[];
};

const number = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 });
const size = (bytes: number) => bytes >= 1000000 ? `${number.format(bytes / 1000000)} MB` : `${number.format(bytes / 1000)} kB`;
const bitrate = (bps: number) => bps >= 1000000 ? `${number.format(bps / 1000000)} Mb/s` : `${number.format(bps / 1000)} kb/s`;
const profileNames: Record<string, string> = { best: 'Best quality', 'save-data': 'Data saver' };

function sizeChange(percent: number) {
  if (percent === 0) return 'Same size';
  return `${number.format(Math.abs(percent))}% ${percent > 0 ? 'smaller' : 'larger'}`;
}

export default function CompressionStats({ id }: { id: string }) {
  const [open, setOpen] = useState(false);
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!open) return;
    const request = new AbortController();
    fetch(`/api/stats/${encodeURIComponent(id)}`, { signal: request.signal })
      .then(response => {
        if (!response.ok) throw new Error('Compression stats are unavailable.');
        return response.json();
      })
      .then(data => { setStats(data); setError(false); })
      .catch(() => { if (!request.signal.aborted) setError(true); });
    return () => request.abort();
  }, [id, open]);

  return (
    <details className="mt-8 rounded-xl border border-[#eeeeee]/25 px-4 sm:px-6" onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary className="cursor-pointer py-4 font-bold">Compression stats</summary>
      {error ? <p className="pb-4 text-sm" role="status">Compression stats are unavailable for this title.</p> :
        stats ? (
          <div className="overflow-x-auto pb-5">
            <table className="w-full text-left text-sm">
              <caption className="pb-3 text-left text-xs text-[#eeeeee]/75">HLS sizes include the streamed segments. Average bitrate is based on size and playback duration.</caption>
              <thead className="border-b border-[#eeeeee]/25">
                <tr>{['Version', 'Size', 'Avg. bitrate', 'Size change'].map(label => <th key={label} scope="col" className="py-2 pr-3 font-semibold">{label}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-[#eeeeee]/15">
                <tr>
                  <th scope="row" className="py-2 pr-3 text-left font-semibold">Original</th>
                  <td className="whitespace-nowrap py-2 pr-3">{size(stats.originalBytes)}</td>
                  <td className="whitespace-nowrap py-2 pr-3">{bitrate(stats.originalAverageBitrate)}</td>
                  <td className="py-2 pr-3">—</td>
                </tr>
                {stats.renditions.map(rendition => (
                  <tr key={rendition.profile}>
                    <th scope="row" className="py-2 pr-3 text-left font-semibold">{profileNames[rendition.profile] ?? rendition.profile}</th>
                    <td className="whitespace-nowrap py-2 pr-3">{size(rendition.bytes)}</td>
                    <td className="whitespace-nowrap py-2 pr-3">{bitrate(rendition.averageBitrate)}</td>
                    <td className="whitespace-nowrap py-2 pr-3">{sizeChange(rendition.reductionPercent)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : open && <p className="pb-4 text-sm" role="status">Loading compression stats…</p>}
    </details>
  );
}
