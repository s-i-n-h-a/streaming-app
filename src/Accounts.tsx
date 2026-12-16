import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import type { ActivityEntry } from './activity';

export type Account = { id: string; name: string; username?: string; picture?: string | null };
export type ViewerData = {
  family?: { name: string; child: boolean }[];
  library: string[];
  positions: Record<string, { time: number; duration: number }>;
  activity: ActivityEntry[];
  preferences?: { autoplay?: boolean; autoCaptions?: boolean; marketing?: boolean };
};

export async function accountRequest<T>(path: string, method = 'GET', body?: object, account?: Account): Promise<T> {
  const response = await fetch(path, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(account ? { 'X-Floppy-Account': account.id } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    keepalive: Boolean(account && method === 'PUT' && path.startsWith('/api/viewer/')),
  });
  if (response.status === 204) return undefined as T;
  const result = await response.json();
  if (!response.ok) throw new Error(result.error ?? 'Could not reach your account.');
  return result;
}

export function SignIn({ account, onChange, initialMode = 'sign-in', onModeChange }: { account: Account | null; onChange: (account: Account | null) => Promise<void>; initialMode?: 'sign-in' | 'sign-up'; onModeChange?: (mode: 'sign-in' | 'sign-up') => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [mode, setMode] = useState<'sign-in' | 'sign-up'>(initialMode);

  useEffect(() => setMode(initialMode), [initialMode]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    try {
      const current = await accountRequest<{ account: Account }>(mode === 'sign-up' ? '/api/account/register' : '/api/account/login', 'POST', {
        username: values.get('username'), password: values.get('password'),
        ...(mode === 'sign-up' ? { name: values.get('name') } : {}),
      });
      await onChange(current.account);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Could not sign in.');
    } finally { setBusy(false); }
  }

  async function signOut() {
    setBusy(true);
    setError('');
    try {
      await accountRequest('/api/account/logout', 'POST');
      await onChange(null);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Could not sign out.');
    } finally { setBusy(false); }
  }

  return <section className="mt-4 grid gap-3 text-sm" aria-label="Floppy sign-in">
    {account ? <>
      <p>Signed in as <strong>{account.name}</strong></p>
      <button type="button" className="action-secondary justify-self-start px-4 py-2" onClick={() => void signOut()} disabled={busy}>Sign out of Floppy</button>
    </> : <>
      <form className="grid gap-3" onSubmit={event => void submit(event)}>
        {mode === 'sign-up' && <label className="grid gap-1">Display name<input name="name" autoComplete="name" required maxLength={40} className="rounded-lg border p-2" /></label>}
        <label className="grid gap-1">Username<input name="username" autoComplete="username" required minLength={3} maxLength={32} pattern="[a-zA-Z0-9][a-zA-Z0-9_-]{2,31}" title="Use 3–32 letters, digits, underscores or hyphens." className="rounded-lg border p-2" /></label>
        <label className="grid gap-1">Password<input name="password" type="password" autoComplete={mode === 'sign-up' ? 'new-password' : 'current-password'} required maxLength={128} className="rounded-lg border p-2" /></label>
        <button className="action-primary justify-self-start px-4 py-2" disabled={busy}>{busy ? 'Please wait…' : mode === 'sign-up' ? 'Create account' : 'Sign in'}</button>
      </form>
      <p>{mode === 'sign-up' ? 'Already have an account?' : 'New to Floppy?'}{' '}
        <button type="button" className="font-bold underline" onClick={() => { const nextMode = mode === 'sign-up' ? 'sign-in' : 'sign-up'; setMode(nextMode); onModeChange?.(nextMode); setError(''); }}>
          {mode === 'sign-up' ? 'Sign in' : 'Sign up'}
        </button>
      </p>
    </>}
    {error && <p role="alert">{error}</p>}
  </section>;
}
