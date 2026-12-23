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
  IconUpload,
} from './components/BuktiIcons';
import { CaseStepper } from './components/CaseStepper';
import { FirstVisitGuide } from './components/FirstVisitGuide';
import { DemoScenario, listDemoScenarios } from './services/agentApi';
import { generateCaseId } from './utils/caseId';
import styles from './beranda.module.css';

export default function BerandaPage() {
  const router = useRouter();
  const [demos, setDemos] = useState<DemoScenario[]>([]);
  const [demosLoading, setDemosLoading] = useState(true);
  const [demosError, setDemosError] = useState('');
  const [launchingDemoId, setLaunchingDemoId] = useState<string | null>(null);
  const [recentCase, setRecentCase] = useState<{ caseId: string; url: string } | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);

  const finishGuide = () => {
    try {
      window.localStorage.setItem('buktitagih_guide_seen', 'true');
      window.localStorage.setItem('buktitagih_pwa_guide_seen', 'true');
    } catch {
      // Ignore storage access errors.
    }
    setGuideOpen(false);
  };

  useEffect(() => {
    let guideAlreadySeen = false;
    try {
      guideAlreadySeen =
        window.localStorage.getItem('buktitagih_guide_seen') === 'true' ||
        window.localStorage.getItem('buktitagih_pwa_guide_seen') === 'true';
    } catch {
      // Show the guide when browser storage is unavailable.
    }

    let isStandalone = document.documentElement.dataset.launchSplash === 'pending';
    if (!isStandalone) {
      try {
        isStandalone =
          window.matchMedia('(display-mode: standalone)').matches ||
          (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
      } catch {
        // Treat as a regular browser tab when display-mode detection is unavailable.
      }
    }

    // In the installed PWA, LaunchSplash owns the first-run guide timing.
    if (!guideAlreadySeen && !isStandalone) {
      setGuideOpen(true);
    }
  }, []);

  useEffect(() => {
    try {
      const savedUrl = window.sessionStorage.getItem('buktitagih_latest_case_url');
      const savedId = window.sessionStorage.getItem('buktitagih_latest_case_id');
      if (savedUrl && savedId) setRecentCase({ caseId: savedId, url: savedUrl });
    } catch {
      // Ignore storage access errors.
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

  const handleLaunchDemo = (scenarioId: string) => {
    setLaunchingDemoId(scenarioId);
    const caseId = generateCaseId('BT');
    const url = `/cases/${encodeURIComponent(caseId)}?demo=${encodeURIComponent(scenarioId)}`;
    try {
      window.sessionStorage.setItem('buktitagih_latest_case_id', caseId);
      window.sessionStorage.setItem('buktitagih_latest_case_url', url);
    } catch {
      // Ignore storage failures.
    }
    router.push(url);
  };

  return (
    <AppShell activeNav="beranda" mobileBadge={recentCase ? 'Kasus aktif' : 'Tanpa akun'}>
      <div className={styles.pageStack}>
        <header className={styles.pageHeading}>
          <div>
            <span className={styles.eyebrow}>BANTUAN PENGADUAN · TANPA AKUN</span>
            <h1 className={styles.pageTitle}>Kami bantu rapikan bukti.</h1>
            <p className={styles.pageSubtitle}>Mulai dari foto atau berkas yang kamu punya.</p>
          </div>
          <span className={styles.privacyPill}><IconShieldSeal size={15} /> Kamu tetap memegang kendali</span>
        </header>

        <section className={styles.heroCard} aria-labelledby="hero-title">
          <div className={styles.heroContent}>
            <span className={styles.heroKicker}>PENDAMPING PENGADUAN</span>
            <h2 id="hero-title" className={styles.heroTitle}>Bukti rapi.<br />Langkah lebih tenang.</h2>
            <p className={styles.heroSub}>Pilih bukti, periksa rangkumannya, lalu tentukan sendiri langkah berikutnya.</p>
            <div className={styles.heroActions}>
              <Link href="/kasus/baru" className={styles.primaryBtn}>
                <IconUpload size={17} /><span>Mulai kasus baru</span><IconArrowRight size={17} />
              </Link>
              <button type="button" className={styles.heroTextLink} onClick={() => setGuideOpen(true)}>Cara pakainya <IconArrowRight size={15} /></button>
            </div>
          </div>
          <div className={styles.heroArtwork} aria-hidden="true">
            <div className={styles.artHalo} />
            <div className={styles.artDocument}><span /><span /><span /><span /></div>
            <div className={styles.artShield}><IconShieldSeal size={43} /></div>
            <div className={styles.artCaption}><span className={styles.artDot} /> Privasi terjaga</div>
          </div>
        </section>

        <section className={styles.mobileQuickGuide} aria-labelledby="quick-guide-title">
          <div className={styles.quickGuideHeading}>
            <span className={styles.quickGuideEyebrow}>MUDAH DIMULAI</span>
            <h2 id="quick-guide-title">Apa yang akan kamu lakukan?</h2>
          </div>
          <ol className={styles.quickSteps}>
            <li>
              <span className={styles.quickStepNumber}>01</span>
              <strong>Pilih bukti</strong>
              <small>3–10 berkas</small>
            </li>
            <li>
              <span className={styles.quickStepNumber}>02</span>
              <strong>Baca rangkuman</strong>
              <small>Kronologi &amp; draf</small>
            </li>
            <li>
              <span className={styles.quickStepNumber}>03</span>
              <strong>Tentukan langkah</strong>
              <small>Setelah diperiksa</small>
            </li>
          </ol>
          <p className={styles.quickGuidePromise}>
            <IconHitlGate size={16} /> Kamu periksa dulu, tidak ada yang diteruskan tanpa persetujuanmu.
          </p>
        </section>

        <section className={styles.overviewGrid} aria-label="Ringkasan kasus dan kendali persetujuan">
          <article className={styles.casePreviewCard}>
            <div className={styles.cardHeading}>
              <div className={styles.cardHeadingText}>
                <span className={styles.sectionEyebrow}>RUANG KERJAMU</span>
                <h2 className={styles.cardTitle}>{recentCase ? 'Kasus tersimpan' : 'Belum ada kasus'}</h2>
                <p className={styles.cardMeta}>{recentCase ? 'Kamu bisa melanjutkan dari perangkat ini.' : 'Mulai dengan memilih bukti penagihan.'}</p>
              </div>
              <span className={`${styles.statusPill} ${recentCase ? styles.statusActive : ''}`}>
                <span className={styles.statusDot} />{recentCase ? 'Dilanjutkan' : 'Siap dimulai'}
              </span>
            </div>
            <div className={styles.stepperWrap}><CaseStepper currentStep={2} compact /></div>
            <Link href={recentCase ? recentCase.url : '/kasus/baru'} className={styles.cardAction}>
              <span>{recentCase ? 'Lanjutkan kasus' : 'Unggah bukti pertama'}</span><IconArrowRight size={17} />
            </Link>
          </article>

          <aside className={styles.checkpointCard} aria-labelledby="checkpoint-home-title">
            <span className={styles.checkpointIcon}><IconHitlGate size={19} /></span>
            <span className={styles.sectionEyebrow}>KENDALI TETAP DI TANGANMU</span>
            <h2 id="checkpoint-home-title" className={styles.checkpointTitle}>Kamu selalu memutuskan.</h2>
            <p className={styles.checkpointText}>Periksa draf dan lindungi data pribadimu. Tidak ada yang diteruskan tanpa izinmu.</p>
            <Link href={recentCase ? recentCase.url : '/bantuan#checkpoint'} className={styles.checkpointLink}>
              {recentCase ? 'Buka langkah persetujuan' : 'Pelajari checkpoint'} <IconArrowRight size={15} />
            </Link>
          </aside>
        </section>

        <section className={`${styles.sectionBlock} ${styles.mobileExtra}`} aria-labelledby="cara-kerja-title">
          <div className={styles.sectionHeader}>
            <div><span className={styles.sectionEyebrow}>ALUR SINGKAT</span><h2 id="cara-kerja-title" className={styles.sectionTitle}>Mulai dari sini</h2></div>
            <Link href="/bantuan" className={styles.subtleLink}>Cara kerja <IconArrowRight size={15} /></Link>
          </div>
          <div className={styles.stepsGrid}>
            <article className={styles.stepCard}>
              <span className={`${styles.stepIcon} ${styles.stepMint}`}><IconUpload size={19} /></span>
              <span className={styles.stepIndex}>01</span>
              <h3 className={styles.stepCardTitle}>Kumpulkan bukti</h3>
              <p className={styles.stepCardDesc}>Unggah tangkapan layar chat, log panggilan, atau dokumen penagihan.</p>
            </article>
            <article className={styles.stepCard}>
              <span className={`${styles.stepIcon} ${styles.stepBlue}`}><IconLawBook size={19} /></span>
              <span className={styles.stepIndex}>02</span>
              <h3 className={styles.stepCardTitle}>Tinjau temuan</h3>
              <p className={styles.stepCardDesc}>Susun kronologi dan pahami indikasi dengan bahasa yang jelas.</p>
            </article>
            <article className={styles.stepCard}>
              <span className={`${styles.stepIcon} ${styles.stepSand}`}><IconHitlGate size={19} /></span>
              <span className={styles.stepIndex}>03</span>
              <h3 className={styles.stepCardTitle}>Setujui sendiri</h3>
              <p className={styles.stepCardDesc}>Periksa draf dan sensor data pribadi sebelum berkas disiapkan.</p>
            </article>
          </div>
        </section>

        <section id="simulasi-demo" className={`${styles.demoCardContainer} ${styles.mobileExtra}`} aria-labelledby="demo-title">
          <div className={styles.sectionHeader}>
            <div>
              <span className={styles.sectionEyebrow}>COBA DULU, TANPA RISIKO</span>
              <h2 id="demo-title" className={styles.sectionTitle}>Jelajahi simulasi</h2>
              <p className={styles.sectionSub}>Lihat alur pemeriksaan dengan skenario fiktif, tanpa mengunggah data pribadi.</p>
            </div>
            <span className={styles.syntheticBanner}><IconCheck size={14} /> Data sepenuhnya fiktif</span>
          </div>

          {demosLoading && <div className={`${styles.stateBox} ${styles.stateInfo}`} role="status">Menyiapkan skenario simulasi…</div>}
          {!demosLoading && demosError && (
            <div className={`${styles.stateBox} ${styles.stateError}`} role="alert">
              <IconAlert size={18} /><div><strong>Simulasi belum tersedia.</strong> {demosError}. Jalankan layanan agen pada port 8001 untuk mengaktifkannya.</div>
            </div>
          )}
          {!demosLoading && !demosError && demos.length > 0 && (
            <div className={styles.demoGrid}>
              {demos.map((demo) => {
                const isIllegal = demo.scenario_id.includes('illegal');
                const isBusy = launchingDemoId === demo.scenario_id;
                return (
                  <button key={demo.scenario_id} type="button" className={styles.demoBtnCard} disabled={launchingDemoId !== null} onClick={() => handleLaunchDemo(demo.scenario_id)}>
                    <span className={`${styles.demoBadge} ${isIllegal ? styles.demoBadgeIllegal : styles.demoBadgeLegal}`}>
                      {isIllegal ? <IconAlert size={14} /> : <IconCheck size={14} />}
                      {isIllegal ? 'Penagihan pinjol ilegal' : 'Fintech legal · frekuensi penagihan'}
                    </span>
                    <span className={styles.demoTitle}>{demo.title}</span>
                    <span className={styles.demoDesc}>{demo.description}</span>
                    <span className={styles.demoCta}><span>{isBusy ? 'Membuka simulasi…' : 'Jalankan simulasi'}</span><IconArrowRight size={16} /></span>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        <section className={`${styles.factCard} ${styles.mobileExtra}`} aria-label="Konteks pengaduan fintech OJK">
          <span className={styles.factIcon}><IconLawBook size={19} /></span>
          <p><strong>Bukti yang terstruktur membantu.</strong> OJK mencatat 21.886 pengaduan sektor fintech dari total 56.620 pengaduan konsumen sepanjang 2025. Kronologi yang rapi dapat membantu proses pelaporan ke APPK OJK atau Satgas PASTI.</p>
          <span className={styles.factSource}>DATA OJK · 2025</span>
        </section>

        <footer className={styles.privacyFooter}>
          <span><IconHitlGate size={14} /> Sesi anonim tanpa akun · Bukan pengganti nasihat hukum formal</span>
          <span>Persetujuan akhir selalu milikmu</span>
        </footer>
      </div>
      <FirstVisitGuide open={guideOpen} onFinish={finishGuide} />
    </AppShell>
  );
}