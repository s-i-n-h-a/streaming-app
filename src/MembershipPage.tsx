import Chevron from './Chevron';
import { useEffect, useState } from 'react';

export type Plan = 'Basic' | 'Standard' | 'Family';
export const planPrices: Record<Plan, string | null> = { Basic: null, Standard: null, Family: '€17.99' };
const plans: { name: Plan; benefits: string[] }[] = [
  { name: 'Basic', benefits: ['1 simultaneous stream', 'Standard video quality'] },
  { name: 'Standard', benefits: ['2 simultaneous streams', 'HD video quality'] },
  { name: 'Family', benefits: ['4 simultaneous streams', 'Up to 1080p video and stereo audio', 'Up to 5 family profiles'] },
];

export default function MembershipPage({ plan, onSelect, onBack }: { plan: Plan; onSelect: (plan: Plan) => void; onBack: () => void }) {
  const [payment, setPayment] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('prototype-payment-method') || 'null');
      if (saved && typeof saved.brand === 'string' && /^\d{4}$/.test(saved.lastFour)) return { brand: saved.brand, lastFour: saved.lastFour };
    } catch { /* Use the example payment method. */ }
    return { brand: 'Visa', lastFour: '4821' };
  });
  const [editing, setEditing] = useState(false);
  const [brand, setBrand] = useState(payment.brand);
  const [lastFour, setLastFour] = useState(payment.lastFour);
  useEffect(() => {
    try { localStorage.setItem('prototype-payment-method', JSON.stringify(payment)); } catch { /* Storage may be unavailable. */ }
  }, [payment]);
  return <section className="account-page mx-auto max-w-[1320px] px-5 py-7 sm:px-8 lg:py-9">
    <button onClick={onBack} className="shelf-action mb-6 inline-flex items-center gap-2 px-3 py-2 text-base font-bold"><Chevron direction="back" /> Back to account</button>
    <h1 className="text-4xl font-black tracking-[-0.05em]">Membership</h1>
    <div className="mt-8 grid gap-6 lg:grid-cols-2">
      <div className="glass-panel border border-[#eeeeee]/25 bg-[#003339] p-6"><h2 className="text-xl font-black">Your plan</h2><p className="mt-4 text-2xl font-black text-[#ecffb6]">{plan}</p><p className="mt-2 text-sm text-[#eeeeee]/75">{planPrices[plan] ? `${planPrices[plan]} / month` : 'Price not set'}</p></div>
      <div className="glass-panel border border-[#eeeeee]/25 bg-[#003339] p-6"><h2 className="text-xl font-black">Billing & payment</h2><dl className="mt-4 space-y-3 text-sm"><div className="flex justify-between gap-4"><dt className="text-[#eeeeee]/75">Payment method</dt><dd className="font-bold">{payment.brand} ending in {payment.lastFour}</dd></div><div className="flex justify-between gap-4"><dt className="text-[#eeeeee]/75">Billing</dt><dd className="font-bold">Monthly</dd></div></dl>{editing ? <form onSubmit={event => { event.preventDefault(); setPayment({ brand, lastFour }); setEditing(false); }} className="mt-5 grid gap-3"><label className="text-xs font-bold">Card type<select value={brand} onChange={event => setBrand(event.target.value)} className="mt-1 block w-full rounded-md glass-panel border border-[#eeeeee]/25 bg-[#003339] px-3 py-2 text-sm"><option>Visa</option><option>Mastercard</option><option>Other</option></select></label><label className="text-xs font-bold">Last four digits<input required pattern="[0-9]{4}" inputMode="numeric" maxLength={4} value={lastFour} onChange={event => setLastFour(event.target.value)} className="mt-1 block w-full rounded-md border border-[#eeeeee]/25 px-3 py-2 text-sm" /></label><div className="flex gap-3"><button className="border border-[#eeeeee]/25 bg-[#003339] px-4 py-2 text-xs font-bold text-[#eeeeee]">Save</button><button type="button" onClick={() => { setBrand(payment.brand); setLastFour(payment.lastFour); setEditing(false); }} className="border border-[#eeeeee]/25 px-4 py-2 text-xs font-bold">Cancel</button></div></form> : <button onClick={() => setEditing(true)} className="mt-4 text-xs font-bold underline">Edit payment method</button>}<p className="mt-4 text-xs text-[#eeeeee]/75">Example payment details; no real payment method is changed.</p></div>
    </div>
    <h2 className="mb-4 mt-10 text-2xl font-black">Choose a plan</h2>
    <div className="grid gap-4 md:grid-cols-3">{plans.map(option => <article key={option.name} aria-current={option.name === plan ? 'true' : undefined} className="plan-option flex flex-col border border-[#eeeeee]/25 bg-[#003339] p-6"><h3 className="text-xl font-black">{option.name}</h3><p className="mt-2 text-sm">{planPrices[option.name] ? `${planPrices[option.name]} / month` : 'Price not set'}</p><ul className="mt-4 flex-1 space-y-2 text-sm">{option.benefits.map(benefit => <li key={benefit}>✓ {benefit}</li>)}</ul><button onClick={() => onSelect(option.name)} disabled={option.name === plan} className={`mt-6 border px-4 py-3 text-xs font-bold disabled:opacity-60 ${option.name === plan ? 'border-[#eeeeee] text-[#eeeeee]' : 'border-[#eeeeee]/25 bg-[#003339] text-[#eeeeee]'}`}>{option.name === plan ? 'Current plan' : `Choose ${option.name}`}</button></article>)}</div>
    <p className="mt-4 text-xs text-[#eeeeee]/75">Plan choices are examples in this prototype; no payment is processed.</p>
  </section>;
}
