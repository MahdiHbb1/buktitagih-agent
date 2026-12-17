'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { AppShell } from '../components/AppShell';

export default function KasusIndexRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    try {
      const savedUrl = window.sessionStorage.getItem('buktitagih_latest_case_url');
      if (savedUrl && savedUrl.startsWith('/cases/')) {
        router.replace(savedUrl);
        return;
      }
    } catch {
      // Ignore storage errors
    }
    router.replace('/kasus/baru');
  }, [router]);

  return (
    <AppShell activeNav="kasus">
      <p style={{ color: 'var(--text-secondary)', fontSize: '0.94rem' }}>
        Membuka ruang kasus...
      </p>
    </AppShell>
  );
}
