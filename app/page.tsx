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
  IconShieldSeal,
  IconUpload,
} from './components/BuktiIcons';
import { ForensicArchitectureBento } from './components/ForensicArchitectureBento';
import { ForensicHeroStage } from './components/ForensicHeroStage';
import { ThemeToggle } from './components/ThemeToggle';
import {
  computeSha256Hex,
  DemoScenario,
  EvidenceInputPayload,
  listDemoScenarios,
  readFileAsBase64,
  readTextSnippetIfPlain,
} from './services/agentApi';
import styles from './onboarding.module.css';

interface QueuedFile {
  id: string;
  file: File;
  sha256: string;
  rawText: string;
  contentBase64: string | null;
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
          rawText: rawText ?? '',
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

  const createRandomCaseId = (prefix: string): string => {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return `${prefix}-${crypto.randomUUID()}`;
    }
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    return `${prefix}-${hex}`;
  };

  const handleLaunchDemo = (scenarioId: string) => {
    setStartingCase(true);
    const caseId = createRandomCaseId(`case-${scenarioId}`);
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
    const caseId = createRandomCaseId('case-custom');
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

  const illegalDemoId =
    demos.find((d) => d.scenario_id.includes('illegal'))?.scenario_id ?? 'demo_illegal_threat';

  return (
    <div id="top" className={styles.shell}>
      <header className={styles.topbar}>
        <nav className={styles.topbarInner} aria-label="Navigasi utama">
          <Link href="/" className="brandLockup" aria-label="Beranda BuktiTagih AI">
            <BrandLogo variant="full" size={30} />
          </Link>

          <div className={styles.navCenter}>
            <a href="#pratinjau-produk" className={styles.navLink}>
              Pratinjau Produk
            </a>
            <a href="#arsitektur-agen" className={styles.navLink}>
              Arsitektur Agen
            </a>
            <a href="#brankas-kasus" className={styles.navLink}>
              Brankas Bukti
            </a>
          </div>

          <div className={styles.navRight}>
            <ThemeToggle />
            <a href="#brankas-kasus" className={styles.navPrimaryCta}>
              <span>Mulai Kasus</span>
              <IconArrowRight size={15} />
            </a>
          </div>
        </nav>
      </header>

      <main className={styles.main}>
        {/* Hero Zone with Subtle Precision Grid */}
        <section className={styles.heroBand} aria-labelledby="hero-title">
          <div className={styles.heroGridBackdrop} aria-hidden="true" />
          <div className={styles.heroContainer}>
            <div className={styles.heroHeader}>
              <h1 id="hero-title" className={styles.heroTitle}>
                Ubah teror penagihan pinjol menjadi berkas hukum resmi.
              </h1>
              <p className={styles.heroLead}>
                Unggah tangkapan layar chat, SMS, atau log panggilan dalam sesi anonim tanpa login.
                Sistem memverifikasi legalitas OJK, mencocokkan pasal hukum RI, menyensor data
                pribadi, dan menunggu persetujuan Anda sebelum berkas dikirim.
              </p>

              <div className={styles.heroCtaRow}>
                <a href="#brankas-kasus" className={styles.heroPrimaryBtn}>
                  <IconUpload size={17} />
                  <span>Unggah Bukti Sekarang</span>
                </a>
                <button
                  type="button"
                  className={styles.heroSecondaryBtn}
                  disabled={startingCase}
                  onClick={() => handleLaunchDemo(illegalDemoId)}
                >
                  <span>Jalankan Simulasi Pinjol Ilegal</span>
                  <IconArrowRight size={16} />
                </button>
              </div>

              <ul className={styles.trustStrip} aria-label="Jaminan arsitektur keamanan">
                <li>
                  <IconCheck size={14} />
                  <span>Sesi Anonim Tanpa Login</span>
                </li>
                <li>
                  <IconCheck size={14} />
                  <span>16 Pasal Hukum Terverifikasi</span>
                </li>
                <li>
                  <IconCheck size={14} />
                  <span>0% Kebocoran PII Pasca-Sensor</span>
                </li>
                <li>
                  <IconCheck size={14} />
                  <span>2 Gerbang Persetujuan Manusia</span>
                </li>
              </ul>
            </div>

            <ForensicHeroStage onLaunchScenario={handleLaunchDemo} startingCase={startingCase} />
          </div>
        </section>

        {/* Architecture Bento Section */}
        <div className={styles.contentContainer}>
          <ForensicArchitectureBento />

          {/* Split Intake Console (Upload + 1-Click Judge Scenarios) */}
          <section
            id="brankas-kasus"
            className={styles.intakeSection}
            aria-labelledby="intake-heading"
          >
            <div className={styles.intakeSectionHead}>
              <h2 id="intake-heading" className={styles.intakeTitle}>
                Mulai Sesi Investigasi atau Uji Simulasi 1-Klik
              </h2>
              <p className={styles.intakeSub}>
                Seluruh sidik jari SHA-256 dihitung langsung di browser sebelum payload dikirim ke
                agen forensik. Anda juga bisa menguji alur penuh memakai data sintetis tanpa berkas
                pribadi.
              </p>
            </div>

            <div className={styles.intakeSplitGrid}>
              {/* Left 7 cols: Anonymous Evidence Vault */}
              <div className={styles.uploadSheet}>
                <div className={styles.uploadHeader}>
                  <h3 id="upload-title" className={styles.uploadTitle}>
                    <IconShieldSeal size={21} />
                    <span>Brankas Bukti Anonim</span>
                  </h3>
                  <span className={styles.anonBadge}>Tanpa Login · SHA-256 Lokal</span>
                </div>

                <form onSubmit={handleSubmitBatch} className={styles.uploadForm}>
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
                    <div className={styles.dropLead}>Seret 1 s.d. 10 berkas bukti ke area ini</div>
                    <p className={styles.dropSub}>
                      Format JPG, PNG, PDF, atau TXT. Sidik jari berkas dikunci di perangkat Anda.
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
                            <div className={styles.fileHash}>
                              SHA-256: {item.sha256.slice(0, 24)}...
                            </div>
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
                          <strong>Otomatis tandai data pribadi ([DISENSOR])</strong> pada pratinjau
                          draf. Anda tetap bisa meninjau dan mengubahnya di Gate 2.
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
                          ? 'Pilih Minimal 1 Berkas Bukti untuk Analisis'
                          : `Analisis ${queuedFiles.length} Berkas Bukti`}
                    </span>
                    {queuedFiles.length > 0 && <IconArrowRight size={18} />}
                  </button>
                </form>
              </div>

              {/* Right 5 cols: 1-Click Judge Scenarios */}
              <div id="simulasi-demo" className={styles.simColumn}>
                <div className={styles.simPanelHeader}>
                  <h3 className={styles.simPanelTitle}>Simulasi 1-Klik Juri</h3>
                  <span className={styles.simPanelTag}>100% Data Fiktif</span>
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
                  <div className={styles.demoList}>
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
                            <span>
                              {isIllegal
                                ? 'Jalur Satgas PASTI (Pinjol Ilegal)'
                                : 'Jalur APPK OJK (Fintech Legal)'}
                            </span>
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
              </div>
            </div>
          </section>
        </div>
      </main>

      <footer className={styles.footer}>
        <div className={styles.footerInner}>
          <span>
            BuktiTagih AI · Alat bantu dokumentasi bukti digital konsumen (bukan pengganti nasihat
            hukum formal).
          </span>
          <span className="monoCode">
            Data 100% sintetis untuk simulasi · Domain regulator dialihkan ke Sandbox
          </span>
        </div>
      </footer>
    </div>
  );
}
