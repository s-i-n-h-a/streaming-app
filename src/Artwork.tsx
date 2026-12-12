export type Cover = string | {
  sheet: string;
  columns: number;
  rows: number;
  width: number;
  height: number;
  frame: number;
};

export default function Artwork({ cover, className }: { cover: Cover; className: string }) {
  if (typeof cover === 'string') return <img src={cover} alt="" className={`${className} object-cover`} />;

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
