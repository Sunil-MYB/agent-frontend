'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

export default function SupportIndex() {
  const router = useRouter();
  useEffect(() => { router.replace('/support/dashboard'); }, [router]);
  return <main className="min-h-screen grid place-items-center text-zinc-400">Opening the workspace…</main>;
}
