'use client';

import Link from 'next/link';
import { AppShell } from '../components/AppShell';
import {
  IconAlert,
  IconArrowRight,
  IconCheck,
  IconHitlGate,
  IconLawBook,
} from '../components/BuktiIcons';
import styles from './bantuan.module.css';

export default function BantuanPage() {
  return (
    <AppShell activeNav="bantuan" mobileBadge="Panduan">
      <div className={styles.stack}>
        <header className={styles.header}>
          <h1 className={styles.title}>Bantuan &amp; Panduan Kanal Pengaduan</h1>
          <p className={styles.sub}>
            Kenali jalur pelaporan resmi yang tepat berdasarkan status legalitas pinjaman online,
            hak konsumen menurut POJK, serta cara BuktiTagih AI melindungi data pribadimu.
          </p>
        </header>

        <section className={styles.grid} aria-label="Perbedaan jalur pelaporan legal vs ilegal">
          <article className={styles.card}>
            <span className={`${styles.cardBadge} ${styles.badgeTeal}`}>
              <IconCheck size={14} />
              <span>Pinjol Legal Berizin OJK</span>
            </span>
            <h2 className={styles.cardTitle}>Jalur APPK OJK &amp; AFPI</h2>
            <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
              Jika aplikasi penagih terdaftar resmi di OJK tetapi menagih dengan intimidasi, di luar
              jam wajar, atau lebih dari 3 kali sehari:
            </p>
            <ul className={styles.list}>
              <li>
                <strong>APPK OJK:</strong> Portal pengaduan konsumen resmi di{' '}
                <span className="monoCode">kontak157.ojk.go.id</span> atau telepon{' '}
                <span className="monoCode">157</span>.
              </li>
              <li>
                <strong>AFPI:</strong> Asosiasi Fintech Pendanaan Bersama Indonesia untuk sanksi etik
                penyelenggara berizin.
              </li>
              <li>
                <strong>Dasar Aturan:</strong> POJK No. 22 Tahun 2023 tentang Pelindungan Konsumen
                dan Masyarakat di Sektor Jasa Keuangan.
              </li>
            </ul>
          </article>

          <article className={styles.card}>
            <span className={`${styles.cardBadge} ${styles.badgeCoral}`}>
              <IconAlert size={14} />
              <span>Pinjol Ilegal / Tidak Terdaftar</span>
            </span>
            <h2 className={styles.cardTitle}>Jalur Satgas PASTI, Komdigi &amp; Polri</h2>
            <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
              Jika penagih tidak ada di daftar OJK atau mengancam menyebar foto KTP dan kontak
              pribadi:
            </p>
            <ul className={styles.list}>
              <li>
                <strong>Satgas PASTI OJK:</strong> Pemblokiran entitas keuangan ilegal melalui{' '}
                <span className="monoCode">satgaspasti@ojk.go.id</span>.
              </li>
              <li>
                <strong>Kementerian Komdigi:</strong> Pelaporan nomor penagih, tautan APK, dan
                konten pemerasan di <span className="monoCode">aduankonten.id</span>.
              </li>
              <li>
                <strong>Patroli Siber Polri:</strong> Untuk tindak pemerasan, ancaman kekerasan, atau
                penyebaran data pribadi (UU PDP No. 27/2022 &amp; UU ITE).
              </li>
            </ul>
          </article>
        </section>

        <section id="checkpoint" className={styles.faqCard} aria-labelledby="faq-title">
          <span className={`${styles.cardBadge} ${styles.badgeAmber}`}>
            <IconHitlGate size={14} />
            <span>Privasi &amp; Checkpoint Manusia</span>
          </span>
          <h2 id="faq-title" className={styles.cardTitle}>
            Pertanyaan Umum (FAQ Privasi &amp; Cara Kerja)
          </h2>

          <div className={styles.faqItem}>
            <h3 className={styles.faqQ}>Apa itu &ldquo;Checkpoint Anda&rdquo; (Human-in-the-Loop)?</h3>
            <p className={styles.faqA}>
              BuktiTagih AI menerapkan dua gerbang persetujuan manusia. Di Langkah 3 (Periksa), kamu
              memeriksa ulang hasil pembacaan AI dan menandai data sensitif dengan{' '}
              <span className="monoCode">[DISENSOR]</span>. Di Langkah 4 (Setujui), sistem terkunci
              dan tidak membuat PDF atau mengirim email sebelum kamu mencentang konfirmasi akhir.
            </p>
          </div>

          <div className={styles.faqItem}>
            <h3 className={styles.faqQ}>Bagaimana sidik jari SHA-256 melindungi bukti saya?</h3>
            <p className={styles.faqA}>
              Saat berkas dipilih, browser langsung menghitung hash SHA-256 secara lokal sebagai
              penanda integritas digital berkas sehingga bukti dapat diverifikasi keasliannya dalam
              audit trail pengaduan.
            </p>
          </div>

          <div className={styles.faqItem}>
            <h3 className={styles.faqQ}>Apakah email benar-benar dikirim ke OJK saat mencoba demo?</h3>
            <p className={styles.faqA}>
              Tidak. Selama mode demo atau pengujian, seluruh domain resmi regulator dialihkan aman
              ke Sandbox (<span className="monoCode">demo-sandbox@buktitagih.local</span>) agar
              tidak mengirim spam ke instansi pemerintah.
            </p>
          </div>
        </section>

        <section className={styles.card} aria-label="Dasar hukum perlindungan konsumen">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <IconLawBook size={18} />
            <h2 className={styles.cardTitle}>Batasan Layanan</h2>
          </div>
          <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
            BuktiTagih AI membantu menyusun dokumentasi bukti dan memberikan indikasi pasal berbasis
            korpus regulasi resmi. Sistem ini bukan pengganti nasihat hukum formal dari advokat atau
            lembaga bantuan hukum (LBH).
          </p>
          <Link href="/kasus/baru" className={styles.ctaBtn}>
            <span>Mulai susun bukti kasus</span>
            <IconArrowRight size={17} />
          </Link>
        </section>
      </div>
    </AppShell>
  );
}
