'use client';

import { useState } from 'react';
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
  AuditRecord,
  CaseStatus,
  DraftPackage,
  EvidenceInputPayload,
  ExecutionReceipt,
  RegulationChunk,
} from '../services/agentApi';
import { formatShortHash } from '../utils/hash';
import { applyPreviewRedaction } from '../utils/redaction';
import styles from '../cases/[caseId]/workspace.module.css';

interface ApprovalActionCenterProps {
  status: CaseStatus;
  drafts: DraftPackage | null;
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

export function ApprovalActionCenter({
  status,
  drafts,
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
  const [printDate] = useState(() =>
    new Intl.DateTimeFormat('id-ID', {
      dateStyle: 'long',
      timeZone: 'Asia/Jakarta',
    }).format(new Date()),
  );

  const isTerminal = status === 'EXECUTED' || status === 'REJECTED';
  const allChecked = confirmFacts && confirmPrivacy && confirmSandbox;
  const targetChannel = drafts?.email_recipient_channel || 'Satgas PASTI / OJK';
  const recipientTitle = 'Tim Layanan Pengaduan & Perlindungan Konsumen';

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
    const attachmentLines = attachmentNames.map((name, index) => {
      const sha = hashByFileName.get(name);
      return sha ? `${index + 1}. ${name} (SHA-256: ${formatShortHash(sha)})` : `${index + 1}. ${name}`;
    });
    const formatted = [
      'LAPORAN RINGKASAN PENGADUAN',
      `Tanggal: ${printDate}`,
      `Yth. ${recipientTitle}`,
      `Tujuan: ${applyPreviewRedaction(targetChannel, redactedValues)}`,
      `Perihal: ${applyPreviewRedaction(drafts.pdf_summary_title, redactedValues)}`,
      '',
      'Dengan hormat,',
      'Saya menyampaikan pengaduan terkait aktivitas penagihan sebagaimana dirangkum berikut ini. Mohon dilakukan peninjauan dan tindak lanjut sesuai kewenangan.',
      '',
      'KRONOLOGI SINGKAT',
      redactedChronology,
      '',
      'DASAR REGULASI TERKAIT',
      ...regulationLines,
      '',
      'LAMPIRAN BUKTI',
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
              ? 'Ringkasan pengaduan, jejak integritas SHA-256, dan riwayat keputusan Anda sudah siap.'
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
              <span>Disetujui manusia</span>
            </>
          ) : (
            <>
              <IconHitlGate size={15} />
              <span>Checkpoint</span>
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
                <span>Ringkasan pengaduan disiapkan untuk kamu periksa</span>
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
                  Tidak ada yang dikirim sebelum kamu setuju.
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
                <span>Revisi lewat Co-Pilot</span>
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
            <div
              className="noPrint"
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                gap: '10px',
                padding: '10px 12px',
                borderRadius: '10px',
                border: '1px solid var(--border-subtle)',
                background: 'var(--bg-surface)',
                marginTop: '6px',
                fontSize: '0.8rem',
              }}
            >
              {finalDocHash && (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <strong>Hash Dokumen Akhir:</strong>
                  <span className="monoCode" title={finalDocHash}>
                    {formatShortHash(finalDocHash)}
                  </span>
                  <button
                    type="button"
                    onClick={() => void copyText(finalDocHash, 'final-doc')}
                    aria-label="Salin hash dokumen akhir"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      padding: '3px 7px',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: '6px',
                      background: 'var(--bg-canvas)',
                      color: 'var(--text-secondary)',
                      fontSize: '0.7rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    {copiedHashKey === 'final-doc' ? (
                      <>
                        <IconCheck size={12} />
                        <span>Tersalin</span>
                      </>
                    ) : (
                      <>
                        <IconCopy size={12} />
                        <span>Salin Hash</span>
                      </>
                    )}
                  </button>
                </span>
              )}
              {executionReceipt && (
                <span style={{ color: 'var(--text-secondary)' }}>
                  Ref: <span className="monoCode">{formatShortHash(executionReceipt.message_id)}</span>
                  {' · '}
                  Mode uji simulasi
                </span>
              )}
            </div>
          )}

          <div
            className="noPrint"
            style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', marginTop: '8px' }}
          >
            <button type="button" className={styles.primaryBtn} onClick={() => window.print()}>
              <IconPrint size={17} />
              <span>Unduh / Cetak PDF</span>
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
              <span>Pelajari kanal pengaduan yang tepat</span>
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

      {/* Audit Trail Timeline (PRD F6 & Layar 8) */}
      {isTerminal && auditLogs.length > 0 && (
        <section className={`${styles.card} noPrint`} aria-labelledby="audit-trail-title">
          <h2 id="audit-trail-title" className={styles.cardTitle}>
            <IconShieldSeal size={18} />
            <span>Riwayat Keputusan &amp; Audit Trail</span>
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
              const gateLabel = GATE_LABELS[entry.gate_name] || entry.gate_name;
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

      {/* Formal Printable Complaint Document */}
      {status === 'EXECUTED' && drafts && (
        <article className="printDocument" aria-label="Ringkasan pengaduan untuk dicetak">
          <header className="printLetterhead">
            <div className="printBrandMark">B</div>
            <div>
              <p className="printBrandName">BUKTITAGIH AI</p>
              <p className="printBrandSub">Dokumen Pendukung Pengaduan Konsumen</p>
            </div>
            <span className="printReviewStamp">DITINJAU PELAPOR</span>
          </header>
          <h1 className="printTitle">SURAT RINGKASAN PENGADUAN</h1>
          <p className="printDate">Disusun pada {printDate}</p>
          <dl className="printLetterMeta">
            <div>
              <dt>Yth.</dt>
              <dd>{recipientTitle}</dd>
            </div>
            <div>
              <dt>Tujuan</dt>
              <dd>{applyPreviewRedaction(targetChannel, redactedValues)}</dd>
            </div>
            <div>
              <dt>Perihal</dt>
              <dd>{applyPreviewRedaction(drafts.pdf_summary_title, redactedValues)}</dd>
            </div>
          </dl>
          <section className="printSection">
            <h2>Isi pengaduan</h2>
            <p>Dengan hormat,</p>
            <p>
              Saya menyampaikan pengaduan terkait aktivitas penagihan sebagaimana dirangkum di bawah
              ini. Mohon kiranya dilakukan peninjauan dan tindak lanjut sesuai kewenangan yang
              berlaku.
            </p>
            <p>
              Ringkasan ini disusun dari bukti yang dipilih pelapor. Seluruh keterangan telah
              diperiksa kembali sebelum digunakan.
            </p>
          </section>
          <section className="printSection">
            <h2>Kronologi singkat</h2>
            <p className="printChronology">
              {applyPreviewRedaction(drafts.pdf_chronology, redactedValues)}
            </p>
          </section>
          {regulations.length > 0 && (
            <section className="printSection">
              <h2>Dasar regulasi terkait</h2>
              <ol className="printAttachments">
                {regulations.map((reg) => (
                  <li key={reg.chunk_id}>
                    <strong>
                      {reg.law}, {reg.article}
                    </strong>
                    : {reg.note}
                  </li>
                ))}
              </ol>
            </section>
          )}
          <section className="printSection">
            <h2>Lampiran</h2>
            {attachmentNames.length > 0 ? (
              <ol className="printAttachments">
                {attachmentNames.map((name, index) => {
                  const sha = hashByFileName.get(name);
                  return (
                    <li key={`${name}-${index}`}>
                      {name}
                      {sha ? ` (SHA-256: ${formatShortHash(sha)})` : ''}
                    </li>
                  );
                })}
              </ol>
            ) : (
              <p>Daftar berkas pendukung yang dipilih pelapor.</p>
            )}
          </section>
          <div className="printClosing">
            <p>
              Demikian pengaduan ini disampaikan. Atas perhatian dan tindak lanjutnya, saya ucapkan
              terima kasih.
            </p>
            <p>
              Hormat saya,
              <br />
              <strong>Pelapor</strong>
            </p>
          </div>
          <footer className="printDisclaimer">
            Dokumen ini merupakan ringkasan pendukung yang disusun dari informasi pelapor; bukan
            surat resmi instansi dan bukan penetapan hukum. Pastikan seluruh isi dan lampiran telah
            diperiksa sebelum digunakan.
            {finalDocHash ? ` | Hash Dokumen: ${formatShortHash(finalDocHash)}` : ''}
          </footer>
        </article>
      )}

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
