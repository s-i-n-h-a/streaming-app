type Props = { checked: boolean; onChange: (value: boolean) => void; label: string; disabled?: boolean; dark?: boolean };

export default function Switch({ checked, onChange, label, disabled = false, dark = false }: Props) {
  return <button type="button" role="switch" aria-label={label} aria-checked={checked} disabled={disabled} onClick={() => onChange(!checked)} className={`app-switch${checked ? ' is-on' : ''}`}><span aria-hidden="true" className="app-switch-thumb" /></button>;
}
