'use client';

import type {
  DraftPackage,
  EvidenceAnalysis,
  EvidenceInputPayload,
  LegalityResult,
  RegulationChunk,
  TimelineFinding,
} from '../services/agentApi';
import { formatShortHash } from '../utils/hash';
import { applyPreviewRedaction } from '../utils/redaction';

export type ComplaintTrack =
  | 'legal_initial'
  | 'legal_ojk'
  | 'illegal_satgas'
  | 'police_spkt';

export interface LocalLetterDetails {
  city: string;
  reporterName: string;
  reporterNik: string;
  reporterAddress: string;
  reporterPhone: string;
  reporterEmail: string;
  isRepresented: boolean;
  representativeName: string;
  representativeNik: string;
  companyName: string;
  loanId: string;
  disbursementDate: string;
  loanAmount: string;
  dueDate: string;
  collectorContacts: string;
  illegalAccountOrLink: string;
  priorReportDate: string;
  priorTicketNumber: string;
  priorReportResult: string;
  hasCallRecording: boolean;
  hasTransactionProof: boolean;
}

export const EMPTY_LOCAL_LETTER_DETAILS: LocalLetterDetails = {
  city: '',
  reporterName: '',
  reporterNik: '',
  reporterAddress: '',
  reporterPhone: '',
  reporterEmail: '',
  isRepresented: false,
  representativeName: '',
  representativeNik: '',
  companyName: '',
  loanId: '',
  disbursementDate: '',
  loanAmount: '',
  dueDate: '',
  collectorContacts: '',
  illegalAccountOrLink: '',
  priorReportDate: '',
  priorTicketNumber: '',
  priorReportResult: '',
  hasCallRecording: false,
  hasTransactionProof: false,
};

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
  track?: ComplaintTrack;
  details?: LocalLetterDetails;
  analyses?: EvidenceAnalysis[];
  timeline?: TimelineFinding | null;
  mode: 'screen' | 'print';
}

const BLANK_LINE = '____________________________';

export function buildShortCaseRef(caseId?: string): string {
  const cleanedRef = caseId ? caseId.replace(/^(BT|VM)-/i, '') : '';
  const trimmedRef = (cleanedRef.length > 14 ? cleanedRef.slice(0, 14) : cleanedRef)
    .replace(/-+$/, '')
    .toUpperCase();
  return trimmedRef ? `VM/${trimmedRef}` : 'VM/DRAFT';
}

export function getDefaultComplaintTrack(legality?: LegalityResult | null): ComplaintTrack {
  if (legality?.status === 'LEGAL_OJK') return 'legal_ojk';
  return 'illegal_satgas';
}

export function buildExhibitCode(index: number): string {
  const letters = 'ABCDEFGHIJ';
  const suffix = index >= 0 && index < letters.length ? letters[index] : String(index + 1);
  return `L-02${suffix}`;
}

export function inferCrimeSummary(analyses: EvidenceAnalysis[] = []): string {
  const categories = new Set(analyses.map((a) => a.category));
  const parts: string[] = [];
  if (categories.has('THREAT')) parts.push('pengancaman dan pemerasan');
  if (categories.has('DATA_EXPOSURE')) parts.push('penyebaran data pribadi tanpa izin');
  if (categories.has('HARASSMENT')) parts.push('pencemaran nama baik atau intimidasi');
  if (parts.length === 0) {
    return 'pengancaman, pemerasan, dan/atau penyebaran data pribadi';
  }
  return parts.join(', ');
}

export interface TrackMeta {
  label: string;
  shortLabel: string;
  perihal: string;
  addresseeLines: string[];
  demands: string[];
  isSpkt: boolean;
  showIllegalFields: boolean;
  showPriorReport: boolean;
}

export function getTrackMeta(
  track: ComplaintTrack,
  appName: string,
  companyName: string,
  crimeSummary: string,
): TrackMeta {
  const orgLabel = companyName && companyName !== appName ? companyName : appName;
  switch (track) {
    case 'legal_initial':
      return {
        label: 'Penyelenggara Pinjol Legal (Tahap Awal)',
        shortLabel: 'Penyelenggara (Awal)',
        perihal: `Pengaduan Cara Penagihan dan Penarikan Izin Data (${appName})`,
        addresseeLines: [
          `Unit Pelindungan Konsumen dan Layanan Pengaduan ${orgLabel}`,
          'Tim Layanan Pengaduan Resmi',
        ],
        demands: [
          'Menghentikan cara penagihan yang melanggar ketentuan serta kontak ke pihak selain pelapor.',
          'Mencabut izin akses dan menghentikan pemrosesan data pribadi saya di luar kebutuhan penagihan yang sah.',
          'Memberikan tanda terima pengaduan resmi beserta nomor tiket dan penyelesaian tertulis sesuai aturan yang berlaku.',
        ],
        isSpkt: false,
        showIllegalFields: false,
        showPriorReport: false,
      };
    case 'legal_ojk':
      return {
        label: 'APPK OJK / Kontak 157 (Eskalasi Legal)',
        shortLabel: 'APPK OJK 157',
        perihal: `Pengaduan Pelanggaran Penagihan (${appName})`,
        addresseeLines: [
          'Otoritas Jasa Keuangan (OJK)',
          'Melalui Aplikasi Portal Perlindungan Konsumen (APPK / Kontak 157)',
        ],
        demands: [
          'Menghentikan cara penagihan yang melanggar ketentuan serta kontak ke pihak selain pelapor.',
          'Mencabut izin akses dan menghentikan pemrosesan data pribadi saya secara tidak sah.',
          'Memberikan tanda terima pengaduan resmi dan memfasilitasi penyelesaian tertulis sesuai POJK No. 22 Tahun 2023.',
        ],
        isSpkt: false,
        showIllegalFields: false,
        showPriorReport: true,
      };
    case 'police_spkt':
      return {
        label: 'Kepolisian / SPKT & Patroli Siber Polri',
        shortLabel: 'SPKT / Siber Polri',
        perihal: `Laporan Kronologi Dugaan ${crimeSummary} (${appName})`,
        addresseeLines: [
          'Kepala Sentra Pelayanan Kepolisian Terpadu (SPKT) Polres Setempat',
          'Cq. Unit Tindak Pidana Siber / Reserse Kriminal',
        ],
        demands: [
          `Menerima laporan dugaan tindak pidana (${crimeSummary}) untuk proses penyelidikan lebih lanjut.`,
          'Menindak pihak pengirim ancaman, pemerasan, dan penyebar data pribadi sesuai ketentuan hukum yang berlaku.',
        ],
        isSpkt: true,
        showIllegalFields: true,
        showPriorReport: false,
      };
    case 'illegal_satgas':
    default:
      return {
        label: 'Satgas PASTI OJK / Aduan Konten Komdigi',
        shortLabel: 'Satgas PASTI / Komdigi',
        perihal: `Laporan Aktivitas Pinjaman Online Ilegal (${appName})`,
        addresseeLines: [
          'Satuan Tugas Pemberantasan Aktivitas Keuangan Ilegal (Satgas PASTI) OJK',
          'dan Direktorat Pengendalian Konten Kementerian Komunikasi dan Digital (Komdigi)',
        ],
        demands: [
          'Memblokir aplikasi, tautan unduhan, nomor penagih, serta rekening atau e-wallet penampung dana terlapor.',
          'Menindaklanjuti aktivitas keuangan ilegal dan penyalahgunaan data pribadi sesuai kewenangan instansi.',
        ],
        isSpkt: false,
        showIllegalFields: true,
        showPriorReport: false,
      };
  }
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

function displayOrBlank(value: string, fallback = BLANK_LINE): string {
  const clean = value.trim();
  return clean || fallback;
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
  track,
  details = EMPTY_LOCAL_LETTER_DETAILS,
  analyses = [],
  timeline = null,
  mode,
}: FormalComplaintLetterProps) {
  const activeTrack = track ?? getDefaultComplaintTrack(legality);
  const shortRef = buildShortCaseRef(caseId);

  const appName = applyPreviewRedaction(
    legality?.matched_name ||
      drafts.pdf_summary_title.replace(/^Laporan Pengaduan Penagihan\s*-\s*/i, '').trim() ||
      '[Nama Aplikasi]',
    redactedValues,
  );
  const companyName = details.companyName.trim() || appName;
  const crimeSummary = inferCrimeSummary(analyses);
  const meta = getTrackMeta(activeTrack, appName, companyName, crimeSummary);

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

  const autoContacts = (timeline?.unique_phone_numbers ?? [])
    .map((phone) => applyPreviewRedaction(phone, redactedValues))
    .join(', ');
  const contactsDisplay = displayOrBlank(details.collectorContacts || autoContacts);

  const totalExhibitCount =
    1 +
    attachmentNames.length +
    (details.hasCallRecording ? 1 : 0) +
    (details.hasTransactionProof ? 1 : 0);

  const cityDisplay = details.city.trim() || '[Kota]';
  const reporterDisplay = details.reporterName.trim() || '[Nama Lengkap Sesuai KTP]';
  const rootClass =
    mode === 'print' ? 'printDocument formalLetter' : 'formalPaperPreview formalLetter';

  const priorDate = details.priorReportDate.trim() || '................';
  const priorTicket = details.priorTicketNumber.trim() || '................';
  const priorResult = details.priorReportResult.trim() || 'Belum ada tanggapan tertulis';

  return (
    <article
      className={rootClass}
      aria-label={
        mode === 'print'
          ? 'Surat pengaduan pribadi format A4 untuk dicetak'
          : 'Pratinjau surat pengaduan pribadi format A4 hitam-putih tanpa kop'
      }
    >
      {/* Standard Private-Citizen Letter Header (No Institutional Kop Surat) */}
      <div className="formalTopRow">
        <dl className="formalMetaList">
          <div>
            <dt>Lampiran</dt>
            <dd>: {totalExhibitCount} berkas (L-01 s.d. L-04)</dd>
          </div>
          <div>
            <dt>Perihal</dt>
            <dd>
              : <strong>{meta.perihal}</strong>
            </dd>
          </div>
          <div>
            <dt>Nomor Ref.</dt>
            <dd>
              : <span className="formalMono">{shortRef}</span>
            </dd>
          </div>
        </dl>
        <div className="formalTopDate">
          {cityDisplay}, {printDate}
        </div>
      </div>

      <div className="formalAddressee">
        <p>Kepada Yth.</p>
        {meta.addresseeLines.map((line, idx) => (
          <p key={idx}>
            <strong>{line}</strong>
          </p>
        ))}
        <p>Di Tempat</p>
      </div>

      {meta.isSpkt && (
        <div className="formalNoticeBox">
          <strong>Dokumen Kronologi Pendukung Laporan:</strong> Bawa cetakan dokumen ini beserta
          salinan bukti digital (L-01 s.d. L-04) ke petugas SPKT Polres / Patroli Siber Polri
          sebagai bahan penyusunan Surat Tanda Penerimaan Laporan (STPL) resmi.
        </div>
      )}

      {/* Identity Block (Reporter) */}
      <section className="formalSection">
        <p className="formalProse">Dengan hormat,</p>
        <p className="formalProse">Saya yang bertanda tangan di bawah ini:</p>
        <dl className="formalIdentityGrid">
          <div>
            <dt>Nama</dt>
            <dd>: {displayOrBlank(details.reporterName)}</dd>
          </div>
          <div>
            <dt>NIK</dt>
            <dd>: {displayOrBlank(details.reporterNik)}</dd>
          </div>
          <div>
            <dt>Alamat Domisili</dt>
            <dd>: {displayOrBlank(details.reporterAddress)}</dd>
          </div>
          <div>
            <dt>No. HP / WhatsApp</dt>
            <dd>: {displayOrBlank(details.reporterPhone)}</dd>
          </div>
          <div>
            <dt>Email</dt>
            <dd>: {displayOrBlank(details.reporterEmail)}</dd>
          </div>
          {details.isRepresented && (
            <div>
              <dt>Kuasa / Wali</dt>
              <dd>
                : {displayOrBlank(details.representativeName, '[Nama Wali]')} (NIK:{' '}
                {displayOrBlank(details.representativeNik, '[NIK Wali]')})
              </dd>
            </div>
          )}
        </dl>

        <p className="formalProse" style={{ marginTop: '9pt' }}>
          Melaporkan dugaan pelanggaran penagihan dan/atau penyalahgunaan data pribadi oleh{' '}
          <strong>{companyName}</strong> (aplikasi <strong>{appName}</strong>) dengan rincian
          sebagai berikut:
        </p>

        <dl className="formalIdentityGrid">
          <div>
            <dt>Status Legalitas</dt>
            <dd>: {formatLegalityStatus(legality)}</dd>
          </div>
          <div>
            <dt>ID Pinjaman / Kontrak</dt>
            <dd>: {displayOrBlank(details.loanId, '-')}</dd>
          </div>
          <div>
            <dt>Tanggal Pencairan</dt>
            <dd>: {displayOrBlank(details.disbursementDate)}</dd>
          </div>
          <div>
            <dt>Nominal Pinjaman</dt>
            <dd>
              : {details.loanAmount.trim() ? `Rp${details.loanAmount.trim()}` : 'Rp________________'}
            </dd>
          </div>
          <div>
            <dt>Jatuh Tempo</dt>
            <dd>: {displayOrBlank(details.dueDate)}</dd>
          </div>
          <div>
            <dt>Kontak / Akun Penagih</dt>
            <dd>: {contactsDisplay}</dd>
          </div>
          {meta.showIllegalFields && (
            <div>
              <dt>Rekening / Tautan</dt>
              <dd>: {displayOrBlank(details.illegalAccountOrLink)}</dd>
            </div>
          )}
        </dl>
      </section>

      {/* Section A: Chronology with Exhibit Cross-References */}
      <section className="formalSection">
        <h2>A. Ringkasan Kronologi Kejadian</h2>
        {chronologyItems.length > 0 ? (
          <ol className="formalNumberedList">
            {chronologyItems.map((item, idx) => {
              const isCrossSummary = /^temuan lintas bukti:/i.test(item);
              const hasExhibit = !isCrossSummary && idx < attachmentNames.length;
              return (
                <li key={idx}>
                  {item}
                  {hasExhibit && (
                    <>
                      {' '}
                      <span className="formalRefTag">[Ref: {buildExhibitCode(idx)}]</span>
                    </>
                  )}
                </li>
              );
            })}
          </ol>
        ) : (
          <p className="formalProse">Belum ada uraian kronologi yang tercantum.</p>
        )}

        {meta.showPriorReport && (
          <p className="formalProse" style={{ marginTop: '6pt' }}>
            <strong>Riwayat pengaduan ke penyelenggara:</strong> tanggal {priorDate}, nomor tiket{' '}
            {priorTicket}, status/jawaban: {priorResult}.
          </p>
        )}
      </section>

      {/* Section B: Track-Specific Demands */}
      <section className="formalSection">
        <h2>B. Permintaan Penyelesaian</h2>
        <ol className="formalNumberedList">
          {meta.demands.map((demand, idx) => (
            <li key={idx}>{demand}</li>
          ))}
        </ol>
      </section>

      {/* Section C: Grounded Regulations from Hybrid RAG */}
      {regulations.length > 0 && (
        <section className="formalSection">
          <h2>C. Rujukan Ketentuan Regulasi Terkait</h2>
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

      {/* Section D: Fixed Exhibit Index (L-01..L-04) + SHA-256 Integrity */}
      <section className="formalSection">
        <h2>{regulations.length > 0 ? 'D.' : 'C.'} Indeks Lampiran Bukti</h2>
        <table className="formalTable">
          <thead>
            <tr>
              <th style={{ width: '11%', textAlign: 'center' }}>Kode</th>
              <th style={{ width: '46%' }}>Lampiran &amp; Keterangan</th>
              <th style={{ width: '13%', textAlign: 'center' }}>Format</th>
              <th style={{ width: '30%' }}>Sidik Jari Digital</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="formalMono" style={{ textAlign: 'center' }}>
                <strong>L-01</strong>
              </td>
              <td>
                Identitas pelapor (pindaian KTP
                {details.isRepresented ? ' ditambah surat kuasa tertulis' : ''})
              </td>
              <td style={{ textAlign: 'center' }}>PDF / JPG</td>
              <td>Disertakan pelapor</td>
            </tr>
            {attachmentNames.map((name, index) => {
              const info = hashByFileName.get(name);
              return (
                <tr key={`${name}-${index}`}>
                  <td className="formalMono" style={{ textAlign: 'center' }}>
                    <strong>{buildExhibitCode(index)}</strong>
                  </td>
                  <td className="formalBreak">
                    Bukti digital: {name}
                  </td>
                  <td style={{ textAlign: 'center' }}>
                    {getFileFormatLabel(name, info?.mimeType)}
                  </td>
                  <td className="formalMono formalBreak">
                    {info?.sha256 ? formatShortHash(info.sha256) : 'Tidak tersedia'}
                  </td>
                </tr>
              );
            })}
            <tr>
              <td className="formalMono" style={{ textAlign: 'center' }}>
                <strong>L-03</strong>
              </td>
              <td>
                Rekaman panggilan suara atau video intimidasi
                {details.hasCallRecording ? ' (dilampirkan pelapor)' : ' (opsional bila ada)'}
              </td>
              <td style={{ textAlign: 'center' }}>MP3 / MP4</td>
              <td>{details.hasCallRecording ? 'Disertakan pelapor' : 'Opsional'}</td>
            </tr>
            <tr>
              <td className="formalMono" style={{ textAlign: 'center' }}>
                <strong>L-04</strong>
              </td>
              <td>
                Bukti perjanjian pinjaman, pencairan dana, atau mutasi pembayaran
                {details.hasTransactionProof ? ' (dilampirkan pelapor)' : ' (opsional bila ada)'}
              </td>
              <td style={{ textAlign: 'center' }}>PDF / JPG</td>
              <td>{details.hasTransactionProof ? 'Disertakan pelapor' : 'Opsional'}</td>
            </tr>
          </tbody>
        </table>
      </section>

      {/* Closing & Signature Block */}
      <section className="formalSignatureGrid">
        <div className="formalVerifyCol">
          <p className="formalVerifyTitle">VERIFIKASI INTEGRITAS DOKUMEN</p>
          <p className="formalVerifyLine">
            Status: Disetujui pelapor melalui Checkpoint HITL ({redactedValues.length} sensor{' '}
            <span className="formalMono">[DISENSOR]</span>)
          </p>
          <p className="formalVerifyLine">Tanggal: {printDate}</p>
          {finalDocHash && (
            <p className="formalVerifyLine">
              Hash Dokumen Akhir:{' '}
              <span className="formalMono">{formatShortHash(finalDocHash)}</span>
            </p>
          )}
          {reviewerNote && <p className="formalVerifyLine">Catatan Pelapor: {reviewerNote}</p>}
        </div>

        <div className="formalSigCol">
          <p>
            Demikian surat pengaduan ini saya sampaikan dengan sebenar-benarnya. Atas perhatian dan
            tindak lanjut Bapak/Ibu, saya ucapkan terima kasih.
          </p>
          <p className="formalSigLabel">Hormat saya,</p>
          <div className="formalSigSpace" aria-hidden="true" />
          <p className="formalSigName">
            <strong>{reporterDisplay}</strong>
          </p>
          {activeTrack === 'legal_ojk' && (
            <p className="formalSigNote">
              (Meterai Rp10.000 ditempel pada Surat Pernyataan Konsumen terpisah)
            </p>
          )}
        </div>
      </section>

      {/* Thin Gray Tool-Attribution Footer */}
      <footer className="formalFooterThin">
        <span>
          Dokumen dan indeks bukti disusun menggunakan alat bantu Vaultmark (bukan lembaga
          pemerintah atau kuasa hukum)
        </span>
        <span>Ref: {shortRef} · Format A4</span>
      </footer>
    </article>
  );
}
