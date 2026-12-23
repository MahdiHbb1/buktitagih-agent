'use client';

import { useEffect, useState } from 'react';
import { BrandLogo } from './BrandLogo';
import { FirstVisitGuide } from './FirstVisitGuide';
import styles from './LaunchSplash.module.css';

export function LaunchSplash() {
  const [showSplash, setShowSplash] = useState(true);
  const [guideOpen, setGuideOpen] = useState(false);

  useEffect(() => {
    if (document.documentElement.dataset.launchSplash !== 'pending') return;

    let hasSeenGuide = false;
    try {
      hasSeenGuide =
        window.localStorage.getItem('buktitagih_pwa_guide_seen') === 'true' ||
        window.localStorage.getItem('buktitagih_guide_seen') === 'true';
    } catch {
      // Show the guide if browser storage is unavailable.
    }

    let removeAttributeTimer = 0;
    const dismissTimer = window.setTimeout(() => {
      document.documentElement.dataset.launchSplash = 'leaving';
      setShowSplash(false);
      if (!hasSeenGuide) setGuideOpen(true);
      removeAttributeTimer = window.setTimeout(() => {
        delete document.documentElement.dataset.launchSplash;
      }, 320);
    }, hasSeenGuide ? 780 : 950);

    return () => {
      window.clearTimeout(dismissTimer);
      if (removeAttributeTimer) window.clearTimeout(removeAttributeTimer);
    };
  }, []);

  const finishGuide = () => {
    try {
      window.localStorage.setItem('buktitagih_pwa_guide_seen', 'true');
      window.localStorage.setItem('buktitagih_guide_seen', 'true');
    } catch {
      // The guide can still be dismissed when storage is unavailable.
    }
    document.documentElement.dataset.launchSplash = 'leaving';
    setGuideOpen(false);
    setShowSplash(false);
    window.setTimeout(() => {
      delete document.documentElement.dataset.launchSplash;
    }, 320);
  };

  return (
    <>
      {showSplash && (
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
      )}
      <FirstVisitGuide open={guideOpen} onFinish={finishGuide} />
    </>
  );
}
