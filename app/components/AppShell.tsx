'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BrandLogo } from './BrandLogo';
import { IconFolder, IconHelp, IconHome } from './BuktiIcons';
import { ThemeToggle } from './ThemeToggle';
import styles from './AppShell.module.css';

interface AppShellProps {
  children: React.ReactNode;
  activeNav?: 'beranda' | 'kasus' | 'bantuan';
  mobileBadge?: string;
  sessionTitle?: string;
  sessionSubtitle?: string;
}

export function AppShell({
  children,
  activeNav,
  mobileBadge,
  sessionTitle = 'Pelapor Anonim',
  sessionSubtitle = 'Sesi lokal · Tanpa login',
}: AppShellProps) {
  const pathname = usePathname();
  const [latestCaseHref, setLatestCaseHref] = useState('/kasus/baru');

  useEffect(() => {
    try {
      const saved = window.sessionStorage.getItem('buktitagih_latest_case_url');
      if (saved && saved.startsWith('/')) {
        setLatestCaseHref(saved);
      }
    } catch {
      // Ignore storage access errors
    }
  }, [pathname]);

  const resolvedNav =
    activeNav ||
    (pathname.startsWith('/bantuan')
      ? 'bantuan'
      : pathname.startsWith('/cases') || pathname.startsWith('/kasus')
        ? 'kasus'
        : 'beranda');

  const navItems = [
    {
      key: 'beranda' as const,
      label: 'Beranda',
      href: '/',
      icon: <IconHome size={19} />,
    },
    {
      key: 'kasus' as const,
      label: 'Kasus',
      href: resolvedNav === 'kasus' ? '/kasus/baru' : latestCaseHref,
      icon: <IconFolder size={19} />,
    },
    {
      key: 'bantuan' as const,
      label: 'Bantuan',
      href: '/bantuan',
      icon: <IconHelp size={19} />,
    },
  ];

  return (
    <div className={styles.shell}>
      <aside className={`${styles.sidebar} noPrint`} aria-label="Navigasi samping">
        <div className={styles.sidebarTop}>
          <div className={styles.sidebarBrand}>
            <Link href="/" className="brandLockup" aria-label="Beranda BuktiTagih AI">
              <BrandLogo variant="full" size={34} />
            </Link>
          </div>

          <nav className={styles.navList} aria-label="Menu utama">
            {navItems.map((item) => {
              const isActive = resolvedNav === item.key;
              return (
                <Link
                  key={item.key}
                  href={item.href}
                  className={`${styles.navLink} ${isActive ? styles.navLinkActive : ''}`}
                  aria-current={isActive ? 'page' : undefined}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className={styles.sidebarFooter}>
          <div className={styles.sessionMeta}>
            <span className={styles.sessionName}>{sessionTitle}</span>
            <span className={styles.sessionSub}>{sessionSubtitle}</span>
          </div>
          <ThemeToggle />
        </div>
      </aside>

      <div className={styles.contentArea}>
        <header className={`${styles.mobileHeader} noPrint`}>
          <Link href="/" className="brandLockup" aria-label="Beranda BuktiTagih AI">
            <BrandLogo variant="full" size={30} />
          </Link>
          <div className={styles.mobileHeaderRight}>
            {mobileBadge && <span className={styles.mobilePill}>{mobileBadge}</span>}
            <ThemeToggle />
          </div>
        </header>

        <main className={styles.mainContainer}>{children}</main>

        <nav className={`${styles.mobileBottomNav} noPrint`} aria-label="Navigasi bawah">
          {navItems.map((item) => {
            const isActive = resolvedNav === item.key;
            return (
              <Link
                key={item.key}
                href={item.href}
                className={`${styles.bottomTab} ${isActive ? styles.bottomTabActive : ''}`}
                aria-current={isActive ? 'page' : undefined}
              >
                {item.icon}
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
