export const BACKEND = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:8000';

export type Join = { room: string; token: string; url: string };

export type StartBody = {
  name: string;
  email: string;
  company: string;
  interest: string;
  product_url: string;
  product_username: string;
  product_password: string;
};

export async function startDemo(body: StartBody): Promise<Join> {
  let r: Response;
  try {
    r = await fetch(`${BACKEND}/api/session`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error('Cannot reach the MetaMate server. Is the backend running?');
  }
  if (!r.ok) {
    let msg = 'Could not start the demo. Please try again.';
    try {
      const j = await r.json();
      if (typeof j.detail === 'string') msg = j.detail;
    } catch {}
    throw new Error(msg);
  }
  return r.json();
}

export async function joinToken(room: string, role: string, name: string): Promise<Join> {
  const q = new URLSearchParams({ room, role, name });
  const r = await fetch(`${BACKEND}/api/token?${q}`);
  if (!r.ok) throw new Error(await r.text());
  return r.json();
}
