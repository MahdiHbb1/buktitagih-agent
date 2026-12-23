'use client';

import { useEffect, useRef, useState } from 'react';
import {
  IconArrowLeft,
  IconArrowRight,
  IconCheck,
  IconFileImage,
  IconFileText,
  IconHitlGate,
  IconShieldSeal,
  IconUpload,
} from './BuktiIcons';
import { BrandLogo } from './BrandLogo';
import styles from './FirstVisitGuide.module.css';

interface FirstVisitGuideProps {
  open: boolean;
  onFinish: () => void;
}

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

const slides = [
  {
    eyebrow: 'SELAMAT DATANG',
    title: 'Bukti rapi. Langkah lebih tenang.',
    body: 'BuktiTagih membantumu menyusun bukti dan menyiapkan langkah pengaduan, tanpa kehilangan kendali.',
    visual: 'welcome',
  },
  {
    eyebrow: '01 · PILIH BUKTI',
    title: 'Pilih beberapa foto sekaligus',
    body: 'Ambil foto percakapan, catatan telepon, atau berkas lain dari ponselmu. Tidak perlu mengunggah satu per satu.',
    visual: 'evidence',
  },
  {
    eyebrow: '02 · PERIKSA RANGKUMAN',
    title: 'Susun ceritanya jadi jelas',
    body: 'Kami bantu merapikan urutan kejadian dan menyiapkan draf. Periksa kembali agar sesuai dengan yang kamu alami.',
    visual: 'timeline',
  },
  {
    eyebrow: '03 · KAMU YANG MEMUTUSKAN',
    title: 'Kendali tetap di tanganmu',
    body: 'Periksa dan sensor data pribadi. Tidak ada draf yang diteruskan tanpa persetujuanmu.',
    visual: 'approval',
  },
] as const;

export function FirstVisitGuide({ open, onFinish }: FirstVisitGuideProps) {
  const [activeSlide, setActiveSlide] = useState(0);
  const touchStartX = useRef<number | null>(null);
  const dialogRef = useRef<HTMLElement | null>(null);
  const onFinishRef = useRef(onFinish);

  useEffect(() => {
    onFinishRef.current = onFinish;
  }, [onFinish]);

  useEffect(() => {
    if (!open) return;
    setActiveSlide(0);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusedBeforeOpen = document.activeElement;
    const previouslyFocused =
      focusedBeforeOpen instanceof HTMLElement && focusedBeforeOpen !== document.body
        ? focusedBeforeOpen
        : null;

    const focusTimer = window.setTimeout(() => {
      const dialog = dialogRef.current;
      if (!dialog) return;
      const firstFocusable = dialog.querySelector<HTMLElement>(FOCUSABLE_SELECTOR);
      (firstFocusable ?? dialog).focus();
    }, 0);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;

      if (event.key === 'Escape') {
        event.preventDefault();
        onFinishRef.current();
        return;
      }
      if (event.key === 'ArrowRight') {
        event.preventDefault();
        setActiveSlide((current) => Math.min(slides.length - 1, current + 1));
        return;
      }
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        setActiveSlide((current) => Math.max(0, current - 1));
        return;
      }
      if (event.key !== 'Tab') return;

      const dialog = dialogRef.current;
      if (!dialog) return;
      const focusables = Array.from(
        dialog.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
      ).filter((element) => element.getClientRects().length > 0);
      if (focusables.length === 0) {
        event.preventDefault();
        dialog.focus();
        return;
      }

      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement;
      if (event.shiftKey) {
        if (active === first || !dialog.contains(active)) {
          event.preventDefault();
          last.focus();
        }
      } else if (active === last || !dialog.contains(active)) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
      previouslyFocused?.focus({ preventScroll: true });
    };
  }, [open]);

  if (!open) return null;

  const slide = slides[activeSlide];
  const goToSlide = (direction: -1 | 1) => {
    setActiveSlide((current) => Math.max(0, Math.min(slides.length - 1, current + direction)));
  };

  return (
    <div
      className={styles.backdrop}
      onTouchStart={(event) => {
        touchStartX.current = event.changedTouches[0]?.clientX ?? null;
      }}
      onTouchEnd={(event) => {
        const startX = touchStartX.current;
        const endX = event.changedTouches[0]?.clientX;
        touchStartX.current = null;
        if (startX === null || endX === undefined) return;
        const delta = endX - startX;
        if (Math.abs(delta) > 55) goToSlide(delta < 0 ? 1 : -1);
      }}
    >
      <section
        ref={dialogRef}
        className={styles.screen}
        role="dialog"
        aria-modal="true"
        aria-labelledby="guide-title"
        aria-describedby="guide-description"
        tabIndex={-1}
      >
        <header className={styles.topBar}>
          <div className={styles.brandLockup}>
            <BrandLogo variant="icon" size={34} />
            <span>BuktiTagih <b>AI</b></span>
          </div>
          <button type="button" className={styles.skipButton} onClick={onFinish}>Lewati</button>
        </header>

        <div className={styles.content} key={slide.visual}>
          <div className={styles.copy}>
            <span className={styles.eyebrow}>{slide.eyebrow}</span>
            <h1 id="guide-title" className={styles.title}>{slide.title}</h1>
            <p id="guide-description" className={styles.body}>{slide.body}</p>
            {activeSlide === 0 && (
              <div className={styles.welcomeNote}>
                <IconShieldSeal size={17} />
                <span>Privasi dan keputusan tetap milikmu</span>
              </div>
            )}
          </div>

          <div className={`${styles.visual} ${styles[slide.visual]}`} aria-hidden="true">
            <div className={styles.visualGlow} />
            <div className={styles.visualOrbit} />
            {slide.visual === 'welcome' && (
              <>
                <div className={`${styles.paperCard} ${styles.paperBack}`}><span /><span /><span /></div>
                <div className={`${styles.paperCard} ${styles.paperFront}`}>
                  <span className={styles.paperTop}><IconFileText size={18} /> Ringkasan bukti</span>
                  <span className={styles.paperLine} /><span className={styles.paperLineShort} />
                  <span className={styles.paperRule} />
                  <span className={styles.paperLine} /><span className={styles.paperLineShort} />
                </div>
                <div className={styles.floatingSeal}><IconShieldSeal size={29} /></div>
                <span className={styles.visualCaption}>AMAN · TERATUR · DALAM KENDALIMU</span>
              </>
            )}
            {slide.visual === 'evidence' && (
              <div className={styles.photoStack}>
                <div className={`${styles.photoTile} ${styles.photoOne}`}><span className={styles.photoGlyph}><IconFileImage size={25} /></span><b>Chat penagihan</b><IconCheck size={16} /></div>
                <div className={`${styles.photoTile} ${styles.photoTwo}`}><span className={styles.photoGlyph}><IconFileImage size={25} /></span><b>Riwayat telepon</b><IconCheck size={16} /></div>
                <div className={`${styles.photoTile} ${styles.photoThree}`}><span className={styles.photoGlyph}><IconUpload size={24} /></span><b>+ bukti lainnya</b></div>
                <span className={styles.multiSelectBadge}>PILIH BERSAMAAN</span>
              </div>
            )}
            {slide.visual === 'timeline' && (
              <div className={styles.timelineCard}>
                <div className={styles.timelineHeading}><IconFileText size={18} /><span>Urutan kejadian</span><i /></div>
                <div className={styles.timelineItem}><span className={styles.timelineDot} /><div><b>Pagi · 09.12</b><span>Pesan masuk</span></div></div>
                <div className={styles.timelineItem}><span className={styles.timelineDot} /><div><b>Siang · 13.40</b><span>Panggilan diterima</span></div></div>
                <div className={styles.timelineItem}><span className={styles.timelineDotLast} /><div><b>Sore · 16.05</b><span>Bukti tersusun rapi</span></div></div>
                <span className={styles.timelineFooter}><IconCheck size={15} /> Siap kamu periksa</span>
              </div>
            )}
            {slide.visual === 'approval' && (
              <div className={styles.approvalCard}>
                <div className={styles.approvalShield}><IconShieldSeal size={35} /></div>
                <b>Periksa sebelum melanjutkan</b>
                <span className={styles.approvalRow}><IconCheck size={16} /> Fakta sudah sesuai</span>
                <span className={styles.approvalRow}><IconCheck size={16} /> Data pribadi terlindungi</span>
                <span className={styles.approvalButton}><IconHitlGate size={16} /> Persetujuanmu diperlukan</span>
              </div>
            )}
          </div>
        </div>

        <footer className={styles.bottomBar}>
          <div className={styles.progressArea}>
            <span className={styles.progressLabel}>{String(activeSlide + 1).padStart(2, '0')} <i>/</i> {String(slides.length).padStart(2, '0')}</span>
            <div className={styles.progressTrack} aria-label={`Slide ${activeSlide + 1} dari ${slides.length}`}>
              {slides.map((item, index) => (
                <span key={item.eyebrow} className={index <= activeSlide ? styles.progressActive : ''} />
              ))}
            </div>
            <span className={styles.progressHint}>
              <IconArrowLeft size={13} />
              <span className={styles.hintMobile}>Geser layar ke samping</span>
              <span className={styles.hintDesktop}>Gunakan tombol panah</span>
              <IconArrowRight size={13} />
            </span>
          </div>
          <div className={styles.actions}>
            <button
              type="button"
              className={styles.prevButton}
              onClick={() => goToSlide(-1)}
              disabled={activeSlide === 0}
            >
              <IconArrowLeft size={17} /> Sebelumnya
            </button>
            {activeSlide < slides.length - 1 ? (
              <button type="button" className={styles.nextButton} onClick={() => goToSlide(1)}>
                Berikutnya <IconArrowRight size={18} />
              </button>
            ) : (
              <button type="button" className={styles.nextButton} onClick={onFinish}>
                Buka aplikasi <IconCheck size={18} />
              </button>
            )}
          </div>
        </footer>
      </section>
    </div>
  );
}
