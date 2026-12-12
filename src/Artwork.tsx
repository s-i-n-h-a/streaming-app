import { useEffect, useState } from 'react';

export type Cover = string | {
  low: string;
  standard: string;
} | {
  sheet: string;
  columns: number;
  rows: number;
  width: number;
  height: number;
  frame: number;
};

type NetworkInfo = EventTarget & { saveData?: boolean; effectiveType?: string; downlink?: number };

function connection(): NetworkInfo | undefined {
  return (navigator as Navigator & { connection?: NetworkInfo }).connection;
}

function lowBandwidth() {
  const info = connection();
  return Boolean(info?.saveData || ['slow-2g', '2g', '3g'].includes(info?.effectiveType ?? '') ||
    (typeof info?.downlink === 'number' && info.downlink > 0 && info.downlink < 1.5));
}

export default function Artwork({ cover, className }: { cover: Cover; className: string }) {
  const [low, setLow] = useState(lowBandwidth);
  useEffect(() => {
    const info = connection();
    const update = () => setLow(lowBandwidth());
    info?.addEventListener('change', update);
    update();
    return () => info?.removeEventListener('change', update);
  }, []);
  if (typeof cover === 'string') return <img src={cover} alt="" className={`${className} object-cover`} />;
  if ('low' in cover) return <img src={low ? cover.low : cover.standard} alt="" className={`${className} object-cover`} />;

  const column = cover.frame % cover.columns;
  const row = Math.floor(cover.frame / cover.columns);
  const x = cover.columns > 1 ? 100 * column / (cover.columns - 1) : 0;
  const y = cover.rows > 1 ? 100 * row / (cover.rows - 1) : 0;
  return (
    <span aria-hidden="true" className={`${className} block overflow-hidden`} style={{ containerType: 'size' }}>
      <span className="absolute left-1/2 top-1/2 block -translate-x-1/2 -translate-y-1/2" style={{
        width: `max(100cqw, ${100 * cover.width / cover.height}cqh)`,
        aspectRatio: `${cover.width} / ${cover.height}`,
        backgroundImage: `url("${cover.sheet}")`,
        backgroundSize: `${cover.columns * 100}% ${cover.rows * 100}%`,
        backgroundPosition: `${x}% ${y}%`,
      }} />
    </span>
  );
}
