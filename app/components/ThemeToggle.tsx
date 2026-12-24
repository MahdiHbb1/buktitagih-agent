'use client';

import { useEffect, useState } from 'react';
import { IconMoon, IconSun } from './BuktiIcons';

export function ThemeToggle() {
  const [theme, setTheme] = useState<'light' | 'dark'>('dark');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const active = document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
    setTheme(active);
    setMounted(true);
  }, []);

  const handleToggle = () => {
    const next = theme === 'light' ? 'dark' : 'light';
    setTheme(next);
    document.documentElement.setAttribute('data-theme', next);
    try {
      window.localStorage.setItem('buktitagih_theme', next);
    } catch {
      // Ignore storage failures in restricted contexts
    }
  };

  return (
    <button
      type="button"
      className="themeToggleBtn"
      onClick={handleToggle}
      aria-pressed={theme === 'dark'}
      aria-label={theme === 'dark' ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
    >
      <span key={mounted ? theme : 'initial'} className="themeToggleIcon" aria-hidden="true">
        {mounted && theme === 'dark' ? <IconSun size={19} /> : <IconMoon size={19} />}
      </span>
    </button>
  );
}
