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
import { AuditRecord, CaseStatus, DraftPackage, ExecutionReceipt } from '../services/agentApi';
import { applyPreviewRedaction } from '../utils/redaction';
import styles from '../cases/[caseId]/workspace.module.css';

interface ApprovalActionCenterProps {
  caseId: string;
  status: CaseStatus;
  drafts: DraftPackage | null;
  recipientEmail: string;
  reviewerNote: string;
  redactedValues: string[];
  auditLogs: AuditRecord[];
  executionReceipt: ExecutionReceipt | null;
  submitting: boolean;
  actionError: string;
  documentHashHint: string;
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

function formatAuditTimestamp(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  try {
    return `${new Intl.DateTimeFormat('id-ID', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: 'Asia/Jakarta',
    }).format(date)} WIB`;
  } catch {
    return value;
  }
}

export function ApprovalActionCenter({
  caseId,
  status,
  drafts,
  recipientEmail,
  reviewerNote,
  redactedValues,
  auditLogs,
  executionReceipt,
  submitting,
  actionError,
  documentHashHint,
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

  const isTerminal = status === 'EXECUTED' || status === 'REJECTED';
  const allChecked = confirmFacts && confirmPrivacy && confirmSandbox;
  const targetChannel = drafts?.email_recipient_channel || 'Satgas PASTI / OJK';
  const displayEmail = recipientEmail.trim() || 'satgas-uji@contoh.id (Sandbox)';
  const shortHash =
    documentHashHint && documentHashHint.length >= 12
      ? `${documentHashHint.slice(0, 6)}...${documentHashHint.slice(-4)}`
      : '9f84c2...e10a';
  const finalDocumentHash =
    [...auditLogs].reverse().find((log) => Boolean(log.document_hash))?.document_hash || null;

  const handleCopyAppkFormat = async () => {
    if (!drafts) return;
    const redactedChronology = applyPreviewRedaction(drafts.pdf_chronology, redactedValues);
    const formatted = [
      `=== RINGKASAN PENGADUAN KONSUMEN (${caseId}) ===`,
      `Kanal Tujuan: ${drafts.email_recipient_channel}`,
      `Judul: ${applyPreviewRedaction(drafts.pdf_summary_title, redactedValues)}`,
      '',
      redactedChronology,
      '',
      `Hash Berkas: ${documentHashHint || shortHash}`,
      `Hash Dokumen Akhir: ${finalDocumentHash || '-'}`,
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
            Kasus #{caseId} ·{' '}
            {status === 'EXECUTED'
              ? 'Paket pengaduan telah disetujui manusia dan dieksekusi ke sandbox.'
              : status === 'REJECTED'
                ? 'Laporan ditolak oleh peninjau dan tidak ada data yang dikirim.'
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

      {/* Pre-Execution HITL Gate 2 (docs/UI.pdf Page 2 & 6) */}
      {!isTerminal && (
        <div className={styles.twoColGrid}>
          {/* Left Card: Yang akan dijalankan */}
          <section className={styles.card} aria-labelledby="will-run-title">
            <h2 id="will-run-title" className={styles.cardTitle}>
              Yang akan dijalankan
            </h2>

            <div className={styles.actionList}>
              <div className={styles.actionListItem}>
                <IconFileText size={18} className={styles.actionListIcon} />
                <span>1 berkas PDF pengaduan dibuat dengan stempel HITL</span>
              </div>
              <div className={styles.actionListItem}>
                <IconMail size={18} className={styles.actionListIcon} />
                <span>
                  1 email dikirim ke <span className="monoCode">{displayEmail}</span>
                </span>
              </div>
              <div className={styles.actionListItem}>
                <IconShieldSeal size={18} className={styles.actionListIcon} />
                <span>
                  Hash dokumen <span className="monoCode">{shortHash}</span> dicatat ke audit trail
                </span>
              </div>
            </div>

            <div className={styles.formStack} style={{ paddingTop: '6px' }}>
              <div className={styles.fieldGroup}>
                <label htmlFor="gate2-recipient" className={styles.fieldLabel}>
                  Email tujuan uji / sandbox (domain instansi dialihkan ke Sandbox)
                </label>
                <input
                  id="gate2-recipient"
                  type="email"
                  className={styles.textInput}
                  placeholder="demo-sandbox@buktitagih.local"
                  value={recipientEmail}
                  onChange={(e) => onChangeRecipientEmail(e.target.value)}
                />
              </div>

              <div className={styles.fieldGroup}>
                <label htmlFor="gate2-note" className={styles.fieldLabel}>
                  Catatan peninjau (opsional, masuk audit trail)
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

          {/* Right Card: Amber Checkpoint Anda (docs/UI.pdf Page 6) */}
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
                  Saya setuju mengirim laporan uji ke kanal <strong>{targetChannel}</strong>{' '}
                  (Sandbox).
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

      {/* Post-Execution Success Card (PRD Layar 8) */}
      {executionReceipt && (
        <section className={`${styles.callout} ${styles.calloutSuccess}`} role="status">
          <div className={styles.calloutTitleRow}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
              <IconCheckCircle size={20} />
              <span>
                Eksekusi berhasil (HTTP {executionReceipt.http_status} OK · {executionReceipt.mode})
              </span>
            </span>
          </div>
          <p>
            Penerima: <span className="monoCode">{executionReceipt.recipient}</span>
            {executionReceipt.sandbox_diverted
              ? ' (Dialihkan otomatis ke Sandbox agar aman tanpa spam ke instansi).'
              : '.'}
          </p>
          <p className="monoCode">
            Message ID: {executionReceipt.message_id} · Hash Berkas: {shortHash}
          </p>
          {finalDocumentHash && (
            <p className="monoCode" style={{ wordBreak: 'break-all' }}>
              Hash Dokumen Akhir: {finalDocumentHash}
            </p>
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
          <p>Tidak ada PDF yang diterbitkan atau email yang dikirim keluar. Keputusan dicatat di audit trail.</p>
        </div>
      )}

      {/* Audit Trail Timeline */}
      {auditLogs.length > 0 && (
        <section className={styles.card} aria-labelledby="audit-title">
          <h2 id="audit-title" className={styles.cardTitle}>
            <span>Jejak audit (Audit Trail)</span>
          </h2>
          <div className={styles.auditTimeline}>
            {auditLogs.map((log, i) => (
              <div key={`${log.decided_at}-${i}`} className={styles.auditRow}>
                <div className={styles.auditInfo}>
                  <div>
                    <strong className="monoCode">{log.gate_name}</strong> ·{' '}
                    <strong>{log.decision}</strong>
                    {log.reviewer_note ? ` — ${log.reviewer_note}` : ''}
                  </div>
                  <div className={styles.auditMeta}>
                    <span>{formatAuditTimestamp(log.decided_at)}</span>
                    <span>Aktor: {log.actor || 'human:pelapor-anonim'}</span>
                    {log.action && <span>Aksi: {log.action}</span>}
                    {log.result && <span>Hasil: {log.result}</span>}
                  </div>
                  {log.document_hash && (
                    <div className={styles.auditHash}>
                      Hash dokumen akhir: <span className="monoCode">{log.document_hash}</span>
                    </div>
                  )}
                </div>
                <span className={`${styles.statusPill} ${styles.pillNeutral} tabularNums`}>
                  {log.redacted_count} PII disensor
                </span>
              </div>
            ))}
          </div>
        </section>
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
