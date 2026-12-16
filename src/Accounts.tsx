import type { ActivityEntry } from './activity';

export type Account = { id: string; name: string };
export type ViewerData = {
  library: string[];
  positions: Record<string, { time: number; duration: number }>;
  activity: ActivityEntry[];
};

export async function accountRequest<T>(path: string, method = 'GET', body?: object, account?: Account): Promise<T> {
  const response = await fetch(path, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(account ? { 'X-Floppy-Account': account.id } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    keepalive: Boolean(account && method === 'PUT'),
  });
  if (response.status === 204) return undefined as T;
  const result = await response.json();
  if (!response.ok) throw new Error(result.error ?? 'Could not reach your account.');
  return result;
}
