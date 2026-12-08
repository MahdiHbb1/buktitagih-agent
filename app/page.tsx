'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { BrandLogo } from './components/BrandLogo';
import {
  IconAlert,
  IconArrowRight,
  IconCheck,
  IconChevronDown,
  IconClose,
  IconLawBook,
  IconShieldSeal,
  IconUpload,
} from './components/BuktiIcons';
import { ThemeToggle } from './components/ThemeToggle';
import {
  DemoScenario,
  EvidenceInputPayload,
  listDemoScenarios,
  readFileAsBase64,
} from './services/agentApi';
import styles from './onboarding.module.css';

interface QueuedFile {
  id: string;
  file: File;
  sha256: string;
  rawText: string;
  contentBase64: string | null;
}

async function computeSha256Hex(file: File): Promise<string> {
  const buf = await file.arrayBuffer();
  const digest = await crypto.subtle.digest('SHA-256', buf);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function readTextSnippetIfPlain(file: File): Promise<string> {
  if (file.type.startsWith('text/') || file.name.toLowerCase().endsWith('.txt')) {
    const text = await file.text();
    return text.slice(0, 6000);
  }
  return '';
}

export default function HomePage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [demos, setDemos] = useState<DemoScenario[]>([]);
  const [demosLoading, setDemosLoading] = useState(true);
  const [demosError, setDemosError] = useState('');

  const [queuedFiles, setQueuedFiles] = useState<QueuedFile[]>([]);
  const [hashingFiles, setHashingFiles] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [recipientEmail, setRecipientEmail] = useState('');
  const [autoRedactPii, setAutoRedactPii] = useState(true);
  const [formError, setFormError] = useState('');
  const [startingCase, setStartingCase] = useState(false);

  useEffect(() => {
    let active = true;
    listDemoScenarios()
      .then((items) => {
        if (!active) return;
        setDemos(items);
        setDemosError('');
      })
      .catch((err) => {
        if (!active) return;
        setDemosError(
          err instanceof Error ? err.message : 'Layanan agen tidak merespons di port 8001.',
        );
      })
      .finally(() => {
        if (active) setDemosLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const ingestFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setFormError('');
    const incoming = Array.from(fileList);
    const remainingSlots = 10 - queuedFiles.length;
    if (remainingSlots <= 0) {
      setFormError('Maksimal 10 berkas bukti per kasus agar investigasi tetap fokus.');
      return;
    }

    const accepted = incoming.slice(0, remainingSlots);
    if (incoming.length > remainingSlots) {
      setFormError(`Hanya ${remainingSlots} berkas pertama yang ditambahkan (batas 10 berkas).`);
    }

    setHashingFiles(true);
    try {
      const processed: QueuedFile[] = [];
      for (let i = 0; i < accepted.length; i += 1) {
        const f = accepted[i];
        const [sha256, rawText, contentBase64] = await Promise.all([
          computeSha256Hex(f),
          readTextSnippetIfPlain(f),
          readFileAsBase64(f),
        ]);
        processed.push({
          id: `ev-${Date.now()}-${i}`,
          file: f,
          sha256,
          rawText,
          contentBase64,
        });
      }
      setQueuedFiles((prev) => [...prev, ...processed]);
    } catch {
      setFormError('Gagal menghitung sidik jari SHA-256 pada salah satu berkas.');
    } finally {
      setHashingFiles(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleRemoveFile = (id: string) => {
    setQueuedFiles((prev) => prev.filter((item) => item.id !== id));
  };

  const handleLaunchDemo = (scenarioId: string) => {
    setStartingCase(true);
    const caseId = `case-${scenarioId}-${Date.now().toString(36)}`;
    try {
      window.sessionStorage.setItem(
        `buktitagih_prefs_${caseId}`,
        JSON.stringify({ recipientEmail: recipientEmail.trim(), autoRedactPii }),
      );
    } catch {
      // Ignore storage failures
    }
    router.push(`/cases/${encodeURIComponent(caseId)}?demo=${encodeURIComponent(scenarioId)}`);
  };

  const handleSubmitBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (queuedFiles.length === 0) {
      setFormError('Pilih minimal 1 berkas bukti terlebih dahulu, atau gunakan simulasi 1-klik.');
      return;
    }
    setStartingCase(true);
    const caseId = `case-custom-${Date.now().toString(36)}`;
    const evidences: EvidenceInputPayload[] = queuedFiles.map((q) => ({
      evidence_id: q.id,
      file_name: q.file.name,
      mime_type: q.file.type || 'application/octet-stream',
      sha256: q.sha256,
      raw_text: q.rawText,
      content_base64: q.contentBase64,
    }));

    try {
      window.sessionStorage.setItem(
        `buktitagih_batch_${caseId}`,
        JSON.stringify({
          evidences,
          recipientEmail: recipientEmail.trim(),
          autoRedactPii,
        }),
      );
    } catch {
      setFormError('Browser tidak dapat menyimpan payload sementara. Coba ulangi.');
      setStartingCase(false);
      return;
    }

    router.push(`/cases/${encodeURIComponent(caseId)}?source=upload`);
  };

  return (
    <div className={styles.shell}>
      <header className={styles.topbar}>
        <nav className={styles.topbarInner} aria-label="Navigasi utama">
          <Link href="/" className="brandLockup" aria-label="Beranda BuktiTagih AI">
            <BrandLogo variant="full" size={32} />
          </Link>
          <div className={styles.navActions}>
            <a href="#cara-kerja" className={styles.navLink}>
              Alur 3 Langkah
            </a>
            <a href="#simulasi-demo" className={styles.navLink}>
              Simulasi 1-Klik
            </a>
            <ThemeToggle />
          </div>
        </nav>
      </header>

      <main className={styles.main}>
        <div className={styles.heroGrid}>
          <section className={styles.introCol} aria-labelledby="hero-title">
            <h1 id="hero-title" className={styles.heroTitle}>
              Susun bukti penagihan pinjol menjadi berkas pengaduan resmi, dengan kendali penuh di tangan Anda.
            </h1>

            <p className={styles.heroLead}>
              Unggah tangkapan layar chat, SMS, atau log panggilan dalam satu sesi anonim tanpa
              login. Sistem mengecek legalitas OJK, merangkai kronologi pasal hukum, lalu menunggu
              persetujuan Anda sebelum laporan dibuat atau dikirim.
            </p>

            <ol id="cara-kerja" className={styles.journeyList} aria-label="Tiga langkah penggunaan">
              <li className={styles.journeyItem}>
                <span className={styles.journeyStepNum}>LANGKAH 01</span>
                <span className={styles.journeyTitle}>Unggah &amp; Analisis</span>
                <span className={styles.journeyDesc}>
                  Hash SHA-256 di browser, cek izin OJK, dan ekstrak pasal hukum.
                </span>
              </li>
              <li className={styles.journeyItem}>
                <span className={styles.journeyStepNum}>LANGKAH 02</span>
                <span className={styles.journeyTitle}>Periksa &amp; Sensor</span>
                <span className={styles.journeyDesc}>
                  Koreksi data buram dan sembunyikan KTP atau nama keluarga.
                </span>
              </li>
              <li className={styles.journeyItem}>
                <span className={styles.journeyStepNum}>LANGKAH 03</span>
                <span className={styles.journeyTitle}>Setujui &amp; Kirim</span>
                <span className={styles.journeyDesc}>
                  Tinjau draf PDF, email resmi, atau minta revisi Case Co-Pilot.
                </span>
              </li>
            </ol>

            <div className={styles.factFootnote}>
              <IconLawBook size={20} />
              <div>
                <strong>Mengapa bukti terstruktur dibutuhkan:</strong> OJK mencatat{' '}
                <strong>21.886 pengaduan sektor fintech</strong> dari total 56.620 pengaduan
                konsumen sepanjang 2025. Kronologi yang jelas dan bebas kebocoran data mempercepat
                tindak lanjut ke APPK OJK atau Satgas PASTI.
                <span className={styles.factSource}>
                  Sumber: Data pengaduan konsumen layanan keuangan OJK (1 Jan s.d. 28 Des 2025).
                </span>
              </div>
            </div>

            <a href="#simulasi-demo" className={styles.quickJumpBtn}>
              <span>Atau coba langsung dengan 2 kasus simulasi tanpa mengunggah berkas</span>
              <IconArrowRight size={16} />
            </a>
          </section>

          <section id="mulai-kasus" className={styles.uploadSheet} aria-labelledby="upload-title">
            <div className={styles.uploadHeader}>
              <h2 id="upload-title" className={styles.uploadTitle}>
                <IconShieldSeal size={22} />
                <span>Mulai Kasus Baru</span>
              </h2>
              <span className={styles.anonBadge}>Anonim · Tanpa Login</span>
            </div>

            <form
              onSubmit={handleSubmitBatch}
              style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}
            >
              <div
                className={`${styles.dropArea} ${isDragging ? styles.dropAreaActive : ''}`}
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  void ingestFiles(e.dataTransfer.files);
                }}
              >
                <IconUpload size={26} />
                <div className={styles.dropLead}>Seret 1 s.d. 10 berkas bukti ke sini</div>
                <p className={styles.dropSub}>
                  Format JPG, PNG, PDF, atau TXT. Sidik jari SHA-256 dihitung langsung di perangkat
                  Anda.
                </p>
                <button
                  type="button"
                  className={styles.filePickerBtn}
                  onClick={() => fileInputRef.current?.click()}
                >
                  Pilih Berkas dari Perangkat
                </button>
                <input
                  id="evidence-file-input"
                  name="evidence_files"
                  ref={fileInputRef}
                  type="file"
                  accept=".jpg,.jpeg,.png,.pdf,.txt"
                  multiple
                  onChange={(e) => void ingestFiles(e.target.files)}
                  style={{ display: 'none' }}
                  aria-label="Pilih berkas bukti penagihan"
                />
              </div>

              {hashingFiles && (
                <div className={`${styles.stateBox} ${styles.stateEmpty}`} role="status">
                  Menghitung sidik jari SHA-256 berkas...
                </div>
              )}

              {queuedFiles.length > 0 && (
                <ul className={styles.fileList} aria-label="Daftar bukti siap investigasi">
                  {queuedFiles.map((item) => (
                    <li key={item.id} className={styles.fileRow}>
                      <div className={styles.fileMeta}>
                        <div className={styles.fileName}>{item.file.name}</div>
                        <div className={styles.fileHash}>SHA-256: {item.sha256.slice(0, 24)}...</div>
                      </div>
                      <button
                        type="button"
                        className={styles.removeFileBtn}
                        onClick={() => handleRemoveFile(item.id)}
                        aria-label={`Hapus berkas ${item.file.name}`}
                      >
                        <IconClose size={16} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              <details className={styles.advancedOptions}>
                <summary className={styles.advancedSummary}>
                  <span>Pengaturan tujuan &amp; sensor privasi (Opsional)</span>
                  <IconChevronDown size={16} />
                </summary>
                <div className={styles.advancedBody}>
                  <div className={styles.fieldGroup}>
                    <label htmlFor="recipient-email" className={styles.fieldLabel}>
                      Email Tujuan Pengaduan / Uji Sandbox
                    </label>
                    <input
                      id="recipient-email"
                      name="recipient_email"
                      type="email"
                      className={styles.textInput}
                      placeholder="misal: namaanda@email.com (kosongkan untuk sandbox)"
                      value={recipientEmail}
                      onChange={(e) => setRecipientEmail(e.target.value)}
                    />
                  </div>

                  <label htmlFor="auto-redact" className={styles.checkboxRow}>
                    <input
                      id="auto-redact"
                      name="auto_redact_pii"
                      type="checkbox"
                      className={styles.checkboxInput}
                      checked={autoRedactPii}
                      onChange={(e) => setAutoRedactPii(e.target.checked)}
                    />
                    <span>
                      <strong>Otomatis tandai data pribadi ([DISENSOR])</strong> pada pratinjau draf.
                      Anda tetap bisa membuka atau mengubahnya satu per satu di Langkah 2.
                    </span>
                  </label>
                </div>
              </details>

              {formError && (
                <div className={`${styles.stateBox} ${styles.stateError}`} role="alert">
                  <IconAlert size={18} />
                  <span>{formError}</span>
                </div>
              )}

              <button
                type="submit"
                className={styles.submitBtn}
                disabled={queuedFiles.length === 0 || hashingFiles || startingCase}
              >
                <span>
                  {startingCase
                    ? 'Membuka Ruang Investigasi...'
                    : queuedFiles.length === 0
                      ? 'Pilih Berkas untuk Memulai Analisis'
                      : `Analisis ${queuedFiles.length} Berkas Bukti`}
                </span>
                {queuedFiles.length > 0 && <IconArrowRight size={18} />}
              </button>
            </form>
          </section>
        </div>

        <section id="simulasi-demo" className={styles.demoBand} aria-labelledby="demo-band-title">
          <div className={styles.demoHeader}>
            <div>
              <h2 id="demo-band-title" className={styles.demoHeading}>
                Uji Alur Penuh 1-Klik dengan Data Contoh Sintetis
              </h2>
              <p className={styles.demoSub}>
                Untuk dewan juri atau pengguna yang ingin melihat cara kerja lengkap mulai dari
                investigasi otomatis hingga persetujuan manusia tanpa mengunggah dokumen pribadi.
              </p>
            </div>
          </div>

          {demosLoading && (
            <div className={`${styles.stateBox} ${styles.stateEmpty}`} role="status">
              Memuat skenario simulasi dari layanan agen...
            </div>
          )}

          {!demosLoading && demosError && (
            <div className={`${styles.stateBox} ${styles.stateError}`} role="alert">
              <IconAlert size={18} />
              <div>
                <strong>Layanan agen belum tersambung:</strong> {demosError}. Pastikan{' '}
                <span className="monoCode">uvicorn app.main:app --port 8001</span> berjalan.
              </div>
            </div>
          )}

          {!demosLoading && !demosError && demos.length === 0 && (
            <div className={`${styles.stateBox} ${styles.stateEmpty}`}>
              Belum ada skenario simulasi yang terdaftar.
            </div>
          )}

          {!demosLoading && !demosError && demos.length > 0 && (
            <div className={styles.demoGrid}>
              {demos.map((demo) => {
                const isIllegal = demo.scenario_id.includes('illegal');
                return (
                  <button
                    key={demo.scenario_id}
                    type="button"
                    className={styles.demoCardBtn}
                    disabled={startingCase}
                    onClick={() => handleLaunchDemo(demo.scenario_id)}
                  >
                    <span
                      className={`${styles.demoBadge} ${
                        isIllegal ? styles.demoBadgeIllegal : styles.demoBadgeLegal
                      }`}
                    >
                      {isIllegal ? <IconAlert size={14} /> : <IconCheck size={14} />}
                      {isIllegal ? 'Jalur Satgas PASTI (Pinjol Ilegal)' : 'Jalur APPK OJK (Fintech Legal)'}
                    </span>
                    <span className={styles.demoCardTitle}>{demo.title}</span>
                    <span className={styles.demoCardDesc}>{demo.description}</span>
                    <span className={styles.demoCtaLabel}>
                      <span>
                        {isIllegal
                          ? 'Jalankan Simulasi Pinjol Ilegal'
                          : 'Jalankan Simulasi Flooding OJK'}
                      </span>
                      <IconArrowRight size={16} />
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </main>

      <footer className={styles.footer}>
        <div className={styles.footerInner}>
          <span>
            BuktiTagih AI · Alat bantu dokumentasi bukti digital konsumen (bukan pengganti nasihat
            hukum formal).
          </span>
          <span className="monoCode">Data 100% sintetis untuk simulasi · Domain regulator dialihkan ke Sandbox</span>
        </div>
      </footer>
    </div>
  );
}
