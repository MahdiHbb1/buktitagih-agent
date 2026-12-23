'use client';

import { useEffect } from 'react';
import { BrandLogo } from './BrandLogo';
import styles from './LaunchSplash.module.css';

export function LaunchSplash() {
  useEffect(() => {
    if (document.documentElement.dataset.launchSplash !== 'pending') return;

    const dismissTimer = window.setTimeout(() => {
      document.documentElement.dataset.launchSplash = 'leaving';
      window.setTimeout(() => {
        delete document.documentElement.dataset.launchSplash;
      }, 320);
    }, 780);

    return () => window.clearTimeout(dismissTimer);
  }, []);

  return (
    <div className={styles.splash} role="status" aria-label="Membuka BuktiTagih AI">
      <div className={styles.glow} />
      <div className={styles.brand}>
        <span className={styles.logoFrame}><BrandLogo variant="icon" size={56} /></span>
        <span className={styles.wordmark}>BuktiTagih <span>AI</span></span>
      </div>
      <p className={styles.tagline}>Bukti rapi. Langkah lebih tenang.</p>
      <div className={styles.loading} aria-hidden="true"><span /><span /><span /></div>
      <span className={styles.footer}>ASISTEN PENGADUAN DIGITAL</span>
    </div>
  );
}
