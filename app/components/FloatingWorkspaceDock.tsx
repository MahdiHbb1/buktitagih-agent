'use client';

import { useEffect, useRef, useState } from 'react';
import { IconArrowRight, IconChevronDown, IconLoader } from './BuktiIcons';
import styles from './FloatingWorkspaceDock.module.css';

interface FloatingWorkspaceDockProps {
  visible: boolean;
  loading?: boolean;
  loadingText?: string;
  scrollTargetId?: string;
  scrollLabel?: string;
  primaryLabel?: string;
  primaryDisabled?: boolean;
  onPrimaryAction?: () => void;
}

export function FloatingWorkspaceDock({
  visible,
  loading = false,
  loadingText,
  scrollTargetId,
  scrollLabel,
  primaryLabel,
  primaryDisabled = false,
  onPrimaryAction,
}: FloatingWorkspaceDockProps) {
  const [shouldShow, setShouldShow] = useState(false);
  const dockRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const blurIfFocusedInside = () => {
      const el = dockRef.current;
      const active = document.activeElement;
      if (el && active instanceof HTMLElement && el.contains(active)) {
        active.blur();
      }
    };

    if (!visible) {
      blurIfFocusedInside();
      setShouldShow(false);
      return;
    }

    const computeVisibility = () => {
      const scrollHeight = document.documentElement.scrollHeight;
      const isScrollable = scrollHeight > window.innerHeight + 120;
      const isNearBottom = window.innerHeight + window.scrollY >= scrollHeight - 160;
      const nextShow = isScrollable && !isNearBottom;
      if (!nextShow) {
        blurIfFocusedInside();
      }
      setShouldShow(nextShow);
    };

    computeVisibility();
    const delayed = window.setTimeout(computeVisibility, 240);

    window.addEventListener('scroll', computeVisibility, { passive: true });
    window.addEventListener('resize', computeVisibility, { passive: true });

    const observer = new MutationObserver(computeVisibility);
    observer.observe(document.body, { childList: true, subtree: true });

    return () => {
      window.clearTimeout(delayed);
      window.removeEventListener('scroll', computeVisibility);
      window.removeEventListener('resize', computeVisibility);
      observer.disconnect();
    };
  }, [visible, loading, primaryLabel, scrollLabel, scrollTargetId]);

  const handleScrollDown = () => {
    if (scrollTargetId) {
      const el = document.getElementById(scrollTargetId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
    }
    window.scrollTo({
      top: document.documentElement.scrollHeight,
      behavior: 'smooth',
    });
  };

  if (!visible || (!scrollLabel && !primaryLabel)) {
    return null;
  }

  const hasDualActions = Boolean(scrollLabel && primaryLabel && onPrimaryAction);

  return (
    <div
      ref={dockRef}
      className={`${styles.dockWrap} ${shouldShow ? styles.dockVisible : styles.dockHidden} noPrint`}
      role="region"
      aria-label="Pintasan navigasi cepat"
      aria-hidden={!shouldShow}
    >
      <div className={styles.dockCapsule}>
        {hasDualActions ? (
          <>
            <button
              type="button"
              className={styles.scrollBtn}
              onClick={handleScrollDown}
              aria-label={scrollLabel || 'Gulir ke bawah'}
              title={scrollLabel || 'Gulir ke bawah'}
              tabIndex={shouldShow ? 0 : -1}
            >
              <IconChevronDown size={17} />
              <span className={styles.scrollBtnLabel}>{scrollLabel}</span>
            </button>
            <span className={styles.divider} aria-hidden="true" />
            <button
              type="button"
              className={styles.primaryBtn}
              disabled={primaryDisabled}
              onClick={onPrimaryAction}
              tabIndex={shouldShow ? 0 : -1}
            >
              <span>{primaryLabel}</span>
              <IconArrowRight size={16} />
            </button>
          </>
        ) : (
          <button
            type="button"
            className={styles.singleScrollBtn}
            onClick={handleScrollDown}
            tabIndex={shouldShow ? 0 : -1}
          >
            {loading && <IconLoader size={15} className="spinIcon" />}
            <span>{loading && loadingText ? `${loadingText} · ${scrollLabel}` : scrollLabel}</span>
            <IconChevronDown size={16} />
          </button>
        )}
      </div>
    </div>
  );
}
