'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AppShell } from '../../components/AppShell';
import {
  IconAlert,
  IconArrowRight,
  IconCheck,
  IconCopy,
  IconFileImage,
  IconFileText,
  IconTrash,
  IconUpload,
} from '../../components/BuktiIcons';
import { CaseStepper } from '../../components/CaseStepper';
import { computeSha256Hex } from '../../services/agentApi';
import { generateCaseId } from '../../utils/caseId';
import { formatShortHash } from '../../utils/hash';
import { prepareEvidenceFile } from '../../utils/imageCompress';
import {
  MAX_UPLOAD_FILE_BYTES,
  MAX_UPLOAD_FILES,
  MIN_UPLOAD_FILES,
  saveUploadBatch,
  StoredUploadFile,
} from '../../utils/uploadBatch';
import styles from './upload.module.css';

interface QueuedFile {
  id: string;
  file: File;
  sha256: string;
  tooLarge: boolean;
  unsupported: boolean;
}

const ISSUE_CHIPS = ['Ancaman', 'Data disebar', 'Telepon berulang', 'Lainnya'] as const;
const MAX_TOTAL_UPLOAD_BYTES = Math.floor(4.2 * 1024 * 1024);
const ALLOWED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.pdf', '.txt']);
const MIME_BY_EXTENSION: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.pdf': 'application/pdf',
  '.txt': 'text/plain',
};

function getFileExtension(fileName: string): string {
  const dotIndex = fileName.lastIndexOf('.');
  return dotIndex >= 0 ? fileName.slice(dotIndex).toLowerCase() : '';
}

export default function NewCasePage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [draftCaseId, setDraftCaseId] = useState('');

  const [queuedFiles, setQueuedFiles] = useState<QueuedFile[]>([]);
  const [hashingFiles, setHashingFiles] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [story, setStory] = useState('');
  const [lenderName, setLenderName] = useState('');
  const [selectedIssues, setSelectedIssues] = useState<string[]>([]);
  const [recipientEmail, setRecipientEmail] = useState('');
  const [autoRedactPii, setAutoRedactPii] = useState(true);
  const [formError, setFormError] = useState('');
  const [startingCase, setStartingCase] = useState(false);
  const [copiedHashId, setCopiedHashId] = useState<string | null>(null);

  const handleCopyHash = async (id: string, sha256: string) => {
    try {
      await navigator.clipboard.writeText(sha256);
      setCopiedHashId(id);
      window.setTimeout(() => setCopiedHashId((cur) => (cur === id ? null : cur)), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  useEffect(() => {
    // Generate after mount so SSR markup and first client render match (no hydration mismatch).
    setDraftCaseId((prev) => prev || generateCaseId('VM'));
  }, []);

  const toggleIssue = (chip: string) => {
    setSelectedIssues((prev) =>
      prev.includes(chip) ? prev.filter((item) => item !== chip) : [...prev, chip],
    );
  };

  const ingestFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setFormError('');
    const incoming = Array.from(fileList);
    const remaining = MAX_UPLOAD_FILES - queuedFiles.length;
    if (remaining <= 0) {
      setFormError(
        `Maksimal ${MAX_UPLOAD_FILES} berkas bukti per kasus agar penyelidikan tetap terarah.`,
      );
      return;
    }

    const accepted = incoming.slice(0, remaining);
    if (incoming.length > remaining) {
      setFormError(
        `Hanya ${remaining} berkas pertama yang ditambahkan (maksimal ${MAX_UPLOAD_FILES} berkas).`,
      );
    }

    setHashingFiles(true);
    try {
      const processed: QueuedFile[] = [];
      for (let i = 0; i < accepted.length; i += 1) {
        const f = accepted[i];
        const extension = getFileExtension(f.name);
        const unsupported = !ALLOWED_EXTENSIONS.has(extension);
        const tooLarge = f.size > MAX_UPLOAD_FILE_BYTES;
        const prepared = unsupported || tooLarge ? f : await prepareEvidenceFile(f);
        const sha256 = unsupported || tooLarge ? '' : await computeSha256Hex(prepared);
        processed.push({
          id: generateCaseId('ev'),
          file: prepared,
          sha256,
          tooLarge,
          unsupported,
        });
      }
      setQueuedFiles((prev) => [...prev, ...processed]);
      const invalidCount = processed.filter((item) => item.tooLarge || item.unsupported).length;
      if (invalidCount > 0) {
        setFormError(
          `${invalidCount} berkas tidak valid dan tidak akan diunggah (format JPG/PNG/PDF/TXT, maks 5 MB per berkas).`,
        );
      }
    } catch {
      setFormError('Salah satu berkas belum dapat disiapkan. Coba pilih ulang berkas tersebut.');
    } finally {
      setHashingFiles(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleRemoveFile = (id: string) => {
    setQueuedFiles((prev) => prev.filter((item) => item.id !== id));
  };

  const validFiles = queuedFiles.filter((f) => !f.tooLarge && !f.unsupported);
  const missingFilesCount = Math.max(0, MIN_UPLOAD_FILES - validFiles.length);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftCaseId) return;
    if (validFiles.length < MIN_UPLOAD_FILES) {
      setFormError(
        `Unggah minimal ${MIN_UPLOAD_FILES} berkas bukti yang valid (maks ${MAX_UPLOAD_FILES} berkas, 5 MB/berkas) untuk memulai.`,
      );
      return;
    }
    const totalBytes = validFiles.reduce((sum, item) => sum + item.file.size, 0);
    if (totalBytes > MAX_TOTAL_UPLOAD_BYTES) {
      setFormError(
        `Total ukuran berkas ${(totalBytes / (1024 * 1024)).toFixed(1)} MB melebihi batas pengiriman 4,2 MB per sekali proses. Kurangi ukuran PDF atau pilih tangkapan layar yang lebih ringkas.`,
      );
      return;
    }
    setStartingCase(true);
    setFormError('');

    const contextHeader = [
      lenderName.trim() ? `Nama aplikasi penagih: ${lenderName.trim()}` : '',
      selectedIssues.length > 0 ? `Kategori masalah pelapor: ${selectedIssues.join(', ')}` : '',
      story.trim() ? `Kronologi singkat pelapor: ${story.trim()}` : '',
    ]
      .filter(Boolean)
      .join(' | ');

    const storedFiles: StoredUploadFile[] = validFiles.map((q) => {
      const extension = getFileExtension(q.file.name);
      return {
        evidence_id: q.id,
        file_name: q.file.name,
        mime_type: q.file.type || MIME_BY_EXTENSION[extension] || 'application/octet-stream',
        sha256: q.sha256,
        blob: q.file,
      };
    });

    const caseUrl = `/cases/${encodeURIComponent(draftCaseId)}?source=upload`;
    try {
      // Store raw File/Blob objects in IndexedDB (no base64, no ~5 MB sessionStorage limit).
      await saveUploadBatch({
        caseId: draftCaseId,
        createdAt: Date.now(),
        files: storedFiles,
        contextHeader,
        recipientEmail: recipientEmail.trim(),
        autoRedactPii,
        story: story.trim(),
        lenderName: lenderName.trim(),
        selectedIssues: [...selectedIssues],
      });
    } catch {
      setFormError(
        'Browser tidak dapat menyimpan berkas sementara (penyimpanan IndexedDB diblokir atau penuh). Izinkan penyimpanan situs di browser ini, lalu coba lagi.',
      );
      setStartingCase(false);
      return;
    }

    try {
      window.sessionStorage.setItem('buktitagih_latest_case_id', draftCaseId);
      window.sessionStorage.setItem('buktitagih_latest_case_url', caseUrl);
    } catch {
      // Ignore storage failures; case IDs remain in the URL.
    }
    router.push(caseUrl);
  };

  return (
    <AppShell activeNav="kasus" mobileBadge="Kasus baru">
      <form onSubmit={(e) => void handleSubmit(e)} className={styles.pageStack}>
        {/* Board C Stepped Obsidian Mini-Hero */}
        <header className={styles.uploadHero}>
          <div className={styles.steppedColumns} aria-hidden="true">
            <span />
            <span />
            <span />
            <span />
            <span />
            <span />
            <span />
          </div>
          <div className={styles.jadeHalo} aria-hidden="true" />

          <div className={styles.heroContent}>
            <div className={styles.heroCopy}>
              <span className={styles.heroEyebrow}>01 / MULAI KASUS ANONIM</span>
              <h1 className={styles.pageTitle}>
                Kumpulkan bukti.{' '}
                <em className={styles.heroSerif}>Tiga foto cukup untuk memulai.</em>
              </h1>
              <p className={styles.pageSub}>
                Pilih beberapa tangkapan layar chat, log panggilan, atau PDF sekaligus dari
                perangkat Anda. Penanda digital dihitung langsung di perangkat.
              </p>
            </div>

            <div className={styles.heroAside}>
              {/* Liquid Glass #1 on desktop: focal status counter */}
              <div className={styles.heroGlassCounter} aria-live="polite">
                <span className={styles.counterKey}>BRANKAS LOKAL</span>
                <span className={`${styles.counterValue} tabularNums`}>
                  {validFiles.length} / {MAX_UPLOAD_FILES}
                </span>
                <span className={styles.counterNote}>
                  {validFiles.length >= MIN_UPLOAD_FILES
                    ? 'Siap dianalisis agen'
                    : `Minimal ${MIN_UPLOAD_FILES} berkas valid`}
                </span>
              </div>

              <button
                type="submit"
                className={`${styles.primaryBtn} ${styles.desktopCta}`}
                disabled={
                  validFiles.length < MIN_UPLOAD_FILES ||
                  hashingFiles ||
                  startingCase ||
                  !draftCaseId
                }
              >
                <span>
                  {startingCase ? 'Membuka penyelidikan...' : 'Jalankan penyelidikan'}
                </span>
                <IconArrowRight size={17} />
              </button>
            </div>
          </div>
        </header>

        <CaseStepper currentStep={1} maxReachableStep={1} />

        {/* Dropzone */}
        <div
          className={`${styles.dropzone} ${isDragging ? styles.dropzoneActive : ''}`}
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
          <span className={styles.dropIconBox}>
            <IconUpload size={22} />
          </span>
          <div className={styles.dropTitle}>Tambahkan foto atau dokumen bukti</div>
          <p className={styles.dropHint}>
            Anda dapat memilih beberapa foto sekaligus. Unggah minimal 3 bukti agar korelasi
            kronologi dan deteksi frekuensi berjalan optimal.
          </p>
          <button
            type="button"
            className={styles.pickBtn}
            onClick={() => fileInputRef.current?.click()}
          >
            Pilih foto / berkas sekaligus
          </button>
          <div className={styles.uploadLimits}>
            <span>JPG</span>
            <span>PNG</span>
            <span>PDF</span>
            <span>TXT</span>
            <i aria-hidden="true" />
            <span>3 sampai 10 bukti · maks. 5 MB per berkas</span>
          </div>
          <p className={styles.dropHint} style={{ marginTop: '4px', fontSize: '0.78rem' }}>
            Foto asli hanya dibaca sementara di memori untuk analisis AI, tidak disimpan di server,
            dan ringkasan kasus terhapus otomatis dalam 24 jam.
          </p>
          <input
            id="evidence-upload-input"
            ref={fileInputRef}
            type="file"
            accept=".jpg,.jpeg,.png,.pdf,.txt"
            multiple
            onChange={(e) => void ingestFiles(e.target.files)}
            style={{ display: 'none' }}
            aria-label="Unggah berkas bukti penagihan"
          />
        </div>

        {hashingFiles && (
          <div className={styles.statusBox} role="status">
            Menyiapkan penanda digital untuk bukti yang Anda pilih...
          </div>
        )}

        {!hashingFiles && missingFilesCount > 0 && queuedFiles.length > 0 && (
          <div className={styles.statusBox} role="status">
            Tambah {missingFilesCount} berkas valid lagi: minimal {MIN_UPLOAD_FILES} bukti agar
            agen dapat mengorelasikan bukti lintas berkas.
          </div>
        )}

        {formError && (
          <div className={styles.alertBox} role="alert">
            <IconAlert size={18} />
            <span>{formError}</span>
          </div>
        )}

        {/* Evidence Vault Grid */}
        {queuedFiles.length > 0 && (
          <section className={styles.evidenceSection} aria-labelledby="evidence-heading">
            <div className={styles.sectionHeading}>
              <div>
                <span className={styles.sectionEyebrow}>BRANKAS SEMENTARA</span>
                <h2 id="evidence-heading" className={styles.sectionTitle}>
                  Bukti yang dipilih
                </h2>
              </div>
              <span className={`${styles.countPill} tabularNums`}>
                {validFiles.length} siap ditinjau
              </span>
            </div>
            <div className={styles.vaultGrid} aria-label="Brankas bukti sementara">
              {queuedFiles.map((item) => {
                const isImage = item.file.type.startsWith('image/');
                const isInvalid = item.tooLarge || item.unsupported;
                return (
                  <article
                    key={item.id}
                    className={`${styles.fileCard} ${isInvalid ? styles.fileCardWarn : ''}`}
                  >
                    <div className={styles.fileTop}>
                      <div className={styles.fileLeft}>
                        <span
                          className={`${styles.fileThumbIcon} ${
                            isInvalid ? styles.thumbWarn : styles.thumbNeutral
                          }`}
                        >
                          {isImage ? <IconFileImage size={19} /> : <IconFileText size={19} />}
                        </span>
                        <div className={styles.fileMeta}>
                          <div className={styles.fileName}>{item.file.name}</div>
                          {item.sha256 && (
                            <div className={styles.hashRow}>
                              <span title={item.sha256}>
                                Sidik jari: {formatShortHash(item.sha256)}
                              </span>
                              <button
                                type="button"
                                className={styles.hashCopyBtn}
                                onClick={() => void handleCopyHash(item.id, item.sha256)}
                                aria-label={`Salin sidik jari berkas ${item.file.name}`}
                              >
                                {copiedHashId === item.id ? (
                                  <>
                                    <IconCheck size={11} />
                                    <span>Tersalin</span>
                                  </>
                                ) : (
                                  <>
                                    <IconCopy size={11} />
                                    <span>Salin</span>
                                  </>
                                )}
                              </button>
                            </div>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        className={styles.iconActionBtn}
                        onClick={() => handleRemoveFile(item.id)}
                        aria-label={`Hapus ${item.file.name}`}
                      >
                        <IconTrash size={16} />
                      </button>
                    </div>

                    <div className={styles.fileBottom}>
                      <span
                        className={`${styles.tagPill} ${
                          isInvalid ? styles.pillWarn : styles.pillIssue
                        }`}
                      >
                        {item.unsupported
                          ? 'Format tidak didukung'
                          : item.tooLarge
                            ? 'Ukuran > 5 MB'
                            : selectedIssues[0] || 'Siap diperiksa AI'}
                      </span>
                      {isInvalid ? (
                        <button
                          type="button"
                          className={styles.replaceLink}
                          onClick={() => handleRemoveFile(item.id)}
                        >
                          Hapus berkas
                        </button>
                      ) : (
                        <span className={`${styles.tagPill} ${styles.pillReady}`}>
                          <IconCheck size={13} />
                          <span>Siap</span>
                        </span>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {/* Friendly Optional Case Context (PRD Layar 2) */}
        <section className={styles.contextCard} aria-labelledby="context-heading">
          <div className={styles.contextHeader}>
            <span className={styles.sectionEyebrow}>KONTEKS OPSIONAL</span>
            <h2 id="context-heading" className={styles.contextTitle}>
              Detail tambahan kasus
            </h2>
          </div>

          <div className={styles.fieldGroup}>
            <span className={styles.fieldLabel}>Kategori masalah yang dialami</span>
            <div className={styles.chipRow}>
              {ISSUE_CHIPS.map((chip) => {
                const active = selectedIssues.includes(chip);
                return (
                  <button
                    key={chip}
                    type="button"
                    className={`${styles.issueChip} ${active ? styles.issueChipActive : ''}`}
                    aria-pressed={active}
                    onClick={() => toggleIssue(chip)}
                  >
                    {chip}
                  </button>
                );
              })}
            </div>
          </div>

          <div className={styles.fieldGrid}>
            <div className={styles.fieldGroup}>
              <label htmlFor="lender-name" className={styles.fieldLabel}>
                Nama aplikasi pinjaman (opsional)
              </label>
              <input
                id="lender-name"
                type="text"
                className={styles.textInput}
                placeholder="misal: PinjamAman Resmi atau tidak diketahui"
                value={lenderName}
                onChange={(e) => setLenderName(e.target.value)}
              />
            </div>

            <div className={styles.fieldGroup}>
              <label htmlFor="sandbox-email" className={styles.fieldLabel}>
                Email tujuan uji / sandbox (opsional)
              </label>
              <input
                id="sandbox-email"
                type="email"
                className={styles.textInput}
                placeholder="satgas-uji@contoh.id (kosongkan untuk sandbox)"
                value={recipientEmail}
                onChange={(e) => setRecipientEmail(e.target.value)}
              />
            </div>
          </div>

          <div className={styles.fieldGroup}>
            <label htmlFor="case-story" className={styles.fieldLabel}>
              Ceritakan singkat apa yang terjadi
            </label>
            <textarea
              id="case-story"
              rows={3}
              className={styles.textArea}
              placeholder="Contoh: Penagih mengirim pesan ancaman akan menyebarkan foto KTP ke kontak kantor..."
              value={story}
              onChange={(e) => setStory(e.target.value)}
            />
          </div>

          <label htmlFor="auto-redact-pii" className={styles.checkboxRow}>
            <input
              id="auto-redact-pii"
              type="checkbox"
              className={styles.checkboxInput}
              checked={autoRedactPii}
              onChange={(e) => setAutoRedactPii(e.target.checked)}
            />
            <span>
              Otomatis tandai data pribadi (<span className="monoCode">[DISENSOR]</span>) di tahap
              pemeriksaan. Anda tetap bisa membuka atau mengubahnya satu per satu nanti.
            </span>
          </label>
        </section>

        {/* Liquid Glass #2 on mobile: sticky submit bar */}
        <div className={styles.mobileStickyBar}>
          <button
            type="submit"
            className={styles.primaryBtn}
            disabled={
              validFiles.length < MIN_UPLOAD_FILES ||
              hashingFiles ||
              startingCase ||
              !draftCaseId
            }
          >
            <span>
              {startingCase ? 'Membuka penyelidikan...' : 'Jalankan penyelidikan'}
            </span>
            <IconArrowRight size={17} />
          </button>
        </div>
      </form>
    </AppShell>
  );
}
