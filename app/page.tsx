'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AppShell } from './components/AppShell';
import { IconAlert, IconArrowRight, IconHitlGate } from './components/BuktiIcons';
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
        setDemos(items);
        setDemosError('');
      })
      .catch((err) => {
        if (!active) return;
        setDemosError(
          err instanceof Error ? err.message : 'Layanan agen tidak merespons.',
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
        {/* Board C: Stepped Architectural Dark Hero */}
        <section className={styles.archHero} aria-labelledby="hero-display-title">
          <div className={styles.steppedColumns} aria-hidden="true">
            <span className={styles.col1} />
            <span className={styles.col2} />
            <span className={styles.col3} />
            <span className={styles.col4} />
            <span className={styles.col5} />
            <span className={styles.col6} />
            <span className={styles.col7} />
          </div>
          <div className={styles.jadeHalo} aria-hidden="true" />

          <div className={styles.heroInner}>
            <span className={styles.heroMeta}>TECH LEAGUE 2026 · ZERO-LOGIN PWA</span>

            <h1 id="hero-display-title" className={styles.heroWordmark}>
              BUKTITAGIH
            </h1>

            <p className={styles.heroSerifHook}>Bukti teror pinjol, tertata siap lapor.</p>

            <p className={styles.heroLead}>
              Unggah 3 sampai 10 bukti tanpa membuat akun. Enam tool AI memeriksa izin OJK,
              mencocokkan 16 pasal hukum RI, menyensor data pribadi menjadi{' '}
              <span className={styles.inlineRedaction}>[DISENSOR]</span>, dan mengunci seluruh
              keputusan di tangan Anda.
            </p>

            <div className={styles.heroCtaRow}>
              <Link href="/kasus/baru" className={styles.heroPrimaryBtn}>
                Mulai Kasus Anonim
              </Link>
              <a href="#simulasi-demo" className={styles.heroSecondaryBtn}>
                Coba Simulasi 1-Klik
              </a>
            </div>

            <button
              type="button"
              className={styles.heroGuideLink}
              onClick={() => setGuideOpen(true)}
            >
              Lihat panduan 4 slide
            </button>
          </div>

          <div className={styles.heroFootStrip}>
            <div className={styles.footCol}>
              <span className={styles.footKey}>01 / ZERO-LOGIN PWA</span>
              <span className={styles.footVal}>Langsung unggah 3 sampai 10 bukti tanpa akun</span>
            </div>
            <div className={styles.footCol}>
              <span className={styles.footKey}>02 / HYBRID RAG 16 PASAL</span>
              <span className={styles.footVal}>POJK 40/2024 · UU 1/2023 · UU PDP 27/2022</span>
            </div>
            <div className={styles.footCol}>
              <span className={styles.footKey}>03 / FAIL-CLOSED HITL</span>
              <span className={styles.footVal}>HTTP 409 · 0,0% bocor PII · 50/50 pytest lulus</span>
            </div>
          </div>
        </section>

        {/* Resume active session strip (only shown when a case exists) */}
        {recentCase && (
          <div className={styles.resumeStrip}>
            <div className={styles.resumeMeta}>
              <span className={styles.monoLabel}>KASUS AKTIF</span>
              <strong>Lanjutkan pemeriksaan kasus terakhir Anda di perangkat ini.</strong>
            </div>
            <Link href={recentCase.url} className={styles.resumeAction}>
              <span>Lanjutkan kasus</span>
              <IconArrowRight size={16} />
            </Link>
          </div>
        )}

        {/* 1-Click Synthetic Simulation Cases */}
        <section id="simulasi-demo" className={styles.simSection} aria-labelledby="demo-title">
          <div className={styles.sectionHead}>
            <div>
              <span className={styles.monoLabel}>SIMULASI 1-KLIK · DATA FIKTIF</span>
              <h2 id="demo-title" className={styles.sectionTitle}>
                Uji alur investigasi <span className={styles.serifAccent}>tanpa risiko.</span>
              </h2>
            </div>
            <p className={styles.sectionSub}>
              Coba skenario sintetis untuk melihat kerja enam tool AI, cek legalitas OJK, dan
              gerbang persetujuan manusia.
            </p>
          </div>

          {demosLoading && (
            <div className={styles.stateBox} role="status">
              Menyiapkan skenario simulasi...
            </div>
          )}

          {!demosLoading && demosError && (
            <div className={`${styles.stateBox} ${styles.stateError}`} role="alert">
              <IconAlert size={18} />
              <div>
                <strong>Simulasi belum tersedia.</strong> {demosError}
              </div>
            </div>
          )}

          {!demosLoading && !demosError && demos.length > 0 && (
            <div className={styles.simGrid}>
              {demos.map((demo, idx) => {
                const isIllegal = demo.scenario_id.includes('illegal');
                const isBusy = launchingDemoId === demo.scenario_id;
                return (
                  <button
                    key={demo.scenario_id}
                    type="button"
                    className={styles.simCard}
                    disabled={launchingDemoId !== null}
                    onClick={() => handleLaunchDemo(demo.scenario_id)}
                  >
                    <div className={styles.simCardTop}>
                      <span className={styles.simIndex}>0{idx + 1}</span>
                      <span
                        className={`${styles.simStatus} ${
                          isIllegal ? styles.simStatusWarn : styles.simStatusJade
                        }`}
                      >
                        {isIllegal ? 'Pinjol ilegal' : 'Berizin OJK · >3x/hari'}
                      </span>
                    </div>
                    <span className={styles.simTitle}>{demo.title}</span>
                    <span className={styles.simDesc}>{demo.description}</span>
                    <span className={styles.simAction}>
                      {isBusy ? 'Membuka simulasi...' : 'Jalankan simulasi'}
                      <IconArrowRight size={15} />
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Verified Evidence Ledger (Swiss Hairline, C-5 real data only) */}
        <section className={styles.evidenceLedger} aria-label="Bukti terverifikasi">
          <div className={styles.ledgerCol}>
            <span className={`${styles.ledgerNum} tabularNums`}>21.886</span>
            <span className={styles.ledgerDesc}>
              Pengaduan sektor fintech dari 56.620 pengaduan konsumen OJK sepanjang 2025.
            </span>
          </div>
          <div className={styles.ledgerCol}>
            <span className={`${styles.ledgerNum} tabularNums`}>0,0%</span>
            <span className={styles.ledgerDesc}>
              Kebocoran data pribadi pasca-sensor pada benchmark 24 kasus sintetis.
            </span>
          </div>
          <div className={styles.ledgerCol}>
            <span className={`${styles.ledgerNum} tabularNums`}>85,71%</span>
            <span className={styles.ledgerDesc}>
              Akurasi klasifikasi live Gemini 24 kasus dengan routing OJK 100% tepat.
            </span>
          </div>
        </section>

        <footer className={styles.footer}>
          <span className={styles.footerItem}>
            <IconHitlGate size={14} />
            Sesi anonim tanpa akun · Dokumentasi forensik, bukan nasihat hukum formal
          </span>
          <span className={styles.footerItem}>Keputusan akhir selalu milik Anda</span>
        </footer>
      </div>

      <FirstVisitGuide open={guideOpen} onFinish={finishGuide} />
    </AppShell>
  );
}
