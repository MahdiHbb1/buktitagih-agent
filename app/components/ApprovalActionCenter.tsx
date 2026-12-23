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
import { CaseStatus, DraftPackage } from '../services/agentApi';
import { applyPreviewRedaction } from '../utils/redaction';
import styles from '../cases/[caseId]/workspace.module.css';

interface ApprovalActionCenterProps {
  status: CaseStatus;
  drafts: DraftPackage | null;
  attachmentNames: string[];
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

export function ApprovalActionCenter({
  status,
  drafts,
  attachmentNames,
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
  const [printDate] = useState(() => new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'long',
    timeZone: 'Asia/Jakarta',
  }).format(new Date()));

  const isTerminal = status === 'EXECUTED' || status === 'REJECTED';
  const allChecked = confirmFacts && confirmPrivacy && confirmSandbox;
  const targetChannel = drafts?.email_recipient_channel || 'Satgas PASTI / OJK';
  const handleCopyAppkFormat = async () => {
    if (!drafts) return;
    const redactedChronology = applyPreviewRedaction(drafts.pdf_chronology, redactedValues);
    const formatted = [
      'RINGKASAN PENGADUAN',
      `Yth. ${drafts.email_recipient_channel}`,
      `Perihal: ${applyPreviewRedaction(drafts.pdf_summary_title, redactedValues)}`,
      '',
      'Dengan hormat,',
      'Saya menyampaikan pengaduan terkait pengalaman penagihan sebagaimana dirangkum berikut ini. Mohon dilakukan peninjauan sesuai kewenangan.',
      '',
      'KRONOLOGI SINGKAT',
      redactedChronology,
      '',
      'LAMPIRAN',
      ...attachmentNames.map((name, index) => `${index + 1}. ${name}`),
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
              ? 'Ringkasan pengaduanmu sudah siap ditinjau dan disimpan.'
              : status === 'REJECTED'
                ? 'Proses dihentikan. Tidak ada yang diteruskan.'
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
      {status === 'EXECUTED' && drafts && (
        <section className={`${styles.callout} ${styles.calloutSuccess}`} role="status">
          <div className={styles.calloutTitleRow}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
              <IconCheckCircle size={20} />
              <span>Ringkasan pengaduan siap</span>
            </span>
          </div>
          <p>Periksa kembali isinya. Gunakan tombol cetak untuk menyimpan sebagai PDF.</p>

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

      {status === 'EXECUTED' && drafts && (
        <article className="printDocument" aria-label="Ringkasan pengaduan untuk dicetak">
          <header className="printLetterhead">
            <div className="printBrandMark">B</div>
            <div>
              <p className="printBrandName">BUKTITAGIH</p>
              <p className="printBrandSub">Ringkasan pendukung pengaduan</p>
            </div>
            <span className="printReviewStamp">DITINJAU PELAPOR</span>
          </header>
          <h1 className="printTitle">RINGKASAN PENGADUAN</h1>
          <p className="printDate">Disusun pada {printDate}</p>
          <dl className="printLetterMeta">
            <div><dt>Yth.</dt><dd>{applyPreviewRedaction(targetChannel, redactedValues)}</dd></div>
            <div><dt>Tujuan</dt><dd>{applyPreviewRedaction(targetChannel, redactedValues)}</dd></div>
            <div><dt>Perihal</dt><dd>{applyPreviewRedaction(drafts.pdf_summary_title, redactedValues)}</dd></div>
          </dl>
          <section className="printSection">
            <h2>Isi pengaduan</h2>
            <p>Dengan hormat,</p>
            <p>Saya menyampaikan pengaduan terkait pengalaman penagihan sebagaimana dirangkum di bawah ini. Mohon kiranya dilakukan peninjauan dan tindak lanjut sesuai kewenangan.</p>
            <p>Ringkasan ini disusun dari bukti yang dipilih pelapor. Seluruh keterangan perlu diperiksa kembali sebelum digunakan.</p>
          </section>
          <section className="printSection">
            <h2>Kronologi singkat</h2>
            <p className="printChronology">{applyPreviewRedaction(drafts.pdf_chronology, redactedValues)}</p>
          </section>
          <section className="printSection">
            <h2>Lampiran</h2>
            {attachmentNames.length > 0 ? (
              <ol className="printAttachments">
                {attachmentNames.map((name, index) => <li key={`${name}-${index}`}>{name}</li>)}
              </ol>
            ) : <p>Daftar berkas pendukung yang dipilih pelapor.</p>}
          </section>
          <div className="printClosing">
            <p>Demikian pengaduan ini disampaikan. Atas perhatian dan tindak lanjutnya, saya ucapkan terima kasih.</p>
            <p>Hormat saya,<br /><strong>Pelapor</strong></p>
          </div>
          <footer className="printDisclaimer">Dokumen ini merupakan ringkasan pendukung yang disusun dari informasi pelapor; bukan surat resmi instansi dan bukan penetapan hukum. Pastikan seluruh isi dan lampiran telah diperiksa sebelum digunakan.</footer>
        </article>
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
