'use client';

import {
  IconAgentTrace,
  IconAlert,
  IconArrowRight,
  IconCheck,
  IconHitlGate,
  IconLawBook,
  IconLoader,
  IconSearch,
  IconShieldSeal,
  IconSparkles,
} from './BuktiIcons';
import { InvestigationPipelineGraph } from './InvestigationPipelineGraph';
import {
  CaseGuidance,
  EvidenceAnalysis,
  LegalityResult,
  RegulationChunk,
  SeverityLevel,
  TraceEvent,
  ViolationCategory,
} from '../services/agentApi';
import styles from '../cases/[caseId]/workspace.module.css';

interface LiveAgentTraceProps {
  loading: boolean;
  planSteps: string[];
  traceEvents: TraceEvent[];
  analyses: EvidenceAnalysis[];
  legality: LegalityResult | null;
  regulations: RegulationChunk[];
  guidance: CaseGuidance | null;
  evidenceCount?: number;
  onNextStep: () => void;
}

const TOOL_LABELS: Record<string, string> = {
  analyze_evidence_vision: 'Membaca teks & gambar bukti',
  check_ojk_legality: 'Mengecek izin resmi OJK',
  correlate_case_timeline: 'Menyusun urutan & frekuensi',
  retrieve_regulations: 'Mencocokkan pasal hukum RI',
  synthesize_case_guidance: 'Menyusun panduan langkah cepat',
  prepare_complaint_plan: 'Menyiapkan 3 draf laporan',
};

const TOOL_TECH_TAGS: Record<string, string> = {
  analyze_evidence_vision: 'Bukti & lampiran',
  check_ojk_legality: 'Status izin',
  correlate_case_timeline: 'Urutan kejadian',
  retrieve_regulations: 'Aturan terkait',
  synthesize_case_guidance: 'Langkah aman',
  prepare_complaint_plan: 'Perlu persetujuan',
};

const PLAN_TECH_TAGS = [
  'Bukti & lampiran',
  'Status izin',
  'Urutan kejadian',
  'Aturan terkait',
  'Langkah aman',
  'Persetujuan Anda',
];

const CATEGORY_LABELS: Record<ViolationCategory, string> = {
  THREAT: 'Ancaman',
  DATA_EXPOSURE: 'Penyebaran data',
  HARASSMENT: 'Desakan berulang',
  SPAM: 'Sering menghubungi',
  NORMAL: 'Normal',
};

const SEVERITY_LABELS: Record<SeverityLevel, string> = {
  HIGH: 'Tinggi',
  MEDIUM: 'Sedang',
  LOW: 'Rendah',
};

function formatWibTime(iso?: string): string {
  if (!iso) return 'Baru saja';
  try {
    const d = new Date(iso);
    return `${d.toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    })} WIB`;
  } catch {
    return 'Baru saja';
  }
}

export function LiveAgentTrace({
  loading,
  planSteps,
  traceEvents,
  analyses,
  legality,
  regulations,
  guidance,
  evidenceCount = 0,
  onNextStep,
}: LiveAgentTraceProps) {
  const toolStarts = traceEvents.filter((ev) => ev.event === 'tool_start');
  const toolResults = traceEvents.filter((ev) => ev.event === 'tool_result');
  const completedTools = new Set(toolResults.map((ev) => ev.tool_name).filter(Boolean));
  const runningTool = [...toolStarts]
    .reverse()
    .find((ev) => ev.tool_name && !completedTools.has(ev.tool_name));

  // Build unified activity cards combining completed and running tools
  const activityItems: Array<{
    toolName: string;
    title: string;
    timeLabel: string;
    durationLabel: string;
    status: 'Selesai' | 'Berjalan';
    progress: number;
    summary?: string;
  }> = [];

  for (const res of toolResults) {
    const name = res.tool_name || 'tool';
    const ms = res.duration_ms ?? 0;
    const durStr = ms >= 1000 ? `${(ms / 1000).toFixed(1)} dtk` : `${ms} ms`;
    activityItems.push({
      toolName: name,
      title: TOOL_LABELS[name] || 'Pemeriksaan tambahan',
      timeLabel: formatWibTime(res.timestamp),
      durationLabel: durStr,
      status: 'Selesai',
      progress: 100,
      summary: res.summary,
    });
  }

  if (loading && runningTool?.tool_name) {
    activityItems.push({
      toolName: runningTool.tool_name,
      title: TOOL_LABELS[runningTool.tool_name] || 'Pemeriksaan tambahan',
      timeLabel: formatWibTime(runningTool.timestamp),
      durationLabel: 'Berjalan',
      status: 'Berjalan',
      progress: 75,
      summary: runningTool.detail,
    });
  }

  const branchLabel = legality
    ? legality.status === 'LEGAL_OJK'
      ? `Jalur pengaduan: Pinjaman berizin OJK (${legality.matched_name || 'Terdaftar'}), kanal ${legality.recommended_channels.join(', ')}`
      : legality.status === 'ILEGAL_TERIDENTIFIKASI'
        ? `Jalur pengaduan: Terindikasi pinjol ilegal, kanal ${legality.recommended_channels.join(', ')}`
        : `Jalur pengaduan: Tidak terdaftar di OJK, kanal ${legality.recommended_channels.join(', ')}`
    : loading
      ? 'Menentukan jalur pengaduan resmi...'
      : 'Menunggu hasil pengecekan izin OJK';

  return (
    <div className={styles.pageStack}>
      <div className={styles.headerActionRow}>
        <div>
          <span
            className={`${styles.statusPill} ${loading ? styles.pillTeal : styles.pillSuccess}`}
            style={{ marginBottom: '8px' }}
          >
            {loading ? <IconSparkles size={14} /> : <IconCheck size={14} />}
            <span>{loading ? 'Menyiapkan rangkuman' : 'Pemeriksaan selesai'}</span>
          </span>
          <h1 className={styles.pageTitle}>
            {loading ? 'Sedang memeriksa bukti' : 'Rangkuman pemeriksaan'}
          </h1>
          <p className={styles.pageSub}>{branchLabel}</p>
        </div>

        {!loading && legality && (
          <button type="button" className={styles.primaryBtn} onClick={onNextStep}>
            <span>Lanjut periksa data</span>
            <IconArrowRight size={18} />
          </button>
        )}
      </div>

      <InvestigationPipelineGraph
        loading={loading}
        traceEvents={traceEvents}
        evidenceCount={evidenceCount}
        legalityLabel={branchLabel}
      />

      <div className={styles.twoColGrid}>
        <section className={styles.card} aria-labelledby="rencana-kerja-title">
          <h2 id="rencana-kerja-title" className={styles.cardTitle}>
            <IconAgentTrace size={18} />
            <span>Rencana pemeriksaan</span>
          </h2>

          {planSteps.length === 0 ? (
            <p className={styles.mutedText}>Menyusun rencana pemeriksaan bukti...</p>
          ) : (
            <ol className={styles.planList}>
              {planSteps.map((stepText, idx) => {
                const isDone = !loading || idx < toolResults.length;
                const isRunning = loading && idx === toolResults.length;
                const techTag = PLAN_TECH_TAGS[idx];
                return (
                  <li
                    key={idx}
                    className={`${styles.planItem} ${isRunning ? styles.planItemActive : ''}`}
                  >
                    {isDone ? (
                      <span className={styles.planIconDone} aria-hidden="true">
                        <IconCheck size={13} />
                      </span>
                    ) : isRunning ? (
                      <span className={styles.planIconRunning} aria-hidden="true">
                        <IconLoader size={13} className="spinIcon" />
                      </span>
                    ) : (
                      <span className={styles.planIconPending} aria-hidden="true" />
                    )}
                    <div className={styles.planStepBody}>
                      <span>{stepText.replace(/^Sub-task \d+:\s*/i, '')}</span>
                      {techTag && <span className={styles.techTag}>{techTag}</span>}
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </section>

        <section className={styles.card} aria-labelledby="log-aktivitas-title">
          <h2 id="log-aktivitas-title" className={styles.cardTitle}>
            <IconSearch size={18} />
            <span>Ringkasan proses</span>
          </h2>

          {activityItems.length === 0 ? (
            <p className={styles.mutedText}>Menyiapkan pemeriksaan bukti...</p>
          ) : (
            <div className={styles.activityList}>
              {activityItems.map((item, idx) => {
                const techTag = TOOL_TECH_TAGS[item.toolName];
                return (
                  <div key={`${item.toolName}-${idx}`} className={styles.activityCard}>
                    <div className={styles.activityTop}>
                      <div className={styles.activityLeft}>
                        <span
                          className={`${styles.activityIconBox} ${
                            item.status === 'Selesai'
                              ? styles.activityIconMint
                              : styles.activityIconAmber
                          }`}
                        >
                          {item.status === 'Selesai' ? (
                            <IconCheck size={16} />
                          ) : (
                            <IconLoader size={16} className="spinIcon" />
                          )}
                        </span>
                        <div className={styles.planStepBody}>
                          <div className={styles.activityTitle}>{item.title}</div>
                          <div className={styles.activityMeta}>
                            {item.timeLabel} · {item.durationLabel}
                          </div>
                          {techTag && <span className={styles.techTag}>{techTag}</span>}
                        </div>
                      </div>
                      <span
                        className={`${styles.statusPill} ${
                          item.status === 'Selesai' ? styles.pillSuccess : styles.pillTeal
                        }`}
                      >
                        {item.status === 'Selesai' ? 'Selesai' : `${item.progress}%`}
                      </span>
                    </div>

                    {item.summary && <p className={styles.mutedText}>{item.summary}</p>}

                    <div className={styles.progressTrack} aria-hidden="true">
                      <div
                        className={styles.progressFill}
                        style={{ width: `${item.progress}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {analyses.length > 0 && (
        <section className={styles.pageStack} style={{ gap: '12px' }} aria-labelledby="temuan-title">
          <h2 id="temuan-title" className={styles.cardTitle}>
            <span>Temuan per bukti ({analyses.length} bukti)</span>
          </h2>
          <div className={styles.findingsGrid}>
            {analyses.map((item, idx) => {
              const isCleanNormal = item.category === 'NORMAL' && item.severity === 'LOW';
              const badgeStyle =
                item.severity === 'HIGH'
                  ? styles.pillDanger
                  : item.severity === 'MEDIUM'
                    ? styles.pillAmber
                    : styles.pillSuccess;
              return (
                <article key={item.evidence_id} className={styles.findingCard}>
                  <div className={styles.findingTop}>
                    <span className={`${styles.statusPill} ${badgeStyle}`}>
                      {isCleanNormal ? <IconCheck size={13} /> : <IconAlert size={13} />}
                      <span>
                        {isCleanNormal
                          ? 'Tidak ada pelanggaran'
                          : `${SEVERITY_LABELS[item.severity]} · ${CATEGORY_LABELS[item.category]}`}
                      </span>
                    </span>
                    <span className={styles.evidenceTag}>Bukti #{idx + 1}</span>
                  </div>
                  <p className={styles.mutedText} style={{ color: 'var(--text-primary)' }}>
                    {item.reason}
                  </p>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {legality && guidance && (
        <section className={styles.card} aria-labelledby="guidance-title">
          <div className={styles.calloutTitleRow}>
            <h2 id="guidance-title" className={styles.cardTitle}>
              <IconShieldSeal size={18} />
              <span>Ringkasan situasi &amp; langkah cepat</span>
            </h2>
            <span
              className={`${styles.statusPill} ${
                guidance.risk_level === 'KRITIS' || guidance.risk_level === 'TINGGI'
                  ? styles.pillDanger
                  : guidance.risk_level === 'SEDANG'
                    ? styles.pillAmber
                    : styles.pillSuccess
              }`}
            >
              Risiko: {guidance.risk_level}
            </span>
          </div>

          <p className={styles.guidanceLead}>{guidance.plain_summary}</p>

          {guidance.key_violations_explained.length > 0 && (
            <ul className={styles.hairlineList} aria-label="Poin temuan utama">
              {guidance.key_violations_explained.map((point, i) => (
                <li key={i} className={styles.hairlineItem}>
                  <p className={styles.mutedText} style={{ color: 'var(--text-primary)' }}>
                    {point}
                  </p>
                </li>
              ))}
            </ul>
          )}

          {guidance.immediate_mitigation.length > 0 && (
            <ul className={styles.hairlineList}>
              {guidance.immediate_mitigation.map((step, i) => (
                <li key={i} className={styles.hairlineItem}>
                  <div className={styles.calloutTitleRow}>
                    <strong style={{ fontSize: '0.92rem' }}>{step.title}</strong>
                    <span
                      className={`${styles.statusPill} ${
                        step.priority === 'SEGERA' ? styles.pillDanger : styles.pillAmber
                      }`}
                    >
                      {step.priority}
                    </span>
                  </div>
                  <p className={styles.mutedText}>{step.action_detail}</p>
                </li>
              ))}
            </ul>
          )}

          {guidance.next_steps.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <h3 className={styles.cardTitle} style={{ fontSize: '0.95rem' }}>
                Kanal pengaduan resmi yang disarankan
              </h3>
              <ol className={styles.nextStepList}>
                {guidance.next_steps.map((step) => (
                  <li key={step.step_order} className={styles.nextStepRow}>
                    <span className={styles.nextStepNum} aria-hidden="true">
                      {step.step_order}
                    </span>
                    <div className={styles.planStepBody}>
                      <strong style={{ fontSize: '0.92rem', color: 'var(--text-primary)' }}>
                        {step.channel_name}
                      </strong>
                      <span className={styles.mutedText} style={{ color: 'var(--text-primary)' }}>
                        {step.contact_or_portal}
                      </span>
                      <span className={styles.mutedText}>{step.what_to_send}</span>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          )}

          {guidance.safety_boundaries.length > 0 && (
            <div className={`${styles.callout} ${styles.calloutAmber}`}>
              <div className={styles.calloutTitleRow}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <IconHitlGate size={16} />
                  <span>Yang sebaiknya dihindari</span>
                </span>
              </div>
              <ul style={{ paddingLeft: '18px' }}>
                {guidance.safety_boundaries.map((warn, i) => (
                  <li key={i}>{warn}</li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      {legality && regulations.length > 0 && (
        <section className={styles.card} aria-labelledby="pasal-title">
          <h2 id="pasal-title" className={styles.cardTitle}>
            <IconLawBook size={18} />
            <span>Dasar hukum terkait ({regulations.length} pasal)</span>
          </h2>
          <ul className={styles.hairlineList}>
            {regulations.map((reg) => {
              const scorePct = Math.round((reg.relevance_score ?? 0) * 100);
              return (
                <li key={reg.chunk_id} className={styles.hairlineItem}>
                  <div className={styles.calloutTitleRow}>
                    <strong style={{ fontSize: '0.92rem' }}>
                      {reg.law} ({reg.article})
                    </strong>
                    {scorePct > 0 && (
                      <span className={`${styles.statusPill} ${styles.pillIndigo} tabularNums`}>
                        Relevansi {scorePct}%
                      </span>
                    )}
                  </div>
                  <p className={styles.mutedText}>{reg.note}</p>
                  {reg.sanction_or_remedy && (
                    <p className={styles.mutedText}>
                      <strong>Tindak lanjut:</strong> {reg.sanction_or_remedy}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {!loading && legality && (
        <div id="workspace-step-bottom" className={styles.stepFooter}>
          <span className={styles.mutedText}>
            Langkah berikutnya: periksa fakta, sensor data pribadi, dan tinjau 3 draf laporan.
          </span>
          <button type="button" className={styles.primaryBtn} onClick={onNextStep}>
            <span>Lanjut periksa data</span>
            <IconArrowRight size={18} />
          </button>
        </div>
      )}
    </div>
  );
}
