'use client';

import Link from 'next/link';
import { AppShell } from '../components/AppShell';
import {
  IconAlert,
  IconArrowRight,
  IconCheck,
  IconChevronDown,
  IconHitlGate,
  IconLawBook,
  IconShieldSeal,
} from '../components/BuktiIcons';
import styles from './bantuan.module.css';

export default function BantuanPage() {
  return (
    <AppShell activeNav="bantuan" mobileBadge="Panduan">
      <div className={styles.stack}>
        {/* Board C Stepped Obsidian Hero */}
        <header className={styles.hero}>
          <div className={styles.steppedColumns} aria-hidden="true">
            <span />
            <span />
            <span />
            <span />
            <span />
            <span />
            <span />
          </div>
          <div className={styles.jadeHalo} aria-hidden="true" />

          <div className={styles.heroInner}>
            <div className={styles.heroCopy}>
              <span className={styles.eyebrow}>PUSAT BANTUAN · JALUR RESMI</span>
              <h1 className={styles.title}>
                Temukan jalur <em className={styles.heroSerif}>yang tepat.</em>
              </h1>
              <p className={styles.sub}>
                Panduan ringkas untuk melaporkan dugaan pelanggaran penagihan, menjaga privasi
                data pribadi, dan memahami batas layanan BuktiTagih AI.
              </p>
            </div>

            {/* Liquid Glass #1 on page: focal trust seal */}
            <div className={styles.heroGlassNote}>
              <span className={styles.heroShield}>
                <IconShieldSeal size={20} />
              </span>
              <span>Keputusan dan persetujuan akhir selalu berada di tangan Anda.</span>
            </div>
          </div>
        </header>

        <section className={styles.pathSection} aria-labelledby="path-title">
          <div className={styles.sectionHeader}>
            <div>
              <span className={styles.sectionEyebrow}>LANGKAH PELAPORAN</span>
              <h2 id="path-title" className={styles.sectionTitle}>
                Pilih berdasarkan status pinjaman
              </h2>
            </div>
            <span className={styles.sectionHint}>Gunakan kanal resmi</span>
          </div>

          <div className={styles.grid} aria-label="Perbedaan jalur pelaporan legal vs ilegal">
            <article className={styles.card}>
              <div className={styles.cardTop}>
                <span className={`${styles.cardBadge} ${styles.badgeTeal}`}>
                  <IconCheck size={14} /> Berizin OJK
                </span>
                <span className={styles.cardIndex}>01</span>
              </div>
              <h3 className={styles.cardTitle}>Pinjol legal</h3>
              <p className={styles.cardIntro}>
                Jika penyelenggara terdaftar tetapi penagihan terasa mengintimidasi, di luar jam
                wajar, atau lebih dari 3 kali sehari:
              </p>
              <ul className={styles.list}>
                <li>
                  <span className={styles.listMarker}>
                    <IconArrowRight size={14} />
                  </span>
                  <span>
                    <strong>APPK OJK</strong>
                    <br />
                    Ajukan pengaduan di <span className="monoCode">kontak157.ojk.go.id</span> atau
                    telepon <span className="monoCode">157</span>.
                  </span>
                </li>
                <li>
                  <span className={styles.listMarker}>
                    <IconArrowRight size={14} />
                  </span>
                  <span>
                    <strong>AFPI</strong>
                    <br />
                    Laporkan dugaan pelanggaran etik oleh penyelenggara berizin melalui asosiasi
                    fintech pendanaan bersama.
                  </span>
                </li>
                <li>
                  <span className={styles.listMarker}>
                    <IconArrowRight size={14} />
                  </span>
                  <span>
                    <strong>Dasar aturan</strong>
                    <br />
                    POJK No. 22 Tahun 2023 &amp; POJK No. 40 Tahun 2024 tentang Layanan Pendanaan
                    Bersama Berbasis Teknologi Informasi.
                  </span>
                </li>
              </ul>
            </article>

            <article className={styles.card}>
              <div className={styles.cardTop}>
                <span className={`${styles.cardBadge} ${styles.badgeCoral}`}>
                  <IconAlert size={14} /> Tidak terdaftar / mengancam
                </span>
                <span className={styles.cardIndex}>02</span>
              </div>
              <h3 className={styles.cardTitle}>Pinjol ilegal</h3>
              <p className={styles.cardIntro}>
                Jika penagih tidak tercantum di daftar OJK atau mengancam menyebarkan foto KTP dan
                kontak pribadi:
              </p>
              <ul className={styles.list}>
                <li>
                  <span className={styles.listMarker}>
                    <IconArrowRight size={14} />
                  </span>
                  <span>
                    <strong>Satgas PASTI OJK</strong>
                    <br />
                    Laporkan entitas keuangan ilegal melalui{' '}
                    <span className="monoCode">satgaspasti@ojk.go.id</span>.
                  </span>
                </li>
                <li>
                  <span className={styles.listMarker}>
                    <IconArrowRight size={14} />
                  </span>
                  <span>
                    <strong>Kementerian Komdigi</strong>
                    <br />
                    Laporkan nomor penagih, tautan APK, dan konten pemerasan di{' '}
                    <span className="monoCode">aduankonten.id</span>.
                  </span>
                </li>
                <li>
                  <span className={styles.listMarker}>
                    <IconArrowRight size={14} />
                  </span>
                  <span>
                    <strong>Patroli Siber Polri</strong>
                    <br />
                    Untuk pemerasan, ancaman kekerasan, atau penyebaran data pribadi (UU No. 1
                    Tahun 2023 KUHP Nasional, UU PDP No. 27/2022, &amp; UU ITE).
                  </span>
                </li>
              </ul>
            </article>
          </div>
        </section>

        <section id="checkpoint" className={styles.faqSection} aria-labelledby="faq-title">
          <div className={styles.sectionHeader}>
            <div>
              <span className={styles.sectionEyebrow}>PRIVASI &amp; PERSETUJUAN</span>
              <h2 id="faq-title" className={styles.sectionTitle}>
                Bagaimana BuktiTagih bekerja
              </h2>
            </div>
            <span className={`${styles.cardBadge} ${styles.badgeAmber}`}>
              <IconHitlGate size={14} /> Kendali manusia
            </span>
          </div>
          <div className={styles.faqCard}>
            <details className={styles.faqItem}>
              <summary className={styles.faqQ}>
                Apa itu checkpoint manusia?
                <span className={styles.chevron}>
                  <IconChevronDown size={17} />
                </span>
              </summary>
              <p className={styles.faqA}>
                BuktiTagih AI menerapkan dua gerbang persetujuan manusia. Di Langkah 3 (Periksa),
                Anda memeriksa ulang hasil pembacaan AI dan menandai data sensitif dengan{' '}
                <span className="monoCode">[DISENSOR]</span>. Di Langkah 4 (Setujui), sistem
                terkunci dan tidak membuat PDF atau mengirim email sebelum Anda mencentang
                konfirmasi akhir.
              </p>
            </details>
            <details className={styles.faqItem}>
              <summary className={styles.faqQ}>
                Bagaimana SHA-256 membantu melindungi bukti?
                <span className={styles.chevron}>
                  <IconChevronDown size={17} />
                </span>
              </summary>
              <p className={styles.faqA}>
                Saat berkas dipilih, browser menghitung hash SHA-256 secara lokal sebagai penanda
                integritas digital. Hash membantu memeriksa apakah berkas berubah dalam audit trail
                pengaduan.
              </p>
            </details>
            <details className={styles.faqItem}>
              <summary className={styles.faqQ}>
                Apakah email dikirim ke OJK saat mencoba demo?
                <span className={styles.chevron}>
                  <IconChevronDown size={17} />
                </span>
              </summary>
              <p className={styles.faqA}>
                Tidak. Selama mode demo atau pengujian, seluruh domain resmi regulator dialihkan
                aman ke Sandbox (<span className="monoCode">demo-sandbox@buktitagih.local</span>)
                agar tidak mengirim spam ke instansi pemerintah.
              </p>
            </details>
          </div>
        </section>

        <section className={styles.bottomGrid} aria-label="Batasan layanan dan mulai kasus">
          <article className={styles.limitsCard}>
            <span className={styles.limitsIcon}>
              <IconLawBook size={19} />
            </span>
            <div>
              <span className={styles.sectionEyebrow}>PENTING DIKETAHUI</span>
              <h2 className={styles.limitsTitle}>Batasan layanan</h2>
              <p>
                BuktiTagih AI membantu menyusun dokumentasi bukti dan memberikan indikasi pasal
                berbasis korpus regulasi resmi. Layanan ini bukan pengganti nasihat hukum formal
                dari advokat atau lembaga bantuan hukum (LBH).
              </p>
            </div>
          </article>

          <aside className={styles.ctaCard}>
            <span className={styles.ctaEyebrow}>SIAP MULAI?</span>
            <h2>Susun bukti dengan lebih terarah.</h2>
            <Link href="/kasus/baru" className={styles.ctaBtn}>
              <span>Mulai kasus baru</span>
              <IconArrowRight size={17} />
            </Link>
          </aside>
        </section>
      </div>
    </AppShell>
  );
}
