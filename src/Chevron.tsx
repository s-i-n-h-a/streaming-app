type Props = { direction?: 'forward' | 'back' | 'down' | 'up'; className?: string };

export default function Chevron({ direction = 'forward', className = '' }: Props) {
  const rotation = direction === 'back' ? 'rotate-180' : direction === 'down' ? 'rotate-90' : direction === 'up' ? '-rotate-90' : '';
  return <span aria-hidden="true" className={`inline-flex h-6 w-6 shrink-0 items-center justify-center self-center text-3xl font-light leading-none text-[#cdf100] ${rotation} ${className}`}>›</span>;
}
