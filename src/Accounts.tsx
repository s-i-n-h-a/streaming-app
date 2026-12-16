import { useState } from 'react';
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

export function SignIn({ account, onChange }: { account: Account | null; onChange: (account: Account | null) => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    try {
      const current = await accountRequest<{ account: Account }>('/api/account/login', 'POST', {
        username: values.get('username'), password: values.get('password'),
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
      <p>Signed in as <strong>{account.name}</strong>{account.username && <span className="block text-xs text-[#eeeeee]/75">@{account.username}</span>}</p>
      <button type="button" className="action-secondary justify-self-start px-4 py-2" onClick={() => void signOut()} disabled={busy}>Sign out of Floppy</button>
    </> : <form className="grid gap-3" onSubmit={event => void submit(event)}>
      <p>Not logged in</p>
      <label className="grid gap-1">Username<input name="username" autoComplete="username" required maxLength={32} className="rounded-lg border p-2" /></label>
      <label className="grid gap-1">Password<input name="password" type="password" autoComplete="current-password" required maxLength={128} className="rounded-lg border p-2" /></label>
      <button className="action-primary justify-self-start px-4 py-2" disabled={busy}>Sign in</button>
    </form>}
    {error && <p role="alert">{error}</p>}
  </section>;
}
