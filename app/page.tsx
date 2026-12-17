'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AppShell } from './components/AppShell';
import {
  IconAlert,
  IconArrowRight,
  IconCheck,
  IconFolder,
  IconHitlGate,
  IconLawBook,
  IconShieldSeal,
} from './components/BuktiIcons';
import { CaseStepper } from './components/CaseStepper';
import { DemoScenario, listDemoScenarios } from './services/agentApi';
import styles from './beranda.module.css';

export default function BerandaPage() {
  const router = useRouter();
  const [demos, setDemos] = useState<DemoScenario[]>([]);
  const [demosLoading, setDemosLoading] = useState(true);
  const [demosError, setDemosError] = useState('');
  const [launchingDemoId, setLaunchingDemoId] = useState<string | null>(null);
  const [recentCase, setRecentCase] = useState<{ caseId: string; url: string } | null>(null);

  useEffect(() => {
    try {
      const savedUrl = window.sessionStorage.getItem('buktitagih_latest_case_url');
      const savedId = window.sessionStorage.getItem('buktitagih_latest_case_id');
      if (savedUrl && savedId) {
        setRecentCase({ caseId: savedId, url: savedUrl });
      }
    } catch {
      // Ignore storage access errors
    }

    let active = true;
    listDemoScenarios()
      .then((items) => {
        if (!active) return;
        setDemos(items);
        setDemosError('');
      })
      .catch((err) => {
        if (!active) return;
        setDemosError(
          err instanceof Error ? err.message : 'Layanan agen tidak merespons di port 8001.',
        );
      })
      .finally(() => {
        if (active) setDemosLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const createCaseId = (prefix: string): string => {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return `${prefix}-${crypto.randomUUID()}`;
    }
    return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  };

  const handleLaunchDemo = (scenarioId: string) => {
    setLaunchingDemoId(scenarioId);
    const caseId = createCaseId('BT');
    const url = `/cases/${encodeURIComponent(caseId)}?demo=${encodeURIComponent(scenarioId)}`;
    try {
      window.sessionStorage.setItem('buktitagih_latest_case_id', caseId);
      window.sessionStorage.setItem('buktitagih_latest_case_url', url);
    } catch {
      // Ignore storage failures
    }
    router.push(url);
  };

  return (
    <AppShell activeNav="beranda" mobileBadge={recentCase ? `#${recentCase.caseId}` : 'Anonim'}>
      <div className={styles.pageStack}>
        {/* Hero */}
        <section className={styles.heroWrap} aria-labelledby="beranda-title">
          <div className={styles.heroTextCol}>
            <span className={styles.assistantBadge}>
              <IconShieldSeal size={15} />
              <span>Asisten Pengaduan Pinjol</span>
            </span>
            <h1 id="beranda-title" className={styles.heroTitle}>
              Kamu tidak sendirian.
            </h1>
            <p className={styles.heroSub}>
              Kita rapikan bukti penagihan satu per satu sampai siap diajukan. Tidak ada yang
              dikirim sebelum kamu setuju.
            </p>
          </div>

          <div className={styles.heroActions}>
            <Link href="/kasus/baru" className={styles.primaryBtn}>
              <span>Mulai kasus baru</span>
              <IconArrowRight size={18} />
            </Link>
            <a href="#simulasi-demo" className={styles.secondaryBtn}>
              <span>Coba Demo</span>
            </a>
          </div>
        </section>

        {/* Active / Sample Case Card + Checkpoint Anda Card (docs/UI.pdf Page 2 & 4) */}
        <section className={styles.overviewGrid} aria-label="Ringkasan alur kasus dan checkpoint">
          <div className={styles.casePreviewCard}>
            <div className={styles.casePreviewTop}>
              <div className={styles.caseIconRow}>
                <span className={styles.indigoIconBox}>
                  <IconFolder size={20} />
                </span>
                <div>
                  <h2 className={styles.casePreviewTitle}>
                    {recentCase ? `Kasus #${recentCase.caseId}` : 'Kasus Contoh #BT-0142'}
                  </h2>
                  <p className={styles.casePreviewMeta}>
                    {recentCase
                      ? 'Sesi kasus aktif tersimpan di browser ini'
                      : 'Budi Contoh · 0812-0000-0000 · Simulasi siap pakai'}
                  </p>
                </div>
              </div>
              <span className={styles.activePill}>Aktif</span>
            </div>

            <CaseStepper currentStep={2} compact />

            {recentCase ? (
              <Link href={recentCase.url} className={styles.demoCta}>
                <span>Lanjutkan kasus aktif</span>
                <IconArrowRight size={16} />
              </Link>
            ) : (
              <Link href="/kasus/baru" className={styles.demoCta}>
                <span>Unggah bukti penagihan kamu</span>
                <IconArrowRight size={16} />
              </Link>
            )}
          </div>

          <aside className={styles.checkpointCard} aria-labelledby="checkpoint-home-title">
            <div className={styles.checkpointHead}>
              <span className={styles.lockIconBox}>
                <IconHitlGate size={18} />
              </span>
              <div>
                <h2 id="checkpoint-home-title" className={styles.checkpointTitle}>
                  Checkpoint Anda
                </h2>
                <p className={styles.checkpointText}>
                  AI hanya menyusun draf. Tidak ada yang dikirim sebelum kamu setuju. Kamu dapat
                  menyensor data pribadi menjadi <span className="monoCode">[DISENSOR]</span>{' '}
                  terlebih dahulu.
                </p>
              </div>
            </div>
            <Link
              href={recentCase ? recentCase.url : '/bantuan#checkpoint'}
              className={styles.checkpointLink}
            >
              <span>{recentCase ? 'Buka langkah persetujuan' : 'Pelajari cara kerja checkpoint'}</span>
              <IconArrowRight size={15} />
            </Link>
          </aside>
        </section>

        {/* Cara kerjanya */}
        <section className={styles.sectionBlock} aria-labelledby="cara-kerja-title">
          <div className={styles.sectionHeader}>
            <h2 id="cara-kerja-title" className={styles.sectionTitle}>
              Cara kerjanya
            </h2>
          </div>

          <div className={styles.stepsGrid}>
            <article className={styles.stepCard}>
              <span className={`${styles.stepNumBadge} ${styles.numMint}`}>01</span>
              <div>
                <h3 className={styles.stepCardTitle}>Kumpulkan tangkapan layar</h3>
                <p className={styles.stepCardDesc}>
                  Unggah chat ancaman, sebar data, atau log panggilan. Sidik jari SHA-256 dihitung
                  di perangkat kamu.
                </p>
              </div>
            </article>

            <article className={styles.stepCard}>
              <span className={`${styles.stepNumBadge} ${styles.numIndigo}`}>02</span>
              <div>
                <h3 className={styles.stepCardTitle}>AI cek legalitas &amp; pelanggaran</h3>
                <p className={styles.stepCardDesc}>
                  Dicocokkan ke daftar resmi OJK dan pasal hukum dengan bahasa yang jelas.
                </p>
              </div>
            </article>

            <article className={styles.stepCard}>
              <span className={`${styles.stepNumBadge} ${styles.numAmber}`}>03</span>
              <div>
                <h3 className={styles.stepCardTitle}>Kamu periksa dan setujui</h3>
                <p className={styles.stepCardDesc}>
                  Sensor data sensitif dulu sebelum berkas PDF dan email pengaduan dibuat.
                </p>
              </div>
            </article>
          </div>
        </section>

        {/* 1-Click Synthetic Demo */}
        <section
          id="simulasi-demo"
          className={styles.demoCardContainer}
          aria-labelledby="demo-title"
        >
          <div className={styles.sectionHeader}>
            <div>
              <h2 id="demo-title" className={styles.sectionTitle}>
                Coba tanpa data sendiri
              </h2>
              <p className={styles.sectionSub}>
                Jalankan penyelidikan penuh 1-klik dengan data contoh untuk melihat alur agen,
                checkpoint manusia, dan audit trail tanpa login.
              </p>
            </div>
            <span className={styles.syntheticBanner}>Data demo 100% fiktif</span>
          </div>

          {demosLoading && (
            <div className={`${styles.stateBox} ${styles.stateInfo}`} role="status">
              Memuat skenario simulasi dari layanan agen...
            </div>
          )}

          {!demosLoading && demosError && (
            <div className={`${styles.stateBox} ${styles.stateError}`} role="alert">
              <IconAlert size={18} />
              <div>
                <strong>Layanan agen belum tersambung:</strong> {demosError}. Jalankan{' '}
                <span className="monoCode">uvicorn app.main:app --port 8001</span> di folder{' '}
                <span className="monoCode">agent-service/</span> untuk menjalankan simulasi live.
              </div>
            </div>
          )}

          {!demosLoading && !demosError && demos.length > 0 && (
            <div className={styles.demoGrid}>
              {demos.map((demo) => {
                const isIllegal = demo.scenario_id.includes('illegal');
                const isBusy = launchingDemoId === demo.scenario_id;
                return (
                  <button
                    key={demo.scenario_id}
                    type="button"
                    className={styles.demoBtnCard}
                    disabled={launchingDemoId !== null}
                    onClick={() => handleLaunchDemo(demo.scenario_id)}
                  >
                    <span
                      className={`${styles.demoBadge} ${
                        isIllegal ? styles.demoBadgeIllegal : styles.demoBadgeLegal
                      }`}
                    >
                      {isIllegal ? <IconAlert size={14} /> : <IconCheck size={14} />}
                      <span>
                        {isIllegal
                          ? 'Jalur Satgas PASTI (Pinjol Ilegal)'
                          : 'Jalur APPK OJK (Fintech Legal)'}
                      </span>
                    </span>
                    <span className={styles.demoTitle}>{demo.title}</span>
                    <span className={styles.demoDesc}>{demo.description}</span>
                    <span className={styles.demoCta}>
                      <span>
                        {isBusy
                          ? 'Membuka ruang kasus...'
                          : isIllegal
                            ? 'Jalankan Skenario Pinjol Ilegal'
                            : 'Jalankan Skenario Pinjol Legal (>3x/hari)'}
                      </span>
                      <IconArrowRight size={16} />
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Verified OJK Data Fact & Privacy Reassurance */}
        <section className={styles.factCard} aria-label="Konteks pengaduan fintech OJK">
          <IconLawBook size={20} className={styles.factIcon} />
          <div>
            <strong>Mengapa bukti terstruktur penting:</strong> OJK mencatat{' '}
            <strong>21.886 pengaduan sektor fintech</strong> dari total 56.620 pengaduan konsumen
            sepanjang 2025. Mengelompokkan bukti dengan kronologi yang rapi dan bebas kebocoran data
            mempermudah pelaporan ke APPK OJK atau Satgas PASTI.
          </div>
        </section>

        <footer className={styles.privacyFooter}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
            <IconHitlGate size={14} />
            <span>Sesi anonim tanpa akun · Bukan pengganti nasihat hukum formal</span>
          </span>
          <span className="monoCode">Domain instansi dialihkan ke Sandbox saat demo</span>
        </footer>
      </div>
    </AppShell>
  );
}
