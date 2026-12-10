export const BACKEND = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:8000';

export type Join = { room: string; token: string; url: string };

export async function startDemo(body: { name: string; email: string; company: string; interest: string }): Promise<Join> {
  const r = await fetch(`${BACKEND}/api/session`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(await r.text());
  return r.json();
}

export async function joinToken(room: string, role: string, name: string): Promise<Join> {
  const q = new URLSearchParams({ room, role, name });
  const r = await fetch(`${BACKEND}/api/token?${q}`);
  if (!r.ok) throw new Error(await r.text());
  return r.json();
}
