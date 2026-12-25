'use client';

import type {
  DraftPackage,
  EvidenceInputPayload,
  LegalityResult,
  RegulationChunk,
} from '../services/agentApi';
import { formatShortHash } from '../utils/hash';
import { applyPreviewRedaction } from '../utils/redaction';

interface FormalComplaintLetterProps {
  caseId?: string;
  printDate: string;
  drafts: DraftPackage;
  legality?: LegalityResult | null;
  attachmentNames: string[];
  evidences: EvidenceInputPayload[];
  regulations: RegulationChunk[];
  redactedValues: string[];
  reviewerNote?: string;
  finalDocHash?: string | null;
  mode: 'screen' | 'print';
}

function parseChronologyLines(raw: string): string[] {
  return raw
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => line.replace(/^\d+[\.\)]\s*/, ''));
}

function formatLegalityStatus(legality?: LegalityResult | null): string {
  if (!legality) return 'Dalam Pemeriksaan';
  if (legality.status === 'LEGAL_OJK') return 'Berizin / Terdaftar di OJK';
  if (legality.status === 'ILEGAL_TERIDENTIFIKASI') {
    return 'Terindikasi Ilegal (Daftar Satgas PASTI)';
  }
  return 'Tidak Terdaftar di Daftar Resmi OJK';
}

function getFileFormatLabel(fileName: string, mimeType?: string): string {
  const dot = fileName.lastIndexOf('.');
  if (dot >= 0 && dot < fileName.length - 1) {
    return fileName.slice(dot + 1).toUpperCase();
  }
  if (mimeType && mimeType.includes('/')) {
    return mimeType.split('/')[1].toUpperCase();
  }
  return 'BERKAS';
}

export function FormalComplaintLetter({
  caseId,
  printDate,
  drafts,
  legality = null,
  attachmentNames,
  evidences,
  regulations,
  redactedValues,
  reviewerNote,
  finalDocHash = null,
  mode,
}: FormalComplaintLetterProps) {
  const targetChannel = drafts.email_recipient_channel || 'Satgas PASTI OJK';
  const recipientTitle = 'Tim Layanan Pengaduan dan Perlindungan Konsumen';
  const cleanedRef = caseId ? caseId.replace(/^(BT|VM)-/i, '') : '';
  const trimmedRef = (cleanedRef.length > 14 ? cleanedRef.slice(0, 14) : cleanedRef)
    .replace(/-+$/, '')
    .toUpperCase();
  const shortRef = trimmedRef ? `VM/${trimmedRef}` : 'VM/DRAFT';

  const entityDisplay = applyPreviewRedaction(
    legality?.matched_name || drafts.pdf_summary_title.replace(/^Laporan Pengaduan Penagihan\s*-\s*/i, ''),
    redactedValues,
  );
  const redactedSubject = applyPreviewRedaction(drafts.pdf_summary_title, redactedValues);
  const redactedChannel = applyPreviewRedaction(targetChannel, redactedValues);
  const chronologyItems = parseChronologyLines(
    applyPreviewRedaction(drafts.pdf_chronology, redactedValues),
  );

  const hashByFileName = new Map<string, { sha256: string; mimeType: string }>();
  for (const ev of evidences) {
    if (ev.file_name) {
      hashByFileName.set(ev.file_name, {
        sha256: ev.sha256 || '',
        mimeType: ev.mime_type || '',
      });
    }
  }

  const countWords: Record<number, string> = {
    1: 'satu',
    2: 'dua',
    3: 'tiga',
    4: 'empat',
    5: 'lima',
    6: 'enam',
    7: 'tujuh',
    8: 'delapan',
    9: 'sembilan',
    10: 'sepuluh',
  };
  const totalAttachments = attachmentNames.length;
  const attachmentText =
    totalAttachments > 0
      ? `${totalAttachments} (${countWords[totalAttachments] || String(totalAttachments)}) berkas bukti digital`
      : 'Tidak ada lampiran tercantum';

  const rootClass = mode === 'print' ? 'printDocument formalLetter' : 'formalPaperPreview formalLetter';

  return (
    <article
      className={rootClass}
      aria-label={
        mode === 'print'
          ? 'Dokumen ringkasan pengaduan resmi untuk dicetak'
          : 'Pratinjau surat pengaduan resmi format A4 hitam-putih'
      }
    >
      {/* Official Double-Rule Indonesian Kop Surat (Full Black Monochrome) */}
      <header className="formalKop">
        <div className="formalKopLeft">
          <svg
            className="formalEmblem"
            width="42"
            height="42"
            viewBox="0 0 40 40"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            <path
              d="M20 3L6 8.5V19.2C6 27.6 12 34.4 20 37C28 34.4 34 27.6 34 19.2V8.5L20 3Z"
              stroke="#000000"
              strokeWidth="2.4"
              fill="#FFFFFF"
            />
            <path
              d="M14.2 20.1L18.2 24.1L26.2 15.6"
              stroke="#000000"
              strokeWidth="2.6"
              strokeLinecap="square"
              strokeLinejoin="miter"
            />
          </svg>
          <div>
            <p className="formalBrandName">VAULTMARK</p>
            <p className="formalBrandSub">Dokumen Pendukung Pengaduan Konsumen</p>
            <p className="formalBrandTag">
              Ringkasan Bukti Digital Terverifikasi Pelapor · Format Standar Pengaduan
            </p>
          </div>
        </div>
        <div className="formalStampBox">
          <span className="formalStampLabel">DITINJAU PELAPOR</span>
          <span className="formalStampSub">Checkpoint HITL</span>
        </div>
      </header>
      <div className="formalKopThinRule" aria-hidden="true" />

      {/* Document Title */}
      <div className="formalTitleBlock">
        <h1 className="formalTitle">SURAT RINGKASAN PENGADUAN</h1>
        <p className="formalSubtitle">
          Ringkasan Kronologi, Rujukan Regulasi, dan Daftar Integritas Bukti Digital
        </p>
      </div>

      {/* Metadata & Addressee Block */}
      <div className="formalMetaGrid">
        <dl className="formalMetaList">
          <div>
            <dt>Nomor Ref.</dt>
            <dd className="formalMono">{shortRef}</dd>
          </div>
          <div>
            <dt>Lampiran</dt>
            <dd>{attachmentText}</dd>
          </div>
          <div>
            <dt>Perihal</dt>
            <dd>
              <strong>{redactedSubject}</strong>
            </dd>
          </div>
        </dl>

        <div className="formalAddressee">
          <p className="formalDateLine">{printDate}</p>
          <p className="formalAddresseeLabel">Kepada Yth.</p>
          <p>
            <strong>{recipientTitle}</strong>
          </p>
          <p>{redactedChannel}</p>
          <p>di Tempat</p>
        </div>
      </div>

      {/* Section I: Identity Summary Table */}
      <section className="formalSection">
        <h2>I. Ringkasan Identitas Kasus</h2>
        <table className="formalTable">
          <tbody>
            <tr>
              <th scope="row" style={{ width: '34%' }}>
                Entitas / Aplikasi Penagih
              </th>
              <td>{entityDisplay}</td>
            </tr>
            <tr>
              <th scope="row">Status Legalitas OJK</th>
              <td>{formatLegalityStatus(legality)}</td>
            </tr>
            <tr>
              <th scope="row">Kanal Pengaduan Tujuan</th>
              <td>{redactedChannel}</td>
            </tr>
            <tr>
              <th scope="row">Jumlah Bukti &amp; Perlindungan Data</th>
              <td>
                {totalAttachments} berkas bukti digital · {redactedValues.length} data sensitif
                disensor (<span className="formalMono">[DISENSOR]</span>)
              </td>
            </tr>
          </tbody>
        </table>
      </section>

      {/* Section II: Formal Complaint Statement */}
      <section className="formalSection">
        <h2>II. Uraian Pengaduan dan Permohonan Tindak Lanjut</h2>
        <p className="formalProse">Dengan hormat,</p>
        <p className="formalProse">
          Melalui surat ini, saya selaku Pelapor menyampaikan ringkasan pengaduan terkait aktivitas
          penagihan pinjaman sebagaimana diuraikan dalam kronologi dan didukung oleh lampiran bukti
          digital di bawah ini. Seluruh keterangan telah saya periksa kembali dan data pribadi
          sensitif telah disensor seperlunya sesuai prinsip pelindungan data pribadi.
        </p>
        <p className="formalProse">
          Mohon kiranya pengaduan beserta bukti pendukung ini dapat ditinjau dan ditindaklanjuti
          sesuai kewenangan serta ketentuan peraturan perundang-undangan yang berlaku.
        </p>
      </section>

      {/* Section III: Chronology */}
      <section className="formalSection">
        <h2>III. Kronologi Kejadian dan Temuan Bukti</h2>
        {chronologyItems.length > 0 ? (
          <ol className="formalNumberedList">
            {chronologyItems.map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ol>
        ) : (
          <p className="formalProse">Belum ada uraian kronologi yang tercantum.</p>
        )}
      </section>

      {/* Section IV: Grounded Regulations */}
      {regulations.length > 0 && (
        <section className="formalSection">
          <h2>IV. Rujukan Ketentuan Regulasi Terkait</h2>
          <p className="formalProseSmall">
            Indikasi ketentuan hukum berikut disusun sebagai bahan referensi awal pemeriksaan dan
            bukan merupakan penetapan hukum:
          </p>
          <ol className="formalNumberedList">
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

      {/* Section V: Exhibit integrity table */}
      <section className="formalSection">
        <h2>
          {regulations.length > 0 ? 'V.' : 'IV.'} Daftar Lampiran Bukti Digital dan Integritas
          Sidik Jari Digital
        </h2>
        {totalAttachments > 0 ? (
          <table className="formalTable">
            <thead>
              <tr>
                <th style={{ width: '7%', textAlign: 'center' }}>No.</th>
                <th style={{ width: '43%' }}>Nama Berkas Bukti</th>
                <th style={{ width: '14%', textAlign: 'center' }}>Format</th>
                <th style={{ width: '36%' }}>Sidik Jari Digital</th>
              </tr>
            </thead>
            <tbody>
              {attachmentNames.map((name, index) => {
                const info = hashByFileName.get(name);
                return (
                  <tr key={`${name}-${index}`}>
                    <td style={{ textAlign: 'center' }}>{index + 1}</td>
                    <td className="formalBreak">{name}</td>
                    <td style={{ textAlign: 'center' }}>
                      {getFileFormatLabel(name, info?.mimeType)}
                    </td>
                    <td className="formalMono formalBreak">
                      {info?.sha256 ? formatShortHash(info.sha256) : 'Tidak tersedia'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : (
          <p className="formalProse">Daftar berkas pendukung yang dipilih pelapor.</p>
        )}
      </section>

      {/* Closing & 2-Column Signature / Verification Block */}
      <section className="formalSignatureGrid">
        <div className="formalVerifyCol">
          <p className="formalVerifyTitle">VERIFIKASI INTEGRITAS DOKUMEN</p>
          <p className="formalVerifyLine">
            Status: Disetujui pelapor melalui Checkpoint HITL
          </p>
          <p className="formalVerifyLine">Tanggal: {printDate}</p>
          {finalDocHash && (
            <p className="formalVerifyLine">
              Hash Dokumen Akhir:{' '}
              <span className="formalMono">{formatShortHash(finalDocHash)}</span>
            </p>
          )}
          {reviewerNote && (
            <p className="formalVerifyLine">Catatan Pelapor: {reviewerNote}</p>
          )}
        </div>

        <div className="formalSigCol">
          <p>Demikian pengaduan ini disampaikan. Atas perhatian dan tindak lanjutnya, saya ucapkan terima kasih.</p>
          <p className="formalSigLabel">Hormat saya,</p>
          <div className="formalSigSpace" aria-hidden="true" />
          <p className="formalSigName">
            <strong>Pelapor</strong>
          </p>
          <p className="formalSigNote">(Identitas dilindungi sesuai prinsip UU PDP)</p>
        </div>
      </section>

      {/* Monochrome Legal Disclaimer Footer */}
      <footer className="formalDisclaimer">
        Dokumen ini merupakan ringkasan pendukung yang disusun dari informasi dan bukti yang
        dipilih pelapor melalui Vaultmark; bukan surat resmi instansi pemerintah, bukan nasihat
        hukum advokat, dan bukan penetapan hukum. Pastikan seluruh isi, sensor data pribadi, serta
        lampiran telah diperiksa kembali sebelum diserahkan ke kanal resmi.
      </footer>
    </article>
  );
}
