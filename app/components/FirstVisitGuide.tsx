'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  IconCheck,
  IconShieldSeal,
} from './BuktiIcons';
import { BrandLogo } from './BrandLogo';
import { FirstVisitIllustration } from './FirstVisitIllustration';
import styles from './FirstVisitGuide.module.css';

interface FirstVisitGuideProps {
  open: boolean;
  onFinish: () => void;
}

const slides = [
  {
    eyebrow: 'SELAMAT DATANG',
    titleMain: 'Bukti rapi.',
    titleItalic: 'Langkah lebih tenang.',
    body: 'Vaultmark membantu merapikan bukti dan menyiapkan rangkuman pengaduan. Anda bisa mulai tanpa membuat akun.',
    visual: 'welcome',
  },
  {
    eyebrow: '01 / KUMPULKAN BUKTI',
    titleMain: 'Unggah beberapa foto',
    titleItalic: 'sekaligus.',
    body: 'Pilih 3 sampai 10 foto atau berkas sekaligus. Tambahkan tangkapan layar percakapan atau catatan panggilan yang membantu menjelaskan kejadian.',
    visual: 'evidence',
  },
  {
    eyebrow: '02 / BACA RANGKUMAN',
    titleMain: 'Urutan kejadian',
    titleItalic: 'lebih jelas.',
    body: 'Kami bantu menyusun cerita dari bukti yang dipilih. Periksa lagi rangkumannya agar sesuai dengan yang Anda alami.',
    visual: 'timeline',
  },
  {
    eyebrow: '03 / KENDALI DI TANGAN ANDA',
    titleMain: 'Anda yang menentukan',
    titleItalic: 'langkah berikutnya.',
    body: 'Periksa dan lindungi data pribadi. Tidak ada yang diteruskan sebelum Anda menyetujui langkah berikutnya.',
    visual: 'approval',
  },
] as const;

export function FirstVisitGuide({ open, onFinish }: FirstVisitGuideProps) {
  const [activeSlide, setActiveSlide] = useState(0);
  const dialogRef = useRef<HTMLElement | null>(null);
  const touchStartX = useRef<number | null>(null);
  const ignoreClickRef = useRef(false);

  const goToSlide = useCallback((direction: -1 | 1) => {
    setActiveSlide((current) => Math.max(0, Math.min(slides.length - 1, current + direction)));
  }, []);

  useEffect(() => {
    if (!open) return;
    setActiveSlide(0);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusTimer = window.setTimeout(() => {
      dialogRef.current?.focus();
    }, 30);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onFinish();
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        goToSlide(1);
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        goToSlide(-1);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, goToSlide, onFinish]);

  if (!open) return null;

  const slide = slides[activeSlide];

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
        if (Math.abs(delta) > 50) {
          ignoreClickRef.current = true;
          goToSlide(delta < 0 ? 1 : -1);
          window.setTimeout(() => {
            ignoreClickRef.current = false;
          }, 0);
        }
      }}
    >
      <section
        ref={dialogRef}
        tabIndex={-1}
        className={styles.screen}
        role="dialog"
        aria-modal="true"
        aria-labelledby="guide-title"
        aria-describedby="guide-description"
        onClick={(event) => {
          if (ignoreClickRef.current) {
            ignoreClickRef.current = false;
            return;
          }
          if (event.target instanceof Element && event.target.closest('button, a, input, [role="button"]')) {
            return;
          }
          const bounds = event.currentTarget.getBoundingClientRect();
          goToSlide(event.clientX < bounds.left + bounds.width / 2 ? -1 : 1);
        }}
      >
        <header className={styles.topBar}>
          <div className={styles.brandLockup}>
            <BrandLogo variant="full" size={32} />
          </div>
          <button type="button" className={styles.skipButton} onClick={onFinish}>
            Lewati
          </button>
        </header>

        <main className={styles.content} key={slide.visual}>
          <div className={styles.copy}>
            <span className={styles.eyebrow}>{slide.eyebrow}</span>
            <h1 id="guide-title" className={styles.title}>
              {slide.titleMain}{' '}
              <em className={styles.titleItalic}>{slide.titleItalic}</em>
            </h1>
            <p id="guide-description" className={styles.body}>
              {slide.body}
            </p>
            {activeSlide === 0 && (
              <div className={styles.metaStrip}>
                <IconShieldSeal size={16} />
                <span>Tanpa login · Privasi &amp; keputusan tetap milik Anda</span>
              </div>
            )}
          </div>

          <div className={styles.stage}>
            <div className={styles.stageColumns}>
              <span />
              <span />
              <span />
              <span />
              <span />
            </div>
            <div className={styles.stageHalo} aria-hidden="true" />

            <div className={styles.stageControls} role="group" aria-label="Navigasi panduan">
              <button
                type="button"
                className={styles.prevButton}
                onClick={() => goToSlide(-1)}
                disabled={activeSlide === 0}
                aria-label="Halaman sebelumnya"
              >
                {'<'}
              </button>
              <button
                type="button"
                className={styles.guideNextButton}
                onClick={() => goToSlide(1)}
                disabled={activeSlide === slides.length - 1}
                aria-label="Halaman berikutnya"
              >
                {'>'}
              </button>
            </div>

            {/* One shared clipboard illustration keeps all four guide slides visually consistent. */}
            <div className={styles.glassArtifact}>
              <FirstVisitIllustration slideIndex={activeSlide} />
            </div>
          </div>
        </main>

        {/* Liquid Glass #2 inside modal: action footer */}
        <footer className={styles.bottomBar}>
          <div className={styles.progressArea}>
            <span className={`${styles.progressLabel} tabularNums`}>
              {String(activeSlide + 1).padStart(2, '0')} <i>/</i>{' '}
              {String(slides.length).padStart(2, '0')}
            </span>
            <div
              className={styles.progressTrack}
              role="group"
              aria-label={`Slide ${activeSlide + 1} dari ${slides.length}`}
            >
              {slides.map((item, index) => (
                <span key={item.eyebrow} aria-hidden="true">
                  <span
                    className={`${styles.progressBar} ${
                      index <= activeSlide ? styles.progressActive : ''
                    }`}
                  />
                </span>
              ))}
            </div>
            <span className={styles.swipeHint}>
              Geser layar untuk melihat petunjuk
            </span>
          </div>

          <div className={styles.actions}>
            <button
              type="button"
              className={styles.nextButton}
              onClick={onFinish}
            >
              <span>Buka Vaultmark</span>
              <IconCheck size={17} />
            </button>
          </div>
        </footer>
      </section>
    </div>
  );
}
