'use client';

import { useState } from 'react';
import { IconArrowRight, IconCheck, IconHitlGate, IconLawBook, IconShieldSeal } from './BuktiIcons';
import styles from './ForensicArchitectureBento.module.css';

interface LawTabItem {
  id: string;
  label: string;
  fullTitle: string;
  articles: string;
  scope: string;
  remedy: string;
}

const LAW_TABS: LawTabItem[] = [
  {
    id: 'pojk22',
    label: 'POJK 22/2023',
    fullTitle: 'POJK No. 22 Tahun 2023 tentang Pelindungan Konsumen Sektor Jasa Keuangan',
    articles: 'Pasal 62 & Etika Penagihan',
    scope:
      'Mengatur tata cara penagihan penyelenggara berizin OJK: melarang intimidasi, ancaman kekerasan, mempermalukan konsumen, serta penagihan di luar waktu dan frekuensi wajar.',
    remedy: 'Jalur resmi ke Portal APPK OJK 157 untuk penegakan etik penyelenggara legal.',
  },
  {
    id: 'uupdp',
    label: 'UU PDP 27/2022',
    fullTitle: 'Undang-Undang Pelindungan Data Pribadi No. 27 Tahun 2022',
    articles: 'Pasal 65(2) & Pasal 67(2)',
    scope:
      'Melarang pengungkapan data pribadi (foto KTP, swafoto, daftar kontak keluarga) secara melawan hukum untuk memaksa pelunasan utang.',
    remedy: 'Dasar pidana penyalahgunaan data pribadi untuk Satgas PASTI & Patroli Siber.',
  },
  {
    id: 'uuite',
    label: 'UU ITE 1/2024',
    fullTitle: 'Perubahan Kedua UU Informasi dan Transaksi Elektronik (UU No. 1/2024)',
    articles: 'Pasal 27B(2) & Pasal 29',
    scope:
      'Menjerat pesan elektronik berisi pengancaman, pemerasan, atau penyebaran informasi elektronik bermuatan paksaan melalui WhatsApp maupun SMS.',
    remedy: 'Pelampiran bukti digital berhash SHA-256 ke laporan Patroli Siber Polri.',
  },
  {
    id: 'seojk19',
    label: 'SEOJK 19/2023',
    fullTitle: 'SEOJK No. 19/SEOJK.06/2023 tentang Penyelenggaraan LPBBTI',
    articles: 'Ketentuan Akses Data & Penagihan Pindar',
    scope:
      'Membatasi akses aplikasi fintech lending hanya pada kamera, mikrofon, dan lokasi (CAMILAN) serta melarang penyedotan daftar kontak ponsel peminjam.',
    remedy: 'Dasar audit kepatuhan teknis terhadap aplikasi pinjaman daring berizin.',
  },
];

export function ForensicArchitectureBento() {
  const [selectedLawId, setSelectedLawId] = useState<string>('pojk22');
  const activeLaw = LAW_TABS.find((t) => t.id === selectedLawId) ?? LAW_TABS[0];

  return (
    <section
      id="arsitektur-agen"
      className={styles.section}
      aria-labelledby="arsitektur-heading"
    >
      <div className={styles.sectionHead}>
        <h2 id="arsitektur-heading" className={styles.sectionTitle}>
          Dirancang agar AI merapikan bukti, bukan mengarang hukum.
        </h2>
        <p className={styles.sectionLead}>
          Setiap klaim legalitas, pasal, dan data pribadi melewati lapisan deterministik serta dua
          gerbang verifikasi manusia sebelum berkas pengaduan dikeluarkan.
        </p>
      </div>

      <div className={styles.bentoGrid}>
        {/* Tile 1 (7 cols): OJK 2025 Complaint Proportion Graphic */}
        <article className={`${styles.tile} ${styles.tileSpan7}`}>
          <div className={styles.tileTopRow}>
            <h3 className={styles.tileTitle}>Skala Aduan Fintech di Indonesia</h3>
            <span className={styles.monoBadge}>OJK 2025</span>
          </div>

          <div className={styles.metricRow}>
            <div className={`${styles.bigStat} tabularNums`}>21.886</div>
            <div className={styles.statDenominator}>
              <span className="tabularNums">dari 56.620 total pengaduan konsumen</span>
              <span>Porsi sektor fintech mencapai 38,7% sepanjang 2025</span>
            </div>
          </div>

          <div
            className={styles.barTrack}
            role="img"
            aria-label="Proporsi 21.886 pengaduan sektor fintech atau 38,7 persen dari 56.620 total pengaduan OJK 2025"
          >
            <div className={styles.barFillPrimary} style={{ width: '38.7%' }} />
            <div className={styles.barFillRest} style={{ width: '61.3%' }} />
          </div>

          <div className={styles.legendRow}>
            <span className={styles.legendItem}>
              <span className={`${styles.legendSwatch} ${styles.swatchPrimary}`} aria-hidden="true" />
              <span>Sektor Fintech: 21.886 (38,7%)</span>
            </span>
            <span className={styles.legendItem}>
              <span className={`${styles.legendSwatch} ${styles.swatchRest}`} aria-hidden="true" />
              <span>Sektor Jasa Keuangan Lain: 34.734 (61,3%)</span>
            </span>
          </div>

          <p className={styles.sourceFootnote}>
            Sumber: Data pengaduan konsumen layanan keuangan OJK (1 Jan s.d. 28 Des 2025).
          </p>
        </article>

        {/* Tile 2 (5 cols): 2 Human-in-the-Loop Gates + HTTP 409 Guard */}
        <article className={`${styles.tile} ${styles.tileSpan5}`}>
          <div className={styles.tileTopRow}>
            <h3 className={styles.tileTitle}>2 Gerbang Kendali Manusia</h3>
            <span className={styles.amberBadge}>
              <IconHitlGate size={13} />
              <span>HTTP 409 Guard</span>
            </span>
          </div>

          <div className={styles.gateStack}>
            <div className={styles.gateNode}>
              <span className={styles.gateTag}>GATE 1</span>
              <div className={styles.gateCopy}>
                <strong>Tahan Bukti Buram &lt; 75%</strong>
                <span>Foto beresolusi rendah wajib koreksi manual sebelum masuk draf.</span>
              </div>
            </div>

            <div className={styles.gateConnector} aria-hidden="true">
              <IconArrowRight size={14} />
            </div>

            <div className={styles.gateNode}>
              <span className={styles.gateTag}>GATE 2</span>
              <div className={styles.gateCopy}>
                <strong>Sensor [DISENSOR] + 3 Centang Wajib</strong>
                <span>Endpoint /execute menolak eksekusi dengan HTTP 409 jika belum disetujui.</span>
              </div>
            </div>
          </div>

          <div className={styles.empiricalProof}>
            <IconCheck size={15} />
            <span>
              <strong>0 / 40 kebocoran PII (0,0%)</strong> terukur pada evaluasi held-out 40 kasus
              multimodal pasca-sensor.
            </span>
          </div>
        </article>

        {/* Tile 3 (6 cols): Interactive 16-Article Hybrid RAG Browser */}
        <article className={`${styles.tile} ${styles.tileSpan6}`}>
          <div className={styles.tileTopRow}>
            <h3 className={styles.tileTitle}>
              <IconLawBook size={17} />
              <span>Hybrid RAG 17 Pasal Hukum RI</span>
            </h3>
            <span className={styles.monoBadge}>BM25 + TF-IDF + Metadata</span>
          </div>

          <div className={styles.lawTabList} role="tablist" aria-label="Pilih korpus hukum resmi">
            {LAW_TABS.map((tab) => {
              const selected = tab.id === activeLaw.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  className={`${styles.lawTabBtn} ${selected ? styles.lawTabBtnActive : ''}`}
                  onClick={() => setSelectedLawId(tab.id)}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className={styles.lawDetailBox} role="tabpanel" aria-label={activeLaw.label}>
            <div className={styles.lawDetailHead}>
              <span className={styles.lawFullTitle}>{activeLaw.fullTitle}</span>
              <span className={styles.lawArticles}>{activeLaw.articles}</span>
            </div>
            <p className={styles.lawScope}>{activeLaw.scope}</p>
            <div className={styles.lawRemedy}>
              <IconShieldSeal size={15} />
              <span>{activeLaw.remedy}</span>
            </div>
          </div>
        </article>

        {/* Tile 4 (6 cols): Deterministic OJK Fuzzy Router */}
        <article className={`${styles.tile} ${styles.tileSpan6}`}>
          <div className={styles.tileTopRow}>
            <h3 className={styles.tileTitle}>Pencocokan OJK Deterministik</h3>
            <span className={styles.monoBadge}>Tanpa Halusinasi</span>
          </div>

          <p className={styles.tileSub}>
            AI mengekstrak nama aplikasi, lalu mesin deterministik mencocokkan registri OJK dengan
            koreksi salah ketik (fuzzy ratio) sebelum menentukan kanal laporan.
          </p>

          <div className={styles.routeTable}>
            <div className={styles.routeHead}>
              <span>Nama di Bukti</span>
              <span>Hasil Registri</span>
              <span>Kanal Tujuan</span>
            </div>

            <div className={styles.routeRow}>
              <span className={styles.routeInput}>
                &ldquo;Kredit Pinter&rdquo;
                <small>Koreksi fuzzy 92% -&gt; Kredit Pintar</small>
              </span>
              <span className={`${styles.statusPill} ${styles.statusLegal}`}>LEGAL_OJK</span>
              <span className={styles.routeDest}>APPK OJK 157</span>
            </div>

            <div className={styles.routeRow}>
              <span className={styles.routeInput}>
                &ldquo;PinjamKilat Abadi&rdquo;
                <small>Tidak tercatat pada daftar resmi OJK</small>
              </span>
              <span className={`${styles.statusPill} ${styles.statusIllegal}`}>ILEGAL</span>
              <span className={styles.routeDest}>Satgas PASTI &amp; Siber</span>
            </div>
          </div>
        </article>
      </div>
    </section>
  );
}
