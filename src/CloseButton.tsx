export default function CloseButton({ label, onClick, autoFocus = false }: {
  label: string;
  onClick: () => void;
  autoFocus?: boolean;
}) {
  return <button type="button" className="close-button grid size-10 shrink-0 place-items-center" aria-label={label} onClick={onClick} autoFocus={autoFocus}>
    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="m6 6 12 12M18 6 6 18" /></svg>
  </button>;
}
