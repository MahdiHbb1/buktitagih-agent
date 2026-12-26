'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  IconAlert,
  IconArrowLeft,
  IconCheck,
  IconCheckCircle,
  IconCopilot,
  IconCopy,
  IconFileText,
  IconHitlGate,
  IconMail,
  IconPrint,
  IconShieldSeal,
} from './BuktiIcons';
import {
  buildExhibitCode,
  buildShortCaseRef,
  ComplaintTrack,
  EMPTY_LOCAL_LETTER_DETAILS,
  FormalComplaintLetter,
  getDefaultComplaintTrack,
  getTrackMeta,
  inferCrimeSummary,
  LocalLetterDetails,
} from './FormalComplaintLetter';
import { OjkStatementLetter } from './OjkStatementLetter';
import {
  AuditRecord,
  CaseStatus,
  DraftPackage,
  EvidenceAnalysis,
  EvidenceInputPayload,
  ExecutionReceipt,
  LegalityResult,
  RegulationChunk,
  TimelineFinding,
} from '../services/agentApi';
import { formatShortHash } from '../utils/hash';
import { applyPreviewRedaction } from '../utils/redaction';
import styles from '../cases/[caseId]/workspace.module.css';

interface ApprovalActionCenterProps {
  caseId?: string;
  status: CaseStatus;
  drafts: DraftPackage | null;
  legality?: LegalityResult | null;
  analyses?: EvidenceAnalysis[];
  timeline?: TimelineFinding | null;
  attachmentNames: string[];
  evidences?: EvidenceInputPayload[];
  regulations?: RegulationChunk[];
  auditLogs?: AuditRecord[];
  executionReceipt?: ExecutionReceipt | null;
  recipientEmail: string;
  reviewerNote: string;
  redactedValues: string[];
  submitting: boolean;
  actionError: string;
  onChangeRecipientEmail: (val: string) => void;
  onChangeReviewerNote: (val: string) => void;
  onOpenCopilot: () => void;
  onApprove: (confirmations: {
    confirm_facts: boolean;
    confirm_privacy: boolean;
    confirm_sandbox: boolean;
  }) => void;
  onReject: () => void;
  onPrevStep: () => void;
}

const GATE_LABELS: Record<string, string> = {
  HITL_GATE_1_VERIFICATION: 'Checkpoint 1: Pemeriksaan Data',
  COPILOT_REVISION: 'Revisi melalui Co-Pilot',
  HITL_GATE_2_EXECUTION: 'Checkpoint 2: Persetujuan Akhir',
};

const DECISION_LABELS: Record<AuditRecord['decision'], string> = {
  APPROVED: 'Disetujui',
  REVISED: 'Direvisi',
  REJECTED: 'Dibatalkan',
};

function formatAuditTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat('id-ID', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: 'Asia/Jakarta',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

const TRACK_OPTIONS: { id: ComplaintTrack; label: string }[] = [
  { id: 'legal_initial', label: 'Penyelenggara (Awal)' },
  { id: 'legal_ojk', label: 'APPK OJK 157' },
  { id: 'illegal_satgas', label: 'Satgas PASTI / Komdigi' },
  { id: 'police_spkt', label: 'SPKT / Siber Polri' },
];

export function ApprovalActionCenter({
  caseId,
  status,
  drafts,
  legality = null,
  analyses = [],
  timeline = null,
  attachmentNames,
  evidences = [],
  regulations = [],
  auditLogs = [],
  executionReceipt = null,
  recipientEmail,
  reviewerNote,
  redactedValues,
  submitting,
  actionError,
  onChangeRecipientEmail,
  onChangeReviewerNote,
  onOpenCopilot,
  onApprove,
  onReject,
  onPrevStep,
}: ApprovalActionCenterProps) {
  const [confirmFacts, setConfirmFacts] = useState(false);
  const [confirmPrivacy, setConfirmPrivacy] = useState(false);
  const [confirmSandbox, setConfirmSandbox] = useState(false);
  const [copiedAppk, setCopiedAppk] = useState(false);
  const [copiedHashKey, setCopiedHashKey] = useState<string | null>(null);
  const [selectedTrack, setSelectedTrack] = useState<ComplaintTrack>(() =>
    getDefaultComplaintTrack(legality),
  );
  const [trackCustomized, setTrackCustomized] = useState(false);
  const [letterDetails, setLetterDetails] = useState<LocalLetterDetails>(
    EMPTY_LOCAL_LETTER_DETAILS,
  );
  const [showLocalForm, setShowLocalForm] = useState(false);
  const [activeDocTab, setActiveDocTab] = useState<'complaint' | 'ojk_statement'>('complaint');
  const [printTarget, setPrintTarget] = useState<'complaint' | 'ojk_statement'>('complaint');
  const [printDate] = useState(() =>
    new Intl.DateTimeFormat('id-ID', {
      dateStyle: 'long',
      timeZone: 'Asia/Jakarta',
    }).format(new Date()),
  );

  useEffect(() => {
    if (!trackCustomized && legality) {
      setSelectedTrack(getDefaultComplaintTrack(legality));
    }
  }, [legality, trackCustomized]);

  useEffect(() => {
    if (selectedTrack !== 'legal_ojk' && activeDocTab === 'ojk_statement') {
      setActiveDocTab('complaint');
      setPrintTarget('complaint');
    }
  }, [selectedTrack, activeDocTab]);

  const updateDetail = <K extends keyof LocalLetterDetails>(
    key: K,
    value: LocalLetterDetails[K],
  ) => {
    setLetterDetails((prev) => ({ ...prev, [key]: value }));
  };

  const handleSelectTrack = (track: ComplaintTrack) => {
    setTrackCustomized(true);
    setSelectedTrack(track);
  };

  const triggerPrint = (target: 'complaint' | 'ojk_statement') => {
    setPrintTarget(target);
    window.requestAnimationFrame(() => {
      window.setTimeout(() => {
        window.print();
      }, 60);
    });
  };

  const isTerminal = status === 'EXECUTED' || status === 'REJECTED';
  const allChecked = confirmFacts && confirmPrivacy && confirmSandbox;
  const targetChannel = drafts?.email_recipient_channel || 'Satgas PASTI / OJK';
  const shortRef = buildShortCaseRef(caseId);
  const appNameDisplay = applyPreviewRedaction(
    legality?.matched_name ||
      drafts?.pdf_summary_title.replace(/^Laporan Pengaduan Penagihan\s*-\s*/i, '').trim() ||
      '[Nama Aplikasi]',
    redactedValues,
  );
  const companyNameDisplay = letterDetails.companyName.trim() || appNameDisplay;
  const crimeSummary = inferCrimeSummary(analyses);
  const activeTrackMeta = getTrackMeta(
    selectedTrack,
    appNameDisplay,
    companyNameDisplay,
    crimeSummary,
  );

  const finalDocHash =
    [...auditLogs].reverse().find((item) => Boolean(item.document_hash))?.document_hash ?? null;

  const hashByFileName = new Map<string, string>();
  for (const ev of evidences) {
    if (ev.file_name && ev.sha256) {
      hashByFileName.set(ev.file_name, ev.sha256);
    }
  }

  const copyText = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedHashKey(key);
      window.setTimeout(() => setCopiedHashKey((cur) => (cur === key ? null : cur)), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleCopyAppkFormat = async () => {
    if (!drafts) return;
    const redactedChronology = applyPreviewRedaction(drafts.pdf_chronology, redactedValues);
    const regulationLines =
      regulations.length > 0
        ? regulations.map((reg) => `- ${reg.law}, ${reg.article}: ${reg.note}`)
        : ['- Tidak ada rujukan pasal spesifik yang cocok otomatis.'];
    const attachmentLines = [
      `L-01. Identitas pelapor (pindaian KTP${letterDetails.isRepresented ? ' + surat kuasa' : ''})`,
      ...attachmentNames.map((name, index) => {
        const sha = hashByFileName.get(name);
        const code = buildExhibitCode(index);
        return sha ? `${code}. ${name} (SHA-256: ${formatShortHash(sha)})` : `${code}. ${name}`;
      }),
      ...(letterDetails.hasCallRecording ? ['L-03. Rekaman panggilan suara/video'] : []),
      ...(letterDetails.hasTransactionProof ? ['L-04. Bukti perjanjian/pencairan/mutasi'] : []),
    ];
    const cityLabel = letterDetails.city.trim() || '[Kota]';
    const formatted = [
      `${cityLabel}, ${printDate}`,
      `Nomor Ref.: ${shortRef}`,
      `Perihal: ${activeTrackMeta.perihal}`,
      `Yth. ${activeTrackMeta.addresseeLines.join(', ')}`,
      '',
      'Dengan hormat,',
      'Saya menyampaikan pengaduan terkait aktivitas penagihan sebagaimana dirangkum berikut ini.',
      '',
      'A. RINGKASAN KRONOLOGI',
      redactedChronology,
      '',
      'B. PERMINTAAN PENYELESAIAN',
      ...activeTrackMeta.demands.map((d, i) => `${i + 1}. ${d}`),
      '',
      'C. DASAR REGULASI TERKAIT',
      ...regulationLines,
      '',
      'D. INDEKS LAMPIRAN BUKTI',
      ...attachmentLines,
      ...(finalDocHash ? ['', `Hash Dokumen Akhir: ${formatShortHash(finalDocHash)}`] : []),
    ].join('\n');

    try {
      await navigator.clipboard.writeText(formatted);
      setCopiedAppk(true);
      setTimeout(() => setCopiedAppk(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className={styles.pageStack}>
      <div className={styles.headerActionRow}>
        <div>
          <h1 className={styles.pageTitle}>
            {status === 'EXECUTED'
              ? 'Berkas siap!'
              : status === 'REJECTED'
                ? 'Pengiriman dibatalkan'
                : 'Persetujuan Akhir'}
          </h1>
          <p className={styles.pageSub}>
            {status === 'EXECUTED'
              ? 'Ringkasan pengaduan, penanda bukti, dan riwayat keputusan Anda sudah siap.'
              : status === 'REJECTED'
                ? 'Proses dihentikan. Tidak ada dokumen yang dikirim keluar.'
                : 'Periksa ringkasan tindakan sebelum memberi izin.'}
          </p>
        </div>

        <span
          className={`${styles.statusPill} ${
            status === 'EXECUTED'
              ? styles.pillSuccess
              : status === 'REJECTED'
                ? styles.pillDanger
                : styles.pillAmber
          }`}
        >
          {status === 'EXECUTED' ? (
            <>
              <IconCheckCircle size={15} />
              <span>Disetujui Pelapor</span>
            </>
          ) : (
            <>
              <IconHitlGate size={15} />
              <span>Menunggu keputusan</span>
            </>
          )}
        </span>
      </div>

      {/* Pre-Execution HITL Gate 2 */}
      {!isTerminal && (
        <div className={styles.twoColGrid}>
          <section className={styles.card} aria-labelledby="will-run-title">
            <h2 id="will-run-title" className={styles.cardTitle}>
              Yang akan dijalankan
            </h2>

            <div className={styles.actionList}>
              <div className={styles.actionListItem}>
                <IconFileText size={18} className={styles.actionListIcon} />
                <span>Ringkasan pengaduan disiapkan untuk Anda periksa</span>
              </div>
              <div className={styles.actionListItem}>
                <IconMail size={18} className={styles.actionListIcon} />
                <span>
                  Tujuan pengaduan: <strong>{targetChannel}</strong>
                </span>
              </div>
              <div className={styles.actionListItem}>
                <IconShieldSeal size={18} className={styles.actionListIcon} />
                <span>Data pribadi dapat disensor sebelum dokumen disiapkan</span>
              </div>
            </div>

            <div className={styles.formStack} style={{ paddingTop: '6px' }}>
              <div className={styles.fieldGroup}>
                <label htmlFor="gate2-recipient" className={styles.fieldLabel}>
                  Alamat email (opsional)
                </label>
                <input
                  id="gate2-recipient"
                  type="email"
                  className={styles.textInput}
                  placeholder="nama@contoh.id"
                  value={recipientEmail}
                  onChange={(e) => onChangeRecipientEmail(e.target.value)}
                />
              </div>

              <div className={styles.fieldGroup}>
                <label htmlFor="gate2-note" className={styles.fieldLabel}>
                  Catatan peninjau (opsional, masuk riwayat keputusan)
                </label>
                <input
                  id="gate2-note"
                  type="text"
                  className={styles.textInput}
                  placeholder="misal: Data pelapor sudah diperiksa & PII disensor"
                  value={reviewerNote}
                  onChange={(e) => onChangeReviewerNote(e.target.value)}
                />
              </div>
            </div>
          </section>

          <section className={styles.checkpointCard} aria-labelledby="checkpoint2-title">
            <div className={styles.checkpointHead}>
              <span className={styles.lockIconBox}>
                <IconHitlGate size={18} />
              </span>
              <div>
                <h2 id="checkpoint2-title" className={styles.checkpointTitle}>
                  Checkpoint Anda
                </h2>
                <p className={styles.checkpointSub}>
                  Tidak ada yang dikirim sebelum Anda setuju.
                </p>
              </div>
            </div>

            <div className={styles.checklistBox}>
              <label htmlFor="check-facts" className={styles.checkRow}>
                <input
                  id="check-facts"
                  type="checkbox"
                  className={styles.checkBoxInput}
                  checked={confirmFacts}
                  onChange={(e) => setConfirmFacts(e.target.checked)}
                />
                <span>Saya sudah memeriksa data pelapor, fakta, dan daftar bukti.</span>
              </label>

              <label htmlFor="check-privacy" className={styles.checkRow}>
                <input
                  id="check-privacy"
                  type="checkbox"
                  className={styles.checkBoxInput}
                  checked={confirmPrivacy}
                  onChange={(e) => setConfirmPrivacy(e.target.checked)}
                />
                <span>
                  Saya sudah memastikan data pribadi sensitif disensor ({redactedValues.length}{' '}
                  entitas ditandai <span className="monoCode">[DISENSOR]</span>).
                </span>
              </label>

              <label htmlFor="check-sandbox" className={styles.checkRow}>
                <input
                  id="check-sandbox"
                  type="checkbox"
                  className={styles.checkBoxInput}
                  checked={confirmSandbox}
                  onChange={(e) => setConfirmSandbox(e.target.checked)}
                />
                <span>
                  Saya setuju menyiapkan laporan uji ke kanal <strong>{targetChannel}</strong> (mode
                  simulasi uji).
                </span>
              </label>
            </div>

            {actionError && (
              <div className={`${styles.callout} ${styles.calloutDanger}`} role="alert">
                <span>{actionError}</span>
              </div>
            )}

            <button
              type="button"
              className={styles.primaryBtn}
              disabled={!allChecked || submitting || !drafts}
              onClick={() =>
                onApprove({
                  confirm_facts: confirmFacts,
                  confirm_privacy: confirmPrivacy,
                  confirm_sandbox: confirmSandbox,
                })
              }
            >
              <IconHitlGate size={17} />
              <span>{submitting ? 'Menjalankan...' : 'Setujui dan jalankan'}</span>
            </button>

            <div className={styles.secondaryActionsRow}>
              <button
                type="button"
                className={styles.copilotBtn}
                disabled={submitting}
                onClick={onOpenCopilot}
              >
                <IconCopilot size={16} />
                <span>Ubah draf (Asisten AI)</span>
              </button>

              <button
                type="button"
                className={styles.dangerBtn}
                disabled={submitting}
                onClick={onReject}
              >
                Tolak / Batalkan
              </button>
            </div>
          </section>
        </div>
      )}

      {/* Post-Execution Success Card (PRD Layar 8 & F6) */}
      {status === 'EXECUTED' && drafts && (
        <section className={`${styles.callout} ${styles.calloutSuccess}`} role="status">
          <div className={styles.calloutTitleRow}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
              <IconCheckCircle size={20} />
              <span>Ringkasan pengaduan siap</span>
            </span>
          </div>
          <p>Periksa kembali isinya. Gunakan tombol cetak untuk menyimpan sebagai PDF.</p>

          {(finalDocHash || executionReceipt) && (
            <div className={`${styles.hashCard} noPrint`}>
              {finalDocHash && (
                <>
                  <div className={styles.hashHeaderRow}>
                    <span className={styles.hashLabel}>Hash Dokumen Akhir</span>
                    <button
                      type="button"
                      className={styles.hashCopyBtn}
                      onClick={() => void copyText(finalDocHash, 'final-doc')}
                      aria-label="Salin hash dokumen akhir"
                    >
                      {copiedHashKey === 'final-doc' ? (
                        <>
                          <IconCheck size={12} />
                          <span>Tersalin</span>
                        </>
                      ) : (
                        <>
                          <IconCopy size={12} />
                          <span>Salin</span>
                        </>
                      )}
                    </button>
                  </div>
                  <div className={styles.hashValueRow} title={finalDocHash}>
                    {formatShortHash(finalDocHash)}
                  </div>
                </>
              )}
              {executionReceipt && (
                <div className={styles.hashMetaLine}>
                  ID Pengiriman:{' '}
                  <span className="monoCode">{formatShortHash(executionReceipt.message_id)}</span>
                  {' · '}
                  Mode Simulasi Aman
                </div>
              )}
            </div>
          )}

          <div
            className="noPrint"
            style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', marginTop: '8px' }}
          >
            <button
              type="button"
              className={styles.primaryBtn}
              onClick={() => triggerPrint(activeDocTab)}
            >
              <IconPrint size={17} />
              <span>
                {activeDocTab === 'ojk_statement'
                  ? 'Cetak Surat Pernyataan (PDF)'
                  : 'Unduh / Cetak Surat Pengaduan'}
              </span>
            </button>
            <button
              type="button"
              className={styles.secondaryBtn}
              onClick={() => void handleCopyAppkFormat()}
            >
              {copiedAppk ? <IconCheck size={17} /> : <IconCopy size={17} />}
              <span>{copiedAppk ? 'Format APPK Tersalin!' : 'Salin format portal APPK OJK'}</span>
            </button>
            <Link href="/bantuan" className={styles.secondaryBtn}>
              <span>Lihat panduan kanal pengaduan</span>
            </Link>
          </div>
        </section>
      )}

      {status === 'REJECTED' && (
        <div className={`${styles.callout} ${styles.calloutDanger}`} role="status">
          <div className={styles.calloutTitleRow}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '7px' }}>
              <IconAlert size={18} />
              <span>Eksekusi dihentikan oleh pengguna</span>
            </span>
          </div>
          <p>
            Tidak ada dokumen yang diterbitkan atau email yang dikirim keluar. Keputusan tercatat
            pada riwayat di bawah.
          </p>
        </div>
      )}

      {/* On-Screen Full-Black A4 Formal Letter Preview (No Kop Surat) */}
      {status === 'EXECUTED' && drafts && (
        <section className={`${styles.card} noPrint`} aria-labelledby="formal-preview-title">
          <div className={styles.calloutTitleRow}>
            <div>
              <h2 id="formal-preview-title" className={styles.cardTitle}>
                <IconFileText size={18} />
                <span>Pratinjau surat pengaduan (A4 tanpa kop)</span>
              </h2>
              <p className={styles.mutedText}>
                Sesuai standar surat warga pribadi (margin kiri 3 cm, sisi lain 2,5 cm) dengan
                kode lampiran L-01 s.d. L-04.
              </p>
            </div>
            <button
              type="button"
              className={styles.primaryBtn}
              onClick={() => triggerPrint(activeDocTab)}
            >
              <IconPrint size={16} />
              <span>
                {activeDocTab === 'ojk_statement'
                  ? 'Cetak Surat Pernyataan'
                  : 'Unduh / Cetak PDF'}
              </span>
            </button>
          </div>

          {/* 4 Official Track Selector Pills */}
          <div className={styles.trackRow} role="group" aria-label="Pilih jalur pengaduan resmi">
            {TRACK_OPTIONS.map((opt) => {
              const active = selectedTrack === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={active}
                  className={`${styles.trackBtn} ${active ? styles.trackBtnActive : ''}`}
                  onClick={() => handleSelectTrack(opt.id)}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {/* Collapsed-by-default 100% Browser-Local Optional Form */}
          <div>
            <button
              type="button"
              className={styles.localFormToggle}
              aria-expanded={showLocalForm}
              onClick={() => setShowLocalForm((prev) => !prev)}
            >
              <span>
                {showLocalForm
                  ? 'Sembunyikan isian identitas & detail pinjaman'
                  : 'Lengkapi data surat (opsional, hanya di browser)'}
              </span>
            </button>

            {showLocalForm && (
              <div className={styles.localFormPanel}>
                <p className={styles.localFormNote}>
                  Data ini hanya diisi di browser untuk pratinjau/cetak PDF dan tidak pernah
                  dikirim ke server. Kolom yang kosong otomatis dicetak sebagai garis isian tulis
                  tangan.
                </p>

                <div className={styles.localFormGrid}>
                  <label className={styles.localFormField}>
                    <span>Kota Surat</span>
                    <input
                      type="text"
                      className={styles.localFormInput}
                      placeholder="Contoh: Semarang"
                      value={letterDetails.city}
                      onChange={(e) => updateDetail('city', e.target.value)}
                    />
                  </label>
                  <label className={styles.localFormField}>
                    <span>Nama Lengkap Sesuai KTP</span>
                    <input
                      type="text"
                      className={styles.localFormInput}
                      placeholder="Kosongkan untuk tulis tangan"
                      value={letterDetails.reporterName}
                      onChange={(e) => updateDetail('reporterName', e.target.value)}
                    />
                  </label>
                  <label className={styles.localFormField}>
                    <span>NIK (16 digit)</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={16}
                      className={styles.localFormInput}
                      placeholder="Opsional"
                      value={letterDetails.reporterNik}
                      onChange={(e) => updateDetail('reporterNik', e.target.value)}
                    />
                  </label>
                  <label className={styles.localFormField}>
                    <span>No. HP / WhatsApp Aktif</span>
                    <input
                      type="text"
                      className={styles.localFormInput}
                      placeholder="08xx-xxxx-xxxx"
                      value={letterDetails.reporterPhone}
                      onChange={(e) => updateDetail('reporterPhone', e.target.value)}
                    />
                  </label>
                  <label className={styles.localFormField}>
                    <span>Alamat Domisili Lengkap</span>
                    <input
                      type="text"
                      className={styles.localFormInput}
                      placeholder="Jalan, RT/RW, Kelurahan, Kota"
                      value={letterDetails.reporterAddress}
                      onChange={(e) => updateDetail('reporterAddress', e.target.value)}
                    />
                  </label>
                  <label className={styles.localFormField}>
                    <span>Email Aktif</span>
                    <input
                      type="email"
                      className={styles.localFormInput}
                      placeholder="nama@contoh.id"
                      value={letterDetails.reporterEmail}
                      onChange={(e) => updateDetail('reporterEmail', e.target.value)}
                    />
                  </label>
                  <label className={styles.localFormField}>
                    <span>Nama Perusahaan Penyelenggara</span>
                    <input
                      type="text"
                      className={styles.localFormInput}
                      placeholder="Misal: PT ..."
                      value={letterDetails.companyName}
                      onChange={(e) => updateDetail('companyName', e.target.value)}
                    />
                  </label>
                  <label className={styles.localFormField}>
                    <span>ID Pinjaman / Nomor Kontrak</span>
                    <input
                      type="text"
                      className={styles.localFormInput}
                      placeholder="Kosongkan untuk tanda (-)"
                      value={letterDetails.loanId}
                      onChange={(e) => updateDetail('loanId', e.target.value)}
                    />
                  </label>
                  <label className={styles.localFormField}>
                    <span>Tanggal Pencairan</span>
                    <input
                      type="text"
                      className={styles.localFormInput}
                      placeholder="Contoh: 10 Desember 2026"
                      value={letterDetails.disbursementDate}
                      onChange={(e) => updateDetail('disbursementDate', e.target.value)}
                    />
                  </label>
                  <label className={styles.localFormField}>
                    <span>Nominal Pinjaman (Rp)</span>
                    <input
                      type="text"
                      className={styles.localFormInput}
                      placeholder="Contoh: 2.500.000"
                      value={letterDetails.loanAmount}
                      onChange={(e) => updateDetail('loanAmount', e.target.value)}
                    />
                  </label>
                  <label className={styles.localFormField}>
                    <span>Tanggal Jatuh Tempo</span>
                    <input
                      type="text"
                      className={styles.localFormInput}
                      placeholder="Contoh: 10 Januari 2027"
                      value={letterDetails.dueDate}
                      onChange={(e) => updateDetail('dueDate', e.target.value)}
                    />
                  </label>
                  <label className={styles.localFormField}>
                    <span>Kontak / Akun Penagih (Override)</span>
                    <input
                      type="text"
                      className={styles.localFormInput}
                      placeholder="Otomatis dari bukti bila kosong"
                      value={letterDetails.collectorContacts}
                      onChange={(e) => updateDetail('collectorContacts', e.target.value)}
                    />
                  </label>

                  {activeTrackMeta.showIllegalFields && (
                    <label className={`${styles.localFormField} ${styles.localFormSpan2}`}>
                      <span>Rekening / E-Wallet Penampung atau Tautan Unduhan</span>
                      <input
                        type="text"
                        className={styles.localFormInput}
                        placeholder="Nomor rekening, e-wallet, atau URL APK ilegal"
                        value={letterDetails.illegalAccountOrLink}
                        onChange={(e) => updateDetail('illegalAccountOrLink', e.target.value)}
                      />
                    </label>
                  )}

                  {activeTrackMeta.showPriorReport && (
                    <>
                      <label className={styles.localFormField}>
                        <span>Tanggal Lapor Awal ke Penyelenggara</span>
                        <input
                          type="text"
                          className={styles.localFormInput}
                          placeholder="Contoh: 20 Desember 2026"
                          value={letterDetails.priorReportDate}
                          onChange={(e) => updateDetail('priorReportDate', e.target.value)}
                        />
                      </label>
                      <label className={styles.localFormField}>
                        <span>Nomor Tiket Pengaduan Awal</span>
                        <input
                          type="text"
                          className={styles.localFormInput}
                          placeholder="Misal: CS-2026-0912"
                          value={letterDetails.priorTicketNumber}
                          onChange={(e) => updateDetail('priorTicketNumber', e.target.value)}
                        />
                      </label>
                      <label className={`${styles.localFormField} ${styles.localFormSpan2}`}>
                        <span>Status / Jawaban Pengaduan Awal</span>
                        <input
                          type="text"
                          className={styles.localFormInput}
                          placeholder="Misal: Belum direspons setelah 5 hari kerja"
                          value={letterDetails.priorReportResult}
                          onChange={(e) => updateDetail('priorReportResult', e.target.value)}
                        />
                      </label>
                    </>
                  )}
                </div>

                <div className={styles.localCheckGroup}>
                  <label className={styles.localCheckRow}>
                    <input
                      type="checkbox"
                      checked={letterDetails.isRepresented}
                      onChange={(e) => updateDetail('isRepresented', e.target.checked)}
                    />
                    <span>Pengaduan diwakilkan oleh kuasa / wali (sertakan surat kuasa di L-01)</span>
                  </label>
                  {letterDetails.isRepresented && (
                    <div className={styles.localFormGrid}>
                      <label className={styles.localFormField}>
                        <span>Nama Kuasa / Wali</span>
                        <input
                          type="text"
                          className={styles.localFormInput}
                          value={letterDetails.representativeName}
                          onChange={(e) => updateDetail('representativeName', e.target.value)}
                        />
                      </label>
                      <label className={styles.localFormField}>
                        <span>NIK Kuasa / Wali</span>
                        <input
                          type="text"
                          maxLength={16}
                          className={styles.localFormInput}
                          value={letterDetails.representativeNik}
                          onChange={(e) => updateDetail('representativeNik', e.target.value)}
                        />
                      </label>
                    </div>
                  )}
                  <label className={styles.localCheckRow}>
                    <input
                      type="checkbox"
                      checked={letterDetails.hasCallRecording}
                      onChange={(e) => updateDetail('hasCallRecording', e.target.checked)}
                    />
                    <span>Sertakan L-03 (Rekaman panggilan suara atau video intimidasi)</span>
                  </label>
                  <label className={styles.localCheckRow}>
                    <input
                      type="checkbox"
                      checked={letterDetails.hasTransactionProof}
                      onChange={(e) => updateDetail('hasTransactionProof', e.target.checked)}
                    />
                    <span>Sertakan L-04 (Bukti perjanjian, pencairan, atau mutasi pembayaran)</span>
                  </label>
                </div>
              </div>
            )}
          </div>

          {/* Standalone Document Switcher for APPK OJK */}
          {selectedTrack === 'legal_ojk' && (
            <div className={styles.docTabRow} role="tablist" aria-label="Pilih dokumen APPK OJK">
              <button
                type="button"
                role="tab"
                aria-selected={activeDocTab === 'complaint'}
                className={`${styles.trackBtn} ${activeDocTab === 'complaint' ? styles.trackBtnActive : ''}`}
                onClick={() => setActiveDocTab('complaint')}
              >
                Surat Pengaduan Utama
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeDocTab === 'ojk_statement'}
                className={`${styles.trackBtn} ${activeDocTab === 'ojk_statement' ? styles.trackBtnActive : ''}`}
                onClick={() => setActiveDocTab('ojk_statement')}
              >
                Surat Pernyataan Bermeterai Rp10.000 (Terpisah)
              </button>
            </div>
          )}

          {activeDocTab === 'ojk_statement' && selectedTrack === 'legal_ojk' ? (
            <>
              <OjkStatementLetter
                mode="screen"
                printDate={printDate}
                caseRef={shortRef}
                appName={appNameDisplay}
                companyName={companyNameDisplay}
                details={letterDetails}
              />
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '10px' }}>
                <button
                  type="button"
                  className={styles.secondaryBtn}
                  onClick={() => triggerPrint('complaint')}
                >
                  <IconPrint size={16} />
                  <span>Cetak Surat Pengaduan Utama (PDF)</span>
                </button>
                <button
                  type="button"
                  className={styles.primaryBtn}
                  onClick={() => triggerPrint('ojk_statement')}
                >
                  <IconPrint size={16} />
                  <span>Cetak Surat Pernyataan Bermeterai (PDF Terpisah)</span>
                </button>
              </div>
            </>
          ) : (
            <FormalComplaintLetter
              mode="screen"
              caseId={caseId}
              printDate={printDate}
              drafts={drafts}
              legality={legality}
              analyses={analyses}
              timeline={timeline}
              track={selectedTrack}
              details={letterDetails}
              attachmentNames={attachmentNames}
              evidences={evidences}
              regulations={regulations}
              redactedValues={redactedValues}
              reviewerNote={reviewerNote}
              finalDocHash={finalDocHash}
            />
          )}
        </section>
      )}

      {/* Audit Trail Timeline (PRD F6 & Layar 8) */}
      {isTerminal && auditLogs.length > 0 && (
        <section
          id="audit-trail-anchor"
          className={`${styles.card} noPrint`}
          aria-labelledby="audit-trail-title"
        >
          <h2 id="audit-trail-title" className={styles.cardTitle}>
            <IconShieldSeal size={18} />
            <span>Riwayat keputusan</span>
          </h2>
          <ol
            style={{
              listStyle: 'none',
              margin: 0,
              padding: 0,
              display: 'flex',
              flexDirection: 'column',
              gap: '10px',
            }}
          >
            {auditLogs.map((entry, idx) => {
              const gateLabel = GATE_LABELS[entry.gate_name] || 'Tahap persetujuan';
              const pillClass =
                entry.decision === 'APPROVED'
                  ? styles.pillSuccess
                  : entry.decision === 'REJECTED'
                    ? styles.pillDanger
                    : styles.pillIndigo;
              const key = `${entry.gate_name}-${idx}`;
              return (
                <li
                  key={key}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '4px',
                    padding: '10px 12px',
                    borderRadius: '10px',
                    border: '1px solid var(--border-subtle)',
                    background: 'var(--bg-canvas)',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '8px',
                    }}
                  >
                    <strong style={{ fontSize: '0.86rem' }}>{gateLabel}</strong>
                    <span className={`${styles.statusPill} ${pillClass}`}>
                      {DECISION_LABELS[entry.decision] || entry.decision}
                    </span>
                  </div>
                  <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
                    {formatAuditTime(entry.decided_at)} · {entry.redacted_count} data disensor
                  </div>
                  {entry.reviewer_note && (
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-primary)' }}>
                      Catatan: {entry.reviewer_note}
                    </div>
                  )}
                  {entry.document_hash && (
                    <div
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        fontSize: '0.72rem',
                        color: 'var(--text-muted)',
                      }}
                    >
                      <span className="monoCode" title={entry.document_hash}>
                        Hash: {formatShortHash(entry.document_hash)}
                      </span>
                      <button
                        type="button"
                        onClick={() => void copyText(entry.document_hash || '', key)}
                        aria-label={`Salin hash audit ${gateLabel}`}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '3px',
                          padding: '2px 6px',
                          border: '1px solid var(--border-subtle)',
                          borderRadius: '5px',
                          background: 'var(--bg-surface)',
                          color: 'var(--text-secondary)',
                          fontSize: '0.66rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        {copiedHashKey === key ? (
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
                </li>
              );
            })}
          </ol>
        </section>
      )}

      {/* Single Active Printable A4 Document */}
      {status === 'EXECUTED' &&
        drafts &&
        (printTarget === 'ojk_statement' && selectedTrack === 'legal_ojk' ? (
          <OjkStatementLetter
            mode="print"
            printDate={printDate}
            caseRef={shortRef}
            appName={appNameDisplay}
            companyName={companyNameDisplay}
            details={letterDetails}
          />
        ) : (
          <FormalComplaintLetter
            mode="print"
            caseId={caseId}
            printDate={printDate}
            drafts={drafts}
            legality={legality}
            analyses={analyses}
            timeline={timeline}
            track={selectedTrack}
            details={letterDetails}
            attachmentNames={attachmentNames}
            evidences={evidences}
            regulations={regulations}
            redactedValues={redactedValues}
            reviewerNote={reviewerNote}
            finalDocHash={finalDocHash}
          />
        ))}

      {!isTerminal && (
        <footer className={styles.stepFooter}>
          <button type="button" className={styles.secondaryBtn} onClick={onPrevStep}>
            <IconArrowLeft size={16} />
            <span>Kembali ke periksa data</span>
          </button>
        </footer>
      )}
    </div>
  );
}
