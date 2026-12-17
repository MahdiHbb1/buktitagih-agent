'use client';

import React, { useMemo, useRef, useState } from 'react';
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
import {
  computeSha256Hex,
  EvidenceInputPayload,
  readFileAsBase64,
  readTextSnippetIfPlain,
} from '../../services/agentApi';
import styles from './upload.module.css';

interface QueuedFile {
  id: string;
  file: File;
  sha256: string;
  rawText: string | null;
  contentBase64: string | null;
  tooLarge: boolean;
}

const ISSUE_CHIPS = ['Ancaman', 'Data disebar', 'Telepon berulang', 'Lainnya'] as const;
const MAX_FILE_BYTES = 5 * 1024 * 1024;

export default function NewCasePage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const draftCaseId = useMemo(
    () => `BT-${Math.floor(1000 + Math.random() * 9000)}`,
    [],
  );

  const [queuedFiles, setQueuedFiles] = useState<QueuedFile[]>([]);
  const [hashingFiles, setHashingFiles] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [story, setStory] = useState('');
  const [lenderName, setLenderName] = useState('');
  const [selectedIssues, setSelectedIssues] = useState<string[]>([]);
  const [recipientEmail, setRecipientEmail] = useState('');
  const [autoRedactPii, setAutoRedactPii] = useState(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [formError, setFormError] = useState('');
  const [startingCase, setStartingCase] = useState(false);

  const toggleIssue = (chip: string) => {
    setSelectedIssues((prev) =>
      prev.includes(chip) ? prev.filter((item) => item !== chip) : [...prev, chip],
    );
  };

  const ingestFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setFormError('');
    const incoming = Array.from(fileList);
    const remaining = 10 - queuedFiles.length;
    if (remaining <= 0) {
      setFormError('Maksimal 10 berkas bukti per kasus agar penyelidikan tetap terarah.');
      return;
    }

    const accepted = incoming.slice(0, remaining);
    if (incoming.length > remaining) {
      setFormError(`Hanya ${remaining} berkas pertama yang ditambahkan (maksimal 10 berkas).`);
    }

    setHashingFiles(true);
    try {
      const processed: QueuedFile[] = [];
      for (let i = 0; i < accepted.length; i += 1) {
        const f = accepted[i];
        const tooLarge = f.size > MAX_FILE_BYTES;
        const [sha256, rawText, contentBase64] = await Promise.all([
          computeSha256Hex(f),
          readTextSnippetIfPlain(f),
          tooLarge ? Promise.resolve(null) : readFileAsBase64(f, MAX_FILE_BYTES),
        ]);
        processed.push({
          id: `ev-${Date.now()}-${i}`,
          file: f,
          sha256,
          rawText,
          contentBase64,
          tooLarge,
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

  const handleCopyHash = async (id: string, sha256: string) => {
    try {
      await navigator.clipboard.writeText(sha256);
      setCopiedId(id);
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1500);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleRemoveFile = (id: string) => {
    setQueuedFiles((prev) => prev.filter((item) => item.id !== id));
  };

  const validFiles = queuedFiles.filter((f) => !f.tooLarge);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (validFiles.length === 0) {
      setFormError('Unggah minimal 1 berkas bukti yang valid (maks 5 MB/berkas) untuk memulai.');
      return;
    }
    setStartingCase(true);

    const contextHeader = [
      lenderName.trim() ? `Nama aplikasi penagih: ${lenderName.trim()}` : '',
      selectedIssues.length > 0 ? `Kategori masalah pelapor: ${selectedIssues.join(', ')}` : '',
      story.trim() ? `Kronologi singkat pelapor: ${story.trim()}` : '',
    ]
      .filter(Boolean)
      .join(' | ');

    const evidences: EvidenceInputPayload[] = validFiles.map((q, idx) => ({
      evidence_id: q.id,
      file_name: q.file.name,
      mime_type: q.file.type || 'application/octet-stream',
      sha256: q.sha256,
      raw_text:
        idx === 0 && contextHeader
          ? `${q.rawText || ''}\n${contextHeader}`.trim()
          : q.rawText,
      content_base64: q.contentBase64,
    }));

    const caseUrl = `/cases/${encodeURIComponent(draftCaseId)}?source=upload`;
    try {
      window.sessionStorage.setItem(
        `buktitagih_batch_${draftCaseId}`,
        JSON.stringify({
          evidences,
          recipientEmail: recipientEmail.trim(),
          autoRedactPii,
          story: story.trim(),
          lenderName: lenderName.trim(),
          selectedIssues,
        }),
      );
      window.sessionStorage.setItem('buktitagih_latest_case_id', draftCaseId);
      window.sessionStorage.setItem('buktitagih_latest_case_url', caseUrl);
    } catch {
      setFormError('Browser tidak dapat menyimpan berkas sementara. Coba ulangi.');
      setStartingCase(false);
      return;
    }

    router.push(caseUrl);
  };

  return (
    <AppShell activeNav="kasus" mobileBadge={`#${draftCaseId}`}>
      <form onSubmit={handleSubmit} className={styles.pageStack}>
        <div className={styles.topMetaRow}>
          <span className={styles.caseIdLabel}>Kasus #{draftCaseId}</span>
          <span className={`${styles.countPill} tabularNums`}>
            {queuedFiles.length} / 10 berkas
          </span>
        </div>

        <CaseStepper currentStep={1} maxReachableStep={1} />

        <div className={styles.headerActionRow}>
          <div>
            <h1 className={styles.pageTitle}>Kumpulkan buktinya</h1>
            <p className={styles.pageSub}>
              Unggah 1–10 berkas tangkapan layar atau PDF (maks 5 MB per berkas).
            </p>
          </div>
          <button
            type="submit"
            className={`${styles.primaryBtn} ${styles.desktopCta}`}
            disabled={validFiles.length === 0 || hashingFiles || startingCase}
          >
            <span>
              {startingCase ? 'Membuka penyelidikan...' : 'Jalankan penyelidikan'}
            </span>
            <IconArrowRight size={18} />
          </button>
        </div>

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
          <div className={styles.dropTitle}>Tambah bukti baru</div>
          <p className={styles.dropHint}>
            JPG, PNG, PDF, atau TXT dari perangkat kamu. Sidik jari SHA-256 dihitung otomatis di
            browser.
          </p>
          <button
            type="button"
            className={styles.pickBtn}
            onClick={() => fileInputRef.current?.click()}
          >
            Pilih berkas dari perangkat
          </button>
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
            Menghitung sidik jari SHA-256 berkas di perangkat...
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
          <div className={styles.vaultGrid} aria-label="Brankas bukti sementara">
            {queuedFiles.map((item) => {
              const isImage = item.file.type.startsWith('image/');
              return (
                <article
                  key={item.id}
                  className={`${styles.fileCard} ${item.tooLarge ? styles.fileCardWarn : ''}`}
                >
                  <div className={styles.fileTop}>
                    <div className={styles.fileLeft}>
                      <span
                        className={`${styles.fileThumbIcon} ${
                          item.tooLarge ? styles.thumbWarn : styles.thumbNeutral
                        }`}
                      >
                        {isImage ? <IconFileImage size={19} /> : <IconFileText size={19} />}
                      </span>
                      <div className={styles.fileMeta}>
                        <div className={styles.fileName}>{item.file.name}</div>
                        <div className={styles.hashRow}>
                          <span>
                            sha256:{item.sha256.slice(0, 8)}...{item.sha256.slice(-4)}
                          </span>
                          <button
                            type="button"
                            className={styles.iconActionBtn}
                            onClick={() => void handleCopyHash(item.id, item.sha256)}
                            aria-label={`Salin hash SHA-256 untuk ${item.file.name}`}
                            title="Salin hash SHA-256"
                          >
                            {copiedId === item.id ? <IconCheck size={14} /> : <IconCopy size={14} />}
                          </button>
                        </div>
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
                        item.tooLarge ? styles.pillWarn : styles.pillIssue
                      }`}
                    >
                      {item.tooLarge
                        ? 'Ukuran > 5 MB'
                        : selectedIssues[0] || 'Siap diperiksa AI'}
                    </span>
                    {item.tooLarge ? (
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
        )}

        {/* Friendly Optional Case Context (PRD Layar 2) */}
        <section className={styles.contextCard} aria-labelledby="context-heading">
          <h2 id="context-heading" className={styles.contextTitle}>
            Detail tambahan (opsional)
          </h2>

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
              pemeriksaan. Kamu tetap bisa membuka atau mengubahnya satu per satu nanti.
            </span>
          </label>
        </section>

        <div className={styles.mobileStickyBar}>
          <button
            type="submit"
            className={styles.primaryBtn}
            disabled={validFiles.length === 0 || hashingFiles || startingCase}
          >
            <span>
              {startingCase ? 'Membuka penyelidikan...' : 'Jalankan penyelidikan'}
            </span>
            <IconArrowRight size={18} />
          </button>
        </div>
      </form>
    </AppShell>
  );
}
