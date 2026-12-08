'use client';

import { useEffect, useState } from 'react';
import { IconMoon, IconSun } from './BuktiIcons';

export function ThemeToggle() {
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const active = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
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
      {mounted && theme === 'dark' ? <IconSun size={18} /> : <IconMoon size={18} />}
      <span>{mounted ? (theme === 'dark' ? 'Mode Terang' : 'Mode Gelap') : 'Tema'}</span>
    </button>
  );
}
