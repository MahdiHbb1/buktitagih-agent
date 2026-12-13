'use client';

import { ReactNode, useState } from 'react';
import {
  IconAlert,
  IconArrowLeft,
  IconCheck,
  IconCopilot,
  IconCopy,
  IconFileText,
  IconHitlGate,
  IconMail,
  IconPrint,
} from './BuktiIcons';
import { AuditRecord, CaseStatus, DraftPackage, ExecutionReceipt } from '../services/agentApi';
import styles from '../cases/[caseId]/workspace.module.css';

interface ApprovalActionCenterProps {
  status: CaseStatus;
  drafts: DraftPackage | null;
  recipientEmail: string;
  reviewerNote: string;
  redactedValues: string[];
  auditLogs: AuditRecord[];
  executionReceipt: ExecutionReceipt | null;
  submitting: boolean;
  actionError: string;
  onChangeRecipientEmail: (val: string) => void;
  onChangeReviewerNote: (val: string) => void;
  onOpenCopilot: () => void;
  onApprove: () => void;
  onReject: () => void;
  onPrevStep: () => void;
}

type DraftTab = 'pdf' | 'email' | 'reply';

function applyPreviewRedaction(text: string, values: string[]): string {
  let out = text;
  const sorted = [...new Set(values.map((v) => v.trim()).filter(Boolean))].sort(
    (a, b) => b.length - a.length,
  );
  for (const val of sorted) {
    out = out.split(val).join('[DISENSOR]');
  }
  return out;
}

function renderRedactedSpans(text: string): ReactNode {
  const parts = text.split(/(\[DISENSOR\])/g);
  return parts.map((part, idx) =>
    part === '[DISENSOR]' ? (
      <mark key={idx} className={styles.redactedMark}>
        [DISENSOR]
      </mark>
    ) : (
      part
    ),
  );
}

function formatAppkOjkText(drafts: DraftPackage, values: string[]): string {
  const title = applyPreviewRedaction(drafts.pdf_summary_title, values);
  const subject = applyPreviewRedaction(drafts.email_subject, values);
  const body = applyPreviewRedaction(drafts.email_body, values);
  const chronology = applyPreviewRedaction(drafts.pdf_chronology, values);
  return [
    '=== FORMAT RINGKAS PORTAL PENGADUAN APPK OJK (kontak157.ojk.go.id) ===',
    `Judul Laporan: ${title}`,
    `Kanal Rekomendasi: ${drafts.email_recipient_channel}`,
    `Subjek Ringkas: ${subject}`,
    '',
    '--- RINGKASAN KRONOLOGI & PASAL ---',
    chronology,
    '',
    '--- URAIAN PENGADUAN ---',
    body,
  ].join('\n');
}

export function ApprovalActionCenter({
  status,
  drafts,
  recipientEmail,
  reviewerNote,
  redactedValues,
  auditLogs,
  executionReceipt,
  submitting,
  actionError,
  onChangeRecipientEmail,
  onChangeReviewerNote,
  onOpenCopilot,
  onApprove,
  onReject,
  onPrevStep,
}: ApprovalActionCenterProps) {
  const [activeTab, setActiveTab] = useState<DraftTab>('pdf');
  const [checkFacts, setCheckFacts] = useState(false);
  const [checkPii, setCheckPii] = useState(false);
  const [checkSandbox, setCheckSandbox] = useState(false);
  const [copiedAppk, setCopiedAppk] = useState(false);

  const isTerminal = status === 'EXECUTED' || status === 'REJECTED';
  const allConfirmed = checkFacts && checkPii && checkSandbox;

  const handleCopyAppk = async () => {
    if (!drafts || typeof navigator === 'undefined' || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(formatAppkOjkText(drafts, redactedValues));
      setCopiedAppk(true);
      window.setTimeout(() => setCopiedAppk(false), 2600);
    } catch {
      setCopiedAppk(false);
    }
  };

  return (
    <section className={styles.sheet} aria-labelledby="step3-heading">
      <header className={styles.sheetHeader}>
        <h2 id="step3-heading" className={styles.sheetTitle}>
          <IconHitlGate size={22} />
          <span>Langkah 3: Tinjau Draf &amp; Persetujuan Kirim</span>
        </h2>
        <p className={styles.sheetLead}>
          Periksa ketiga format draf di bawah ini. Tidak ada laporan yang dikirim keluar sebelum
          Anda menekan tombol persetujuan akhir.
        </p>
      </header>

      {!drafts ? (
        <p className={styles.mutedText}>Menunggu agen menyelesaikan penyusunan draf laporan...</p>
      ) : (
        <>
          <div className={styles.segmentedTrack} role="tablist" aria-label="Pratinjau draf laporan">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'pdf'}
              className={`${styles.tabBtn} ${activeTab === 'pdf' ? styles.tabBtnActive : ''}`}
              onClick={() => setActiveTab('pdf')}
            >
              Ringkasan Paket PDF
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'email'}
              className={`${styles.tabBtn} ${activeTab === 'email' ? styles.tabBtnActive : ''}`}
              onClick={() => setActiveTab('email')}
            >
              Email Pengaduan ({drafts.email_recipient_channel})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'reply'}
              className={`${styles.tabBtn} ${activeTab === 'reply' ? styles.tabBtnActive : ''}`}
              onClick={() => setActiveTab('reply')}
            >
              Balasan ke Penagih
            </button>
          </div>

          {activeTab === 'reply' ? (
            <div role="tabpanel" className={styles.previewDocument}>
              {drafts.reply_draft_to_collector}
            </div>
          ) : (
            <div role="tabpanel" className={styles.paperPreviewSheet}>
              <div className={styles.paperPreviewHead}>
                <span className={styles.paperPreviewTitle}>
                  {activeTab === 'pdf'
                    ? 'PRATINJAU BERKAS RESMI · SIAP AUDIT'
                    : `EMAIL PENGADUAN (${drafts.email_recipient_channel})`}
                </span>
                <span className={styles.paperPreviewCount}>
                  {redactedValues.length} data pribadi disensor
                </span>
              </div>
              <div className={styles.paperPreviewBody}>
                {activeTab === 'pdf' ? (
                  <>
                    <strong>{renderRedactedSpans(applyPreviewRedaction(drafts.pdf_summary_title, redactedValues))}</strong>
                    {'\n\n'}
                    {renderRedactedSpans(applyPreviewRedaction(drafts.pdf_chronology, redactedValues))}
                  </>
                ) : (
                  <>
                    <strong>
                      Subjek:{' '}
                      {renderRedactedSpans(applyPreviewRedaction(drafts.email_subject, redactedValues))}
                    </strong>
                    {'\n\n'}
                    {renderRedactedSpans(applyPreviewRedaction(drafts.email_body, redactedValues))}
                  </>
                )}
              </div>
            </div>
          )}

          <div className={styles.previewUtilityRow}>
            <p className={styles.privacyDisclosure}>
              <strong>Transparansi Privasi (UU PDP 27/2022):</strong> Penyensoran{' '}
              <span className="monoCode">[DISENSOR]</span> diterapkan sesudah ekstraksi bukti dan
              sebelum ekspor PDF, email sandbox, serta salinan APPK OJK. Simulasi demo menggunakan
              100% data fiktif.
            </p>
            <button
              type="button"
              className={styles.btnSecondary}
              onClick={handleCopyAppk}
            >
              {copiedAppk ? <IconCheck size={16} /> : <IconCopy size={16} />}
              <span>{copiedAppk ? 'Tersalin ke Clipboard' : 'Salin Format Portal APPK OJK'}</span>
            </button>
          </div>

          {!isTerminal && (
            <div className={styles.subSection}>
              <h3 className={styles.subTitle}>
                <IconFileText size={18} />
                <span>Pengesahan &amp; Pengiriman</span>
              </h3>

              <div className={styles.formGrid}>
                <div className={styles.fieldGroup}>
                  <label htmlFor="gate2-email" className={styles.fieldLabel}>
                    Email Tujuan (Domain regulator otomatis masuk ke Sandbox Demo)
                  </label>
                  <input
                    id="gate2-email"
                    name="recipient_email"
                    type="email"
                    className={styles.textInput}
                    placeholder="demo-sandbox@buktitagih.local"
                    value={recipientEmail}
                    onChange={(e) => onChangeRecipientEmail(e.target.value)}
                  />
                </div>

                <div className={styles.fieldGroup}>
                  <label htmlFor="gate2-note" className={styles.fieldLabel}>
                    Catatan Peninjau (Dicatat ke Jejak Audit)
                  </label>
                  <input
                    id="gate2-note"
                    name="reviewer_note"
                    type="text"
                    className={styles.textInput}
                    placeholder="misal: Data buram sudah diperiksa dan PII disensor"
                    value={reviewerNote}
                    onChange={(e) => onChangeReviewerNote(e.target.value)}
                  />
                </div>
              </div>

              <fieldset className={styles.confirmChecklist}>
                <legend className={styles.confirmLegend}>
                  Konfirmasi Wajib Sebelum Eksekusi (Gerbang HITL #2)
                </legend>
                <label className={styles.confirmItem}>
                  <input
                    type="checkbox"
                    className={styles.piiCheckbox}
                    checked={checkFacts}
                    onChange={(e) => setCheckFacts(e.target.checked)}
                  />
                  <span>Saya sudah memeriksa fakta, entitas, dan bukti yang ingin dilampirkan.</span>
                </label>
                <label className={styles.confirmItem}>
                  <input
                    type="checkbox"
                    className={styles.piiCheckbox}
                    checked={checkPii}
                    onChange={(e) => setCheckPii(e.target.checked)}
                  />
                  <span>
                    Saya sudah mengecek sensor data pribadi (<span className="monoCode">[DISENSOR]</span>) pada pratinjau.
                  </span>
                </label>
                <label className={styles.confirmItem}>
                  <input
                    type="checkbox"
                    className={styles.piiCheckbox}
                    checked={checkSandbox}
                    onChange={(e) => setCheckSandbox(e.target.checked)}
                  />
                  <span>
                    Saya paham email demo dikirim ke sandbox uji aman, bukan langsung ke server OJK/Polri produksi.
                  </span>
                </label>
              </fieldset>

              {actionError && (
                <div className={`${styles.callout} ${styles.statusDanger}`} role="alert">
                  <div className={styles.calloutRow}>
                    <IconAlert size={18} />
                    <span>{actionError}</span>
                  </div>
                </div>
              )}

              <div className={styles.actionBar}>
                <button
                  type="button"
                  className={styles.btnPrimary}
                  disabled={submitting || !allConfirmed}
                  onClick={onApprove}
                >
                  <IconCheck size={18} />
                  <span>{submitting ? 'Mengeksekusi...' : 'Setujui & Eksekusi Laporan'}</span>
                </button>
                <button
                  type="button"
                  className={styles.btnCopper}
                  disabled={submitting}
                  onClick={onOpenCopilot}
                >
                  <IconCopilot size={18} />
                  <span>Minta Revisi ke Case Co-Pilot</span>
                </button>
                <button
                  type="button"
                  className={styles.btnDanger}
                  disabled={submitting}
                  onClick={onReject}
                >
                  Tolak / Batalkan
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {executionReceipt && (
        <div className={`${styles.callout} ${styles.statusSuccess}`} role="status">
          <div className={styles.calloutRow}>
            <IconMail size={18} />
            <span>
              Eksekusi Selesai (HTTP {executionReceipt.http_status} OK, Mode: {executionReceipt.mode})
            </span>
          </div>
          <p className={styles.mutedText} style={{ color: 'inherit' }}>
            Penerima: <span className="monoCode">{executionReceipt.recipient}</span>
            {executionReceipt.sandbox_diverted
              ? ' (Dialihkan ke Sandbox agar aman tanpa spam ke instansi produksi).'
              : '.'}
          </p>
          <p className="monoCode">Message ID: {executionReceipt.message_id}</p>
          <div style={{ marginTop: '8px' }} className={`${styles.actionBar} noPrint`}>
            <button
              type="button"
              className={styles.btnSecondary}
              onClick={() => window.print()}
            >
              <IconPrint size={18} />
              <span>Cetak / Simpan Paket Bukti PDF</span>
            </button>
            {drafts && (
              <button
                type="button"
                className={styles.btnSecondary}
                onClick={handleCopyAppk}
              >
                {copiedAppk ? <IconCheck size={16} /> : <IconCopy size={16} />}
                <span>{copiedAppk ? 'Tersalin ke Clipboard' : 'Salin Format Portal APPK OJK'}</span>
              </button>
            )}
          </div>
        </div>
      )}

      {auditLogs.length > 0 && (
        <div className={styles.subSection}>
          <h3 className={styles.subTitle}>Jejak Audit Kolaborasi Manusia dan AI</h3>
          <div className={styles.tableWrap}>
            <table className={styles.entityTable}>
              <thead>
                <tr>
                  <th>Gerbang</th>
                  <th>Keputusan</th>
                  <th>PII Disensor</th>
                  <th>Catatan</th>
                </tr>
              </thead>
              <tbody>
                {auditLogs.map((log, i) => (
                  <tr key={`${log.decided_at}-${i}`}>
                    <td className="monoCode">{log.gate_name}</td>
                    <td>
                      <strong>{log.decision}</strong>
                    </td>
                    <td className="tabularNums">{log.redacted_count}</td>
                    <td>{log.reviewer_note || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {!isTerminal && (
        <footer className={styles.stepFooter}>
          <button type="button" className={styles.btnSecondary} onClick={onPrevStep}>
            <IconArrowLeft size={16} />
            <span>Kembali ke Verifikasi &amp; Privasi</span>
          </button>
        </footer>
      )}
    </section>
  );
}
