'use client';

import { useState } from 'react';
import {
  IconAgentTrace,
  IconAlert,
  IconArrowRight,
  IconCheck,
  IconFileText,
  IconHitlGate,
  IconLawBook,
  IconRedact,
} from './BuktiIcons';
import styles from './ForensicHeroStage.module.css';

export interface ForensicHeroStageProps {
  onLaunchScenario: (scenarioId: string) => void;
  startingCase: boolean;
}

type ScenarioKey = 'demo_illegal_threat' | 'demo_legal_flooding';

interface TraceStepItem {
  id: string;
  toolName: string;
  timing: string;
  summary: string;
  detail: string;
  flagged?: boolean;
}

interface ScenarioPreviewData {
  key: ScenarioKey;
  tabLabel: string;
  routePath: string;
  channelShort: string;
  entityName: string;
  entityBadge: string;
  isIllegal: boolean;
  filePrimary: string;
  fileSha: string;
  ocrLabel: string;
  victimName: string;
  victimIdLabel: string;
  victimIdValue: string;
  collectorPhone: string;
  secondAttachment?: {
    fileName: string;
    confidenceLabel: string;
  };
  chatTimestamp?: string;
  chatTextBeforeFlag?: string;
  chatFlagPhrase?: string;
  chatTextAfterFlag?: string;
  callLogs?: Array<{ time: string; duration: string; note: string }>;
  traceSteps: TraceStepItem[];
  pdfDocTitle: string;
  pdfTargetChannel: string;
  pdfLawCitation: string;
  pdfViolationSummary: string;
}

const SCENARIOS: Record<ScenarioKey, ScenarioPreviewData> = {
  demo_illegal_threat: {
    key: 'demo_illegal_threat',
    tabLabel: 'Pinjol Ilegal · Satgas PASTI',
    routePath: 'buktitagih.ai/cases/demo-pinjamkilat',
    channelShort: 'Jalur Satgas PASTI',
    entityName: 'PinjamKilat Abadi',
    entityBadge: 'ILEGAL_TERIDENTIFIKASI',
    isIllegal: true,
    filePrimary: '01_chat_ancaman_sebar_ktp.png',
    fileSha: '9f86d081c4a2e8b0',
    ocrLabel: 'OCR 96% · THREAT (HIGH)',
    victimName: 'Budi Santoso',
    victimIdLabel: 'NIK Pelapor',
    victimIdValue: '3201051204940001',
    collectorPhone: '+62 812-8841-9910',
    secondAttachment: {
      fileName: '02_foto_kontak_buram.jpg',
      confidenceLabel: '45% · Wajib Cek Manusia',
    },
    chatTimestamp: '21:42 WIB',
    chatTextBeforeFlag: 'Jika tagihan tidak dilunasi malam ini pukul 22.00, tim kami akan ',
    chatFlagPhrase: 'SEBAR DATA KTP & KONTAK KELUARGA',
    chatTextAfterFlag: ' Anda ke seluruh grup kantor.',
    traceSteps: [
      {
        id: 'vision',
        toolName: 'vision_forensics_tool',
        timing: '184ms',
        summary: 'THREAT HIGH · 1 bukti buram (45%)',
        detail:
          'Mengekstrak teks ancaman sebar KTP (96% terbaca) dan menandai 02_foto_kontak_buram.jpg (45% < ambang 75%) untuk verifikasi manusia.',
        flagged: true,
      },
      {
        id: 'ojk',
        toolName: 'ojk_legality_tool',
        timing: '4ms',
        summary: 'PinjamKilat Abadi · ILEGAL',
        detail:
          'Pencocokan deterministik terhadap registri OJK menemukan entitas tidak berizin sehingga rute dialihkan ke Satgas PASTI & Patroli Siber.',
        flagged: true,
      },
      {
        id: 'timeline',
        toolName: 'timeline_aggregator',
        timing: '2ms',
        summary: '2 bukti urut kronologis',
        detail:
          'Menyatukan entitas nomor pelaku, organisasi, dan stempel waktu menjadi kronologi tunggal siap audit tanpa menimpa hash SHA-256 awal.',
      },
      {
        id: 'rag',
        toolName: 'regulation_rag_tool',
        timing: '7ms',
        summary: '4 pasal UU PDP & UU ITE',
        detail:
          'Hybrid TF-IDF + filter metadata mengembalikan UU ITE Pasal 29 & 27B (pengancaman) serta UU PDP Pasal 65(2) (penyalahgunaan data pribadi).',
      },
      {
        id: 'gate1',
        toolName: 'hitl_gate_1_verify',
        timing: 'Gate 1',
        summary: 'Tahan bukti <75% & sensor PII',
        detail:
          'Kasus otomatis berhenti di status AWAITING_VERIFICATION sampai Anda memverifikasi foto buram dan mengonfirmasi tag [DISENSOR].',
      },
      {
        id: 'draft',
        toolName: 'draft_package_tool',
        timing: 'HTTP 409',
        summary: 'Draf siap · Terkunci Gate 2',
        detail:
          'Menghasilkan pratinjau PDF, subjek email Satgas PASTI, dan draf balasan aman. Server memblokir eksekusi (HTTP 409) tanpa persetujuan final.',
      },
    ],
    pdfDocTitle: 'LAPORAN PENAGIHAN ILEGAL & PENGANCAMAN DATA',
    pdfTargetChannel: 'Satgas PASTI OJK & Patroli Siber Polri',
    pdfLawCitation: 'UU ITE Pasal 29 & 27B(2); UU PDP No. 27/2022 Pasal 65(2)',
    pdfViolationSummary:
      'Ancaman penyebaran foto KTP dan daftar kontak darurat oleh entitas tidak terdaftar OJK pada 21:42 WIB.',
  },
  demo_legal_flooding: {
    key: 'demo_legal_flooding',
    tabLabel: 'Fintech Legal >3x · APPK OJK',
    routePath: 'buktitagih.ai/cases/demo-pinjamaman',
    channelShort: 'Jalur APPK OJK 157',
    entityName: 'PinjamAman Resmi',
    entityBadge: 'LEGAL_OJK',
    isIllegal: false,
    filePrimary: 'log_panggilan_harian_4x.txt',
    fileSha: '3b91a702f811d409',
    ocrLabel: 'Log Terbaca 98% · HARASSMENT',
    victimName: 'Siti Rahmawati',
    victimIdLabel: 'No. Ponsel Pelapor',
    victimIdValue: '+62 813-4420-1188',
    collectorPhone: '+62 21-5099-3341',
    callLogs: [
      { time: '08:12 WIB', duration: '01m 40d', note: 'Panggilan ke-1 (Penagihan awal)' },
      { time: '10:45 WIB', duration: '02m 15d', note: 'Panggilan ke-2 (Nada mendesak)' },
      { time: '14:20 WIB', duration: '01m 52d', note: 'Panggilan ke-3 (Penagihan berulang)' },
      { time: '19:05 WIB', duration: '03m 04d', note: 'Melewati batas frekuensi & jam wajar' },
    ],
    traceSteps: [
      {
        id: 'vision',
        toolName: 'vision_forensics_tool',
        timing: '142ms',
        summary: '4 log dalam 1 hari kalender',
        detail:
          'Mengekstrak 4 stempel waktu panggilan terpisah pada hari yang sama beserta entitas perusahaan penagih dengan akurasi pembacaan 98%.',
      },
      {
        id: 'ojk',
        toolName: 'ojk_legality_tool',
        timing: '3ms',
        summary: 'PinjamAman Resmi · LEGAL_OJK',
        detail:
          'Entitas terkonfirmasi berizin OJK. Kasus otomatis diarahkan ke mekanisme sengketa konsumen resmi APPK OJK 157 (bukan Satgas PASTI).',
      },
      {
        id: 'timeline',
        toolName: 'timeline_aggregator',
        timing: '2ms',
        summary: 'Flooding terdeteksi: 4x/hari',
        detail:
          'Agregasi deterministik menghitung 4 kontak dalam satu tanggal kalender (melebihi aturan frekuensi wajar POJK 22/2023 & SEOJK 19/2023).',
        flagged: true,
      },
      {
        id: 'rag',
        toolName: 'regulation_rag_tool',
        timing: '6ms',
        summary: '3 pasal POJK 22/2023 & SEOJK 19',
        detail:
          'Menyertakan dasar hukum etika penagihan fintech berizin (larangan intimidasi dan pembatasan waktu/frekuensi penagihan konsumen).',
      },
      {
        id: 'gate1',
        toolName: 'hitl_gate_1_verify',
        timing: 'Gate 1',
        summary: 'Konfirmasi entitas & sensor PII',
        detail:
          'Seluruh bukti lolos ambang 75%, pengguna cukup meninjau sensor nomor telepon & identitas sebelum draf resmi dikunci.',
      },
      {
        id: 'draft',
        toolName: 'draft_package_tool',
        timing: 'HTTP 409',
        summary: 'Draf APPK OJK · Terkunci Gate 2',
        detail:
          'Menyusun ringkasan pelanggaran etik penyelenggara berizin siap tempel ke Portal APPK OJK 157, menunggu persetujuan final.',
      },
    ],
    pdfDocTitle: 'PENGADUAN PELANGGARAN ETIK PENAGIHAN FINTECH OJK',
    pdfTargetChannel: 'Portal APPK OJK 157 (Direktorat Perlindungan Konsumen)',
    pdfLawCitation: 'POJK No. 22 Tahun 2023 Pasal 62; SEOJK No. 19/SEOJK.06/2023',
    pdfViolationSummary:
      'Frekuensi penagihan mencapai 4 panggilan dalam satu hari oleh entitas berizin OJK disertai tekanan psikologis.',
  },
};

export function ForensicHeroStage({ onLaunchScenario, startingCase }: ForensicHeroStageProps) {
  const [activeKey, setActiveKey] = useState<ScenarioKey>('demo_illegal_threat');
  const [redactPii, setRedactPii] = useState(true);
  const [activeStepId, setActiveStepId] = useState<string>('rag');

  const scenario = SCENARIOS[activeKey];
  const activeStep =
    scenario.traceSteps.find((s) => s.id === activeStepId) ?? scenario.traceSteps[0];

  const maskedVictimName = redactPii ? '[DISENSOR]' : scenario.victimName;
  const maskedVictimId = redactPii ? '[DISENSOR]' : scenario.victimIdValue;
  const maskedCollector = redactPii ? '[NOMOR DISENSOR]' : scenario.collectorPhone;

  return (
    <section
      id="pratinjau-produk"
      className={styles.stageFrame}
      aria-label="Simulasi interaktif alur kerja forensik BuktiTagih AI"
    >
      {/* Window Chrome */}
      <div className={styles.chromeBar}>
        <div className={styles.chromeLeft}>
          <div className={styles.trafficDots} aria-hidden="true">
            <span className={styles.dot} />
            <span className={styles.dot} />
            <span className={styles.dot} />
          </div>
          <span className={styles.routeChip}>{scenario.routePath}</span>
        </div>

        <div className={styles.chromeControls}>
          <div className={styles.tabGroup} role="tablist" aria-label="Pilih skenario pratinjau">
            {(Object.keys(SCENARIOS) as ScenarioKey[]).map((key) => {
              const item = SCENARIOS[key];
              const selected = activeKey === key;
              return (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  className={`${styles.tabBtn} ${selected ? styles.tabBtnActive : ''}`}
                  onClick={() => {
                    setActiveKey(key);
                    setActiveStepId(key === 'demo_illegal_threat' ? 'rag' : 'timeline');
                  }}
                >
                  {item.tabLabel}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            aria-pressed={redactPii}
            className={`${styles.piiToggleBtn} ${redactPii ? styles.piiToggleActive : ''}`}
            onClick={() => setRedactPii((prev) => !prev)}
          >
            <IconRedact size={15} />
            <span>{redactPii ? 'Sensor PII: AKTIF' : 'Sensor PII: NONAKTIF'}</span>
          </button>
        </div>
      </div>

      {/* 3-Column Interactive Pipeline */}
      <div className={styles.pipelineGrid}>
        {/* Pane 1: Evidence Input */}
        <div className={styles.pane}>
          <div className={styles.paneHeader}>
            <span className={styles.paneTitle}>1. Bukti Masuk</span>
            <span className={styles.paneMetaMono}>{scenario.ocrLabel}</span>
          </div>

          <div className={styles.artifactCard}>
            <div className={styles.artifactTop}>
              <span className={styles.artifactFile}>{scenario.filePrimary}</span>
              <span
                className={`${styles.severityChip} ${
                  scenario.isIllegal ? styles.severityHigh : styles.severityWarn
                }`}
              >
                {scenario.isIllegal ? 'ANCAMAN' : 'FLOODING 4X'}
              </span>
            </div>

            {scenario.key === 'demo_illegal_threat' ? (
              <div className={styles.chatSim}>
                <div className={styles.chatHeaderRow}>
                  <span className={styles.chatSender}>
                    Pengirim:{' '}
                    <span className={`${styles.piiToken} ${redactPii ? styles.piiRedacted : ''}`}>
                      {maskedCollector}
                    </span>
                  </span>
                  <span className={styles.chatTime}>{scenario.chatTimestamp}</span>
                </div>
                <p className={styles.chatBubble}>
                  {scenario.chatTextBeforeFlag}
                  <mark className={styles.forensicMark}>{scenario.chatFlagPhrase}</mark>
                  {scenario.chatTextAfterFlag}
                </p>
                <div className={styles.extractedInlineGrid}>
                  <div className={styles.inlineDatum}>
                    <span className={styles.inlineKey}>Pelapor</span>
                    <span className={`${styles.piiToken} ${redactPii ? styles.piiRedacted : ''}`}>
                      {maskedVictimName}
                    </span>
                  </div>
                  <div className={styles.inlineDatum}>
                    <span className={styles.inlineKey}>{scenario.victimIdLabel}</span>
                    <span className={`${styles.piiToken} ${redactPii ? styles.piiRedacted : ''}`}>
                      {maskedVictimId}
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <div className={styles.callLogList}>
                <div className={styles.chatHeaderRow}>
                  <span className={styles.chatSender}>
                    Pemanggil:{' '}
                    <span className={`${styles.piiToken} ${redactPii ? styles.piiRedacted : ''}`}>
                      {maskedCollector}
                    </span>
                  </span>
                  <span className={styles.chatTime}>1 Hari Kalender</span>
                </div>
                {scenario.callLogs?.map((row) => (
                  <div key={row.time} className={styles.callRow}>
                    <span className={styles.callTime}>{row.time}</span>
                    <span className={styles.callNote}>{row.note}</span>
                    <span className={styles.callDur}>{row.duration}</span>
                  </div>
                ))}
              </div>
            )}

            {scenario.secondAttachment && (
              <div className={styles.secondFileNotice}>
                <IconAlert size={14} />
                <span className={styles.secondFileName}>{scenario.secondAttachment.fileName}</span>
                <span className={styles.blurGateTag}>{scenario.secondAttachment.confidenceLabel}</span>
              </div>
            )}
          </div>

          <div className={styles.paneFootMono}>
            <span>SHA-256: {scenario.fileSha}</span>
            <span>Hash Lokal · Browser</span>
          </div>
        </div>

        {/* Pane 2: 6-Tool Trace */}
        <div className={styles.pane}>
          <div className={styles.paneHeader}>
            <span className={styles.paneTitle}>
              <IconAgentTrace size={15} />
              <span>2. Jejak 6-Tool Agen</span>
            </span>
            <span className={styles.paneMetaMono}>Klik baris untuk detail</span>
          </div>

          <div className={styles.traceList} role="list" aria-label="Daftar eksekusi alat agen">
            {scenario.traceSteps.map((step) => {
              const isSelected = activeStep.id === step.id;
              return (
                <button
                  key={step.id}
                  type="button"
                  aria-pressed={isSelected}
                  className={`${styles.traceBtn} ${isSelected ? styles.traceBtnActive : ''}`}
                  onClick={() => setActiveStepId(step.id)}
                >
                  <div className={styles.traceBtnTop}>
                    <span className={styles.traceToolName}>{step.toolName}</span>
                    <span className={styles.traceTiming}>{step.timing}</span>
                  </div>
                  <div className={styles.traceSummaryRow}>
                    <span
                      className={`${styles.traceDot} ${
                        step.flagged ? styles.traceDotWarn : styles.traceDotOk
                      }`}
                      aria-hidden="true"
                    />
                    <span className={styles.traceSummary}>{step.summary}</span>
                  </div>
                </button>
              );
            })}
          </div>

          <div className={styles.traceInspector} role="status" aria-live="polite">
            <div className={styles.inspectorHead}>
              <IconLawBook size={14} />
              <span>{activeStep.toolName}</span>
            </div>
            <p className={styles.inspectorBody}>{activeStep.detail}</p>
          </div>
        </div>

        {/* Pane 3: High-Contrast Paper Dossier Preview */}
        <div className={styles.pane}>
          <div className={styles.paneHeader}>
            <span className={styles.paneTitle}>
              <IconFileText size={15} />
              <span>3. Pratinjau Berkas Resmi</span>
            </span>
            <span className={styles.paneMetaMono}>{scenario.channelShort}</span>
          </div>

          <div className={styles.paperDossier}>
            <div className={styles.paperTop}>
              <div>
                <div className={styles.paperKicker}>SURAT PENGADUAN KONSUMEN</div>
                <div className={styles.paperTitle}>{scenario.pdfDocTitle}</div>
              </div>
              <span className={styles.paperSeal}>
                <IconHitlGate size={13} />
                <span>GATE 2</span>
              </span>
            </div>

            <dl className={styles.paperMetaGrid}>
              <div className={styles.paperRow}>
                <dt>Tujuan Otoritas</dt>
                <dd>{scenario.pdfTargetChannel}</dd>
              </div>
              <div className={styles.paperRow}>
                <dt>Entitas Dilaporkan</dt>
                <dd>
                  <strong>{scenario.entityName}</strong>{' '}
                  <span className={styles.paperCode}>({scenario.entityBadge})</span>
                </dd>
              </div>
              <div className={styles.paperRow}>
                <dt>Identitas Pelapor</dt>
                <dd>
                  <span className={`${styles.paperPii} ${redactPii ? styles.paperPiiMasked : ''}`}>
                    {maskedVictimName}
                  </span>{' '}
                  |{' '}
                  <span className={`${styles.paperPii} ${redactPii ? styles.paperPiiMasked : ''}`}>
                    {maskedVictimId}
                  </span>
                </dd>
              </div>
              <div className={styles.paperRow}>
                <dt>Dasar Pasal</dt>
                <dd className={styles.paperLaw}>{scenario.pdfLawCitation}</dd>
              </div>
            </dl>

            <p className={styles.paperSummary}>{scenario.pdfViolationSummary}</p>

            <div className={styles.paperLockBar}>
              <IconCheck size={14} />
              <span>
                {redactPii
                  ? '0% kebocoran PII pada draf ini. Menunggu 3 centang persetujuan manusia.'
                  : 'Mode tanpa sensor aktif hanya untuk pratinjau. Wajib dikunci sebelum kirim.'}
              </span>
            </div>
          </div>

          <button
            type="button"
            className={styles.launchStageBtn}
            disabled={startingCase}
            onClick={() => onLaunchScenario(scenario.key)}
          >
            <span>
              {startingCase
                ? 'Membuka Ruang Investigasi...'
                : 'Buka Kasus Ini di Ruang Investigasi'}
            </span>
            <IconArrowRight size={16} />
          </button>
        </div>
      </div>
    </section>
  );
}
