'use client';

import {
  LocalLetterDetails,
  EMPTY_LOCAL_LETTER_DETAILS,
} from './FormalComplaintLetter';

interface OjkStatementLetterProps {
  mode: 'screen' | 'print';
  printDate: string;
  caseRef: string;
  appName: string;
  companyName: string;
  details?: LocalLetterDetails;
}

const BLANK_LINE = '____________________________';

function displayValue(val: string, fallback = BLANK_LINE): string {
  const clean = val.trim();
  return clean || fallback;
}

export function OjkStatementLetter({
  mode,
  printDate,
  caseRef,
  appName,
  companyName,
  details = EMPTY_LOCAL_LETTER_DETAILS,
}: OjkStatementLetterProps) {
  const rootClass = mode === 'print' ? 'printDocument formalLetter' : 'formalPaperPreview formalLetter';
  const cityLabel = details.city.trim() || '....................';
  const reporterDisplay = details.reporterName.trim() || '[Nama Lengkap Sesuai KTP]';
  const targetDisplay = companyName && companyName !== appName ? `${companyName} (aplikasi ${appName})` : appName;
  const priorDate = details.priorReportDate.trim() || '................';
  const priorTicket = details.priorTicketNumber.trim() || '................';

  return (
    <article
      className={rootClass}
      aria-label={
        mode === 'print'
          ? 'Surat Pernyataan Konsumen Bermeterai Rp10.000 untuk dicetak'
          : 'Pratinjau Surat Pernyataan Konsumen Bermeterai Rp10.000'
      }
    >
      <div className="formalTitleBlock" style={{ marginTop: 0 }}>
        <h1 className="formalStatementTitle">SURAT PERNYATAAN KONSUMEN</h1>
        <p className="formalSubtitle">
          Dokumen Terpisah Syarat Pengaduan Portal APPK / Kontak OJK 157
        </p>
      </div>

      <p className="formalProse">Saya yang bertanda tangan di bawah ini:</p>

      <dl className="formalIdentityGrid">
        <div>
          <dt>Nama Lengkap</dt>
          <dd>: {displayValue(details.reporterName)}</dd>
        </div>
        <div>
          <dt>NIK</dt>
          <dd>: {displayValue(details.reporterNik)}</dd>
        </div>
        <div>
          <dt>Alamat Domisili</dt>
          <dd>: {displayValue(details.reporterAddress)}</dd>
        </div>
        <div>
          <dt>No. HP / WhatsApp</dt>
          <dd>: {displayValue(details.reporterPhone)}</dd>
        </div>
        <div>
          <dt>Email</dt>
          <dd>: {displayValue(details.reporterEmail)}</dd>
        </div>
        {details.isRepresented && (
          <div>
            <dt>Kuasa / Wali</dt>
            <dd>
              : {displayValue(details.representativeName, '[Nama Wali]')} (NIK:{' '}
              {displayValue(details.representativeNik, '[NIK Wali]')})
            </dd>
          </div>
        )}
      </dl>

      <p className="formalProse" style={{ marginTop: '10pt' }}>
        Sehubungan dengan pengaduan yang saya ajukan terhadap penyelenggara{' '}
        <strong>{targetDisplay}</strong>, dengan ini menyatakan dengan sebenar-benarnya bahwa:
      </p>

      <ol className="formalNumberedList">
        <li>
          Sengketa atau pengaduan ini tidak sedang dalam proses pemeriksaan maupun telah diputus
          oleh lembaga peradilan, arbitrase, atau lembaga alternatif penyelesaian sengketa (LAPS
          SJK) lainnya.
        </li>
        <li>
          Pengaduan ini belum pernah difasilitasi sebelumnya oleh Otoritas Jasa Keuangan (OJK).
        </li>
        <li>
          Saya telah menyampaikan pengaduan terlebih dahulu kepada unit layanan pengaduan
          penyelenggara pada tanggal <strong>{priorDate}</strong> dengan nomor tiket/referensi{' '}
          <strong>{priorTicket}</strong>.
        </li>
        <li>
          Seluruh keterangan, data, dan salinan bukti digital yang saya lampirkan adalah benar
          serta dapat dipertanggungjawabkan sesuai ketentuan hukum yang berlaku.
        </li>
      </ol>

      <p className="formalProse" style={{ marginTop: '12pt' }}>
        Demikian surat pernyataan ini saya buat dalam keadaan sadar dan tanpa paksaan dari pihak
        mana pun untuk digunakan sebagaimana mestinya dalam proses pengaduan melalui Portal APPK
        OJK.
      </p>

      <div className="formalStatementSigWrap">
        <div className="formalStatementSigCol">
          <p>
            {cityLabel}, {printDate}
          </p>
          <p className="formalSigLabel">Yang membuat pernyataan,</p>
          <div className="formalMeteraiBox">
            <span className="formalMeteraiTitle">Meterai Rp10.000</span>
            <span className="formalMeteraiHint">
              Tempel meterai fisik/e-meterai dan tanda tangan menyentuh meterai
            </span>
          </div>
          <p className="formalSigName">
            <strong>{reporterDisplay}</strong>
          </p>
        </div>
      </div>

      <footer className="formalFooterThin">
        <span>
          Dokumen dan indeks bukti disusun menggunakan alat bantu Vaultmark (bukan lembaga
          pemerintah atau kuasa hukum)
        </span>
        <span>Ref: {caseRef} · Lampiran Pernyataan OJK</span>
      </footer>
    </article>
  );
}
