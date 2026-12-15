export default function Plus({ onLime = false }: { onLime?: boolean }) {
  return <span aria-hidden="true" className={`inline-flex h-6 w-6 shrink-0 items-center justify-center text-3xl font-light leading-none ${onLime ? 'text-[#202020]' : 'text-[#cdf100]'}`}>+</span>;
}
