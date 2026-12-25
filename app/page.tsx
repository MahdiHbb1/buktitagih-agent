'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AppShell } from './components/AppShell';
import {
  IconArrowRight,
  IconCheck,
  IconFileText,
  IconHitlGate,
  IconShieldSeal,
  IconUpload,
} from './components/BuktiIcons';
import { FirstVisitGuide } from './components/FirstVisitGuide';
import { DemoScenario, listDemoScenarios } from './services/agentApi';
import { generateCaseId } from './utils/caseId';
import styles from './vaultmark-home.module.css';

type DemoScenarioSummary = Pick<DemoScenario, 'scenario_id' | 'title' | 'description'>;

const HOME_DEMOS: DemoScenarioSummary[] = [
  {
    scenario_id: 'demo-illegal-satgas',
    title: 'Skenario A: Pinjol ilegal',
    description: 'Contoh ancaman dan penyebaran data pribadi.',
  },
  {
    scenario_id: 'demo-legal-flooding',
    title: 'Skenario B: Pinjol legal OJK',
    description: 'Contoh penagihan berulang (flooding) dalam satu hari.',
  },
];

export default function BerandaPage() {
  const router = useRouter();
  const [demos, setDemos] = useState<DemoScenarioSummary[]>(HOME_DEMOS);
  const [launchingDemoId, setLaunchingDemoId] = useState<string | null>(null);
  const [recentCase, setRecentCase] = useState<{ caseId: string; url: string } | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);

  const finishGuide = () => {
    try {
      window.localStorage.setItem('buktitagih_guide_seen', 'true');
    } catch {
      // Ignore storage access errors.
    }
    setGuideOpen(false);
  };

  useEffect(() => {
    try {
      const savedUrl = window.sessionStorage.getItem('buktitagih_latest_case_url');
      const savedId = window.sessionStorage.getItem('buktitagih_latest_case_id');
      if (savedUrl && savedId) setRecentCase({ caseId: savedId, url: savedUrl });

      const seenGuide = window.localStorage.getItem('buktitagih_guide_seen') === 'true';
      if (!seenGuide && document.documentElement.dataset.launchSplash !== 'pending') {
        setGuideOpen(true);
      }
    } catch {
      // Ignore storage access errors.
    }

    let active = true;
    listDemoScenarios()
      .then((items) => {
        if (!active) return;
        if (items.length > 0) {
          setDemos(items.map(({ scenario_id, title, description }) => ({
            scenario_id,
            title,
            description,
          })));
        }
      })
      .catch(() => {
        // Keep the front-end demo cards visible when the agent service is offline.
      });

    return () => {
      active = false;
    };
  }, []);

  const handleLaunchDemo = (scenarioId: string) => {
    setLaunchingDemoId(scenarioId);
    const caseId = generateCaseId('VM');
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
        <section className={styles.heroCard} aria-labelledby="hero-title">
          <div className={styles.heroCopy}>
            <span className={styles.heroKicker}>PENDAMPING PENGADUAN PRIBADI</span>
            <h1 id="hero-title" className={styles.heroTitle}>
              Bukti rapi.
            </h1>
            <p className={styles.heroTagline}>Bukti teror pinjol, tertata siap lapor.</p>
            <p className={styles.heroDescription}>
              Kumpulkan bukti, baca rangkuman, lalu tentukan sendiri langkah berikutnya. Tanpa akun.
            </p>
            <div className={styles.heroActions}>
              <Link href="/kasus/baru" className={styles.primaryButton}>
                <IconUpload size={17} />
                <span>Mulai kumpulkan bukti</span>
                <IconArrowRight size={17} />
              </Link>
            </div>
            <div className={styles.heroTrust}>
              <span><IconCheck size={14} /> Tanpa akun</span>
              <span><IconCheck size={14} /> Keputusan tetap milikmu</span>
            </div>
          </div>

          <div className={styles.heroArtwork}>
            <div className={styles.artHalo} />
            <button
              type="button"
              className={`${styles.glassButton} ${styles.artworkGuideButton}`}
              onPointerDown={() => setGuideOpen(true)}
              onClick={() => setGuideOpen(true)}
            >
              Cara pakai
            </button>
            <div className={styles.documentGlass}>
              <div className={styles.documentHeading}>
                <span><IconFileText size={17} /> Ringkasan bukti</span>
                <IconCheck size={16} />
              </div>
              <div className={styles.documentLine} />
              <div className={styles.documentLineShort} />
              <div className={styles.documentRule} />
              <div className={styles.documentLine} />
              <div className={styles.documentLineMedium} />
              <div className={styles.documentSeal}><IconShieldSeal size={16} /> Siap kamu periksa</div>
            </div>
            <div className={styles.floatingShield}><IconShieldSeal size={28} /></div>
          </div>
        </section>

        <section className={styles.quickGuide} aria-labelledby="quick-guide-title">
          <div className={styles.quickGuideHeader}>
            <div>
              <span className={styles.sectionEyebrow}>MUDAH DIMULAI</span>
              <h2 id="quick-guide-title" className={styles.sectionTitle}>Apa yang akan kamu lakukan?</h2>
            </div>
            <p className={styles.sectionIntro}>Hanya tiga langkah. Kamu tetap memegang kendali.</p>
          </div>
          <ol className={styles.quickSteps}>
            <li className={styles.quickStep}>
              <span className={styles.stepNumber}>01</span>
              <span className={styles.stepIcon}><IconUpload size={18} /></span>
              <strong>Pilih bukti</strong>
              <small>Tambahkan 3–10 foto atau berkas sekaligus.</small>
            </li>
            <li className={styles.quickStep}>
              <span className={styles.stepNumber}>02</span>
              <span className={styles.stepIcon}><IconFileText size={18} /></span>
              <strong>Baca rangkuman</strong>
              <small>Lihat urutan kejadian dan draf laporan.</small>
            </li>
            <li className={styles.quickStep}>
              <span className={styles.stepNumber}>03</span>
              <span className={styles.stepIcon}><IconHitlGate size={18} /></span>
              <strong>Tentukan langkah</strong>
              <small>Periksa dan setujui sendiri sebelum lanjut.</small>
            </li>
          </ol>
          <p className={styles.promiseNote}>
            <IconShieldSeal size={17} /> Tidak ada yang diteruskan sebelum kamu menyetujuinya.
          </p>
        </section>

        {recentCase && (
          <section className={styles.resumeCard} aria-label="Kasus tersimpan">
            <div className={styles.resumeCopy}>
              <span className={styles.sectionEyebrow}>KASUS TERSIMPAN</span>
              <h2>Lanjutkan dari perangkat ini.</h2>
            </div>
            <Link href={recentCase.url} className={styles.resumeButton}>
              Lanjutkan kasus <IconArrowRight size={16} />
            </Link>
          </section>
        )}

        <section id="simulasi-demo" className={styles.demoSection} aria-labelledby="demo-title">
          <div className={styles.demoHeading}>
            <div>
              <span className={styles.sectionEyebrow}>COBA TANPA RISIKO</span>
              <h2 id="demo-title" className={styles.sectionTitle}>
                Lihat contoh <span className={styles.serifAccent}>sebelum mulai.</span>
              </h2>
            </div>
            <p className={styles.sectionIntro}>
              Kasus latihan memakai data fiktif. Kamu tidak perlu mengunggah bukti pribadi.
            </p>
          </div>

          {demos.length > 0 && (
            <div className={styles.demoGrid}>
              {demos.map((demo, index) => {
                const isIllegal = demo.scenario_id === 'demo-illegal-satgas';
                const isLegalFlooding = demo.scenario_id === 'demo-legal-flooding';
                const scenarioName = isIllegal
                  ? 'Skenario A · Pinjol ilegal'
                  : isLegalFlooding
                    ? 'Skenario B · Pinjol legal OJK'
                    : demo.title;
                const scenarioDescription = isIllegal
                  ? 'Contoh ancaman dan penyebaran data pribadi.'
                  : isLegalFlooding
                    ? 'Contoh penagihan berulang (flooding) dalam satu hari.'
                    : demo.description;
                const isBusy = launchingDemoId === demo.scenario_id;
                return (
                  <button
                    key={demo.scenario_id}
                    type="button"
                    className={styles.demoCard}
                    disabled={launchingDemoId !== null}
                    onClick={() => handleLaunchDemo(demo.scenario_id)}
                  >
                    <span className={styles.demoCardTop}>
                      <span className={styles.demoNumber}>0{index + 1}</span>
                      <span className={`${styles.demoBadge} ${isIllegal || isLegalFlooding ? styles.demoBadgeWarn : styles.demoBadgeSafe}`}>
                        {isIllegal ? 'Ancaman & sebar data' : isLegalFlooding ? 'Flooding' : 'Contoh latihan'}
                      </span>
                    </span>
                    <strong className={styles.demoTitle}>{scenarioName}</strong>
                    <span className={styles.demoDescription}>{scenarioDescription}</span>
                    <span className={styles.demoAction}>
                      {isBusy ? 'Membuka contoh...' : 'Lihat contoh'} <IconArrowRight size={15} />
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        <section className={styles.proofStats} aria-labelledby="proof-stats-title">
          <div className={styles.proofStatsHeader}>
            <span className={styles.sectionEyebrow}>FAKTA &amp; EVALUASI</span>
            <h2 id="proof-stats-title" className={styles.sectionTitle}>Angka di balik layanan ini.</h2>
          </div>
          <div className={styles.proofStatGrid}>
            <article className={styles.proofStat}>
              <strong className={styles.statValue}>21.886</strong>
              <div className={styles.statCopy}>
                <span className={styles.statLabel}>pengaduan sektor fintech</span>
                <span className={styles.statHint}>38,7% dari 56.620 pengaduan konsumen</span>
              </div>
              <span className={styles.statSource}>OJK · 2025</span>
            </article>
            <article className={styles.proofStat}>
              <strong className={styles.statValue}>0,0%</strong>
              <div className={styles.statCopy}>
                <span className={styles.statLabel}>kebocoran data terukur</span>
                <span className={styles.statHint}>pada 40 kasus held-out pasca-sensor</span>
              </div>
              <span className={styles.statSource}>0 DARI 40</span>
            </article>
            <article className={styles.proofStat}>
              <strong className={styles.statValue}>97,22%</strong>
              <div className={styles.statCopy}>
                <span className={styles.statLabel}>akurasi klasifikasi</span>
                <span className={styles.statHint}>35/36 held-out · routing OJK 100%</span>
              </div>
              <span className={styles.statSource}>UJI HELD-OUT</span>
            </article>
          </div>
          <p className={styles.statsFootnote}>
            Data pengaduan OJK 2025 dan hasil uji held-out 40 kasus multimodal/sintetis (95% CI 85,8-99,5%); bukan jaminan hasil setiap kasus.
          </p>
        </section>

        <footer className={styles.footer}>
          <span><IconHitlGate size={14} /> Tanpa akun · Keputusan tetap milikmu</span>
          <span>Vaultmark bukan lembaga pemerintah atau penasihat hukum.</span>
        </footer>
      </div>

      <FirstVisitGuide open={guideOpen} onFinish={finishGuide} />
    </AppShell>
  );
}
