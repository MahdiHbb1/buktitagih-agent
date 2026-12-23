'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  IconArrowLeft,
  IconArrowRight,
  IconCheck,
  IconFileImage,
  IconFileText,
  IconHitlGate,
  IconShieldSeal,
} from './BuktiIcons';
import { BrandLogo } from './BrandLogo';
import styles from './FirstVisitGuide.module.css';

interface FirstVisitGuideProps {
  open: boolean;
  onFinish: () => void;
}

const slides = [
  {
    eyebrow: '01 / SELAMAT DATANG',
    titleMain: 'Bukti rapi.',
    titleItalic: 'Langkah lebih tenang.',
    body: 'BuktiTagih AI membantu Anda menyusun bukti penagihan dan menyiapkan berkas pengaduan resmi, tanpa membuat akun.',
    visual: 'welcome',
  },
  {
    eyebrow: '02 / BRANKAS BUKTI',
    titleMain: 'Unggah beberapa foto',
    titleItalic: 'sekaligus.',
    body: 'Pilih 3 sampai 10 tangkapan layar chat, log panggilan, atau PDF sekaligus. Browser langsung menghitung sidik jari SHA-256 secara lokal.',
    visual: 'evidence',
  },
  {
    eyebrow: '03 / ANALISIS 6 TOOL',
    titleMain: 'Kronologi & pasal',
    titleItalic: 'terstruktur.',
    body: 'Enam tool AI memeriksa izin OJK, menyusun kronologi lintas bukti, dan mencocokkan 16 pasal hukum RI secara transparan.',
    visual: 'timeline',
  },
  {
    eyebrow: '04 / KENDALI MANUSIA',
    titleMain: 'Keputusan penuh di',
    titleItalic: 'tangan Anda.',
    body: 'Periksa hasil AI, sensor data sensitif menjadi [DISENSOR], lalu centang konfirmasi akhir. Sistem terkunci otomatis sebelum Anda setuju.',
    visual: 'approval',
  },
] as const;

export function FirstVisitGuide({ open, onFinish }: FirstVisitGuideProps) {
  const [activeSlide, setActiveSlide] = useState(0);
  const dialogRef = useRef<HTMLElement | null>(null);
  const touchStartX = useRef<number | null>(null);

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
  const isFirst = activeSlide === 0;
  const isLast = activeSlide === slides.length - 1;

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
        if (Math.abs(delta) > 50) goToSlide(delta < 0 ? 1 : -1);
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

          <div className={styles.stage} aria-hidden="true">
            <div className={styles.stageColumns}>
              <span />
              <span />
              <span />
              <span />
              <span />
            </div>
            <div className={styles.stageHalo} />

            {/* Liquid Glass #1 inside modal: single focal artifact card on stepped dark stage */}
            <div className={styles.glassArtifact}>
              {slide.visual === 'welcome' && (
                <div className={styles.artifactWelcome}>
                  <div className={styles.sealFrame}>
                    <BrandLogo variant="icon" size={44} />
                  </div>
                  <div className={styles.artifactMetaBlock}>
                    <span className={styles.artifactKey}>ZERO-LOGIN PWA</span>
                    <b className={styles.artifactHeading}>Arsip Digital Terverifikasi</b>
                  </div>
                  <div className={styles.artifactList}>
                    <div className={styles.artifactListRow}>
                      <span>Format keluaran</span>
                      <b>Surat A4 1 halaman</b>
                    </div>
                    <div className={styles.artifactListRow}>
                      <span>Basis regulasi</span>
                      <b>16 pasal hukum RI</b>
                    </div>
                    <div className={styles.artifactListRow}>
                      <span>Kontrol privasi</span>
                      <b>Sensor [DISENSOR]</b>
                    </div>
                  </div>
                </div>
              )}

              {slide.visual === 'evidence' && (
                <div className={styles.artifactStack}>
                  <div className={styles.artifactHeaderRow}>
                    <span className={styles.artifactKey}>BRANKAS BUKTI LOKAL</span>
                    <span className={styles.artifactTag}>3 / 10 BERKAS</span>
                  </div>
                  <div className={styles.intakeRow}>
                    <span className={styles.intakeIcon}>
                      <IconFileImage size={17} />
                    </span>
                    <div className={styles.intakeText}>
                      <b>chat_ancaman.png</b>
                      <span>SHA-256: a8f3c1...92d4</span>
                    </div>
                    <span className={styles.intakeCheck}>
                      <IconCheck size={14} />
                    </span>
                  </div>
                  <div className={styles.intakeRow}>
                    <span className={styles.intakeIcon}>
                      <IconFileImage size={17} />
                    </span>
                    <div className={styles.intakeText}>
                      <b>log_panggilan.png</b>
                      <span>SHA-256: 4b09e2...71a8</span>
                    </div>
                    <span className={styles.intakeCheck}>
                      <IconCheck size={14} />
                    </span>
                  </div>
                  <div className={styles.intakeRow}>
                    <span className={styles.intakeIcon}>
                      <IconFileText size={17} />
                    </span>
                    <div className={styles.intakeText}>
                      <b>bukti_sebar_ktp.png</b>
                      <span>SHA-256: c71d54...0e3b</span>
                    </div>
                    <span className={styles.intakeCheck}>
                      <IconCheck size={14} />
                    </span>
                  </div>
                  <div className={styles.artifactFooterNote}>
                    Multi-pilih aktif · Kompresi otomatis &lt;= 4,2 MB
                  </div>
                </div>
              )}

              {slide.visual === 'timeline' && (
                <div className={styles.artifactStack}>
                  <div className={styles.artifactHeaderRow}>
                    <span className={styles.artifactKey}>6-TOOL TRACE</span>
                    <span className={styles.artifactTagJade}>SELESAI</span>
                  </div>
                  <div className={styles.traceRow}>
                    <span className={styles.traceIndex}>01</span>
                    <div className={styles.intakeText}>
                      <b>Baca 3 bukti (Vision)</b>
                      <span>Teks, tanggal, &amp; entitas terdeteksi</span>
                    </div>
                    <IconCheck size={15} className={styles.traceOk} />
                  </div>
                  <div className={styles.traceRow}>
                    <span className={styles.traceIndex}>02</span>
                    <div className={styles.intakeText}>
                      <b>Cek daftar resmi OJK</b>
                      <span>Rute Satgas PASTI vs APPK OJK</span>
                    </div>
                    <IconCheck size={15} className={styles.traceOk} />
                  </div>
                  <div className={styles.traceRow}>
                    <span className={styles.traceIndex}>03</span>
                    <div className={styles.intakeText}>
                      <b>Cocokkan 16 pasal RI</b>
                      <span>Hybrid RAG tanpa halusinasi</span>
                    </div>
                    <IconCheck size={15} className={styles.traceOk} />
                  </div>
                  <div className={styles.artifactFooterNote}>
                    POJK 40/2024 · UU 1/2023 · UU PDP 27/2022
                  </div>
                </div>
              )}

              {slide.visual === 'approval' && (
                <div className={styles.artifactStack}>
                  <div className={styles.artifactHeaderRow}>
                    <span className={styles.artifactKey}>CHECKPOINT MANUSIA</span>
                    <span className={styles.artifactTagVermilion}>TERKUNCI</span>
                  </div>
                  <div className={styles.redactionBox}>
                    <div className={styles.redactionLine}>
                      <span>Pelapor</span>
                      <span className={styles.blackBar}>[DISENSOR]</span>
                    </div>
                    <div className={styles.redactionLine}>
                      <span>Nomor HP</span>
                      <span className={styles.blackBar}>[DISENSOR]</span>
                    </div>
                  </div>
                  <div className={styles.checkRow}>
                    <IconCheck size={14} className={styles.traceOk} />
                    <span>Fakta telah Anda periksa ulang</span>
                  </div>
                  <div className={styles.checkRow}>
                    <IconCheck size={14} className={styles.traceOk} />
                    <span>Data sensitif terlindungi sebelum ekspor</span>
                  </div>
                  <div className={styles.sealButton}>
                    <IconHitlGate size={15} />
                    <span>HITL Gate · HTTP 409 aktif</span>
                  </div>
                </div>
              )}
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
                <button
                  key={item.eyebrow}
                  type="button"
                  className={styles.progressSegmentBtn}
                  onClick={() => setActiveSlide(index)}
                  aria-label={`Buka slide ${index + 1}: ${item.titleMain}`}
                  aria-current={index === activeSlide ? 'step' : undefined}
                >
                  <span
                    className={`${styles.progressBar} ${
                      index <= activeSlide ? styles.progressActive : ''
                    }`}
                  />
                </button>
              ))}
            </div>
          </div>

          <div className={styles.actions}>
            <button
              type="button"
              className={styles.prevButton}
              onClick={() => goToSlide(-1)}
              disabled={isFirst}
              aria-label="Slide sebelumnya"
            >
              <IconArrowLeft size={16} />
              <span>Sebelumnya</span>
            </button>
            <button
              type="button"
              className={styles.nextButton}
              onClick={isLast ? onFinish : () => goToSlide(1)}
            >
              <span>{isLast ? 'Mulai Sekarang' : 'Lanjut'}</span>
              {isLast ? <IconCheck size={17} /> : <IconArrowRight size={17} />}
            </button>
          </div>
        </footer>
      </section>
    </div>
  );
}
