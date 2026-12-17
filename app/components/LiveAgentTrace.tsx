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
  onNextStep: () => void;
}

const TOOL_LABELS: Record<string, string> = {
  analyze_evidence_vision: 'Membaca teks & klasifikasi bukti',
  check_ojk_legality: 'Mengecek daftar pinjol legal OJK',
  correlate_case_timeline: 'Mengkorelasi linimasa & frekuensi',
  retrieve_regulations: 'Mencocokkan pasal pelanggaran',
  synthesize_case_guidance: 'Menyusun panduan mitigasi darurat',
  prepare_complaint_plan: 'Menyiapkan 3 draf pengaduan',
};

const CATEGORY_LABELS: Record<ViolationCategory, string> = {
  THREAT: 'Ancaman',
  DATA_EXPOSURE: 'Sebar Data',
  HARASSMENT: 'Teror / Desakan',
  SPAM: 'Spam (>3x/hari)',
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
      title: TOOL_LABELS[name] || name,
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
      title: TOOL_LABELS[runningTool.tool_name] || runningTool.tool_name,
      timeLabel: formatWibTime(runningTool.timestamp),
      durationLabel: 'Berjalan',
      status: 'Berjalan',
      progress: 75,
      summary: runningTool.detail,
    });
  }

  const branchLabel = legality
    ? legality.status === 'LEGAL_OJK'
      ? `Pinjaman legal OJK (${legality.matched_name || 'Terdaftar'}) → ${legality.recommended_channels.join(' / ')}`
      : `Pinjaman ilegal / tidak terdaftar → ${legality.recommended_channels.join(' / ')}`
    : loading
      ? 'Menentukan jalur pengaduan resmi...'
      : 'Menunggu hasil pengecekan legalitas OJK';

  return (
    <div className={styles.pageStack}>
      {/* Header matching docs/UI.pdf Page 3 & 5 */}
      <div className={styles.headerActionRow}>
        <div>
          <span
            className={`${styles.statusPill} ${loading ? styles.pillTeal : styles.pillSuccess}`}
            style={{ marginBottom: '8px' }}
          >
            {loading ? <IconSparkles size={14} /> : <IconCheck size={14} />}
            <span>{loading ? 'AI Bekerja' : 'Penyelidikan Selesai'}</span>
          </span>
          <h1 className={styles.pageTitle}>
            {loading ? 'AI sedang menyelidiki' : 'Hasil penyelidikan AI'}
          </h1>
          <p className={styles.pageSub}>Jalur ditetapkan: {branchLabel}</p>
        </div>

        {!loading && legality && (
          <button type="button" className={styles.primaryBtn} onClick={onNextStep}>
            <span>Lanjut periksa data</span>
            <IconArrowRight size={18} />
          </button>
        )}
      </div>

      {/* 2-Column Layout: Rencana Kerja (Left) + Log Aktivitas (Right) (docs/UI.pdf Page 5) */}
      <div className={styles.twoColGrid}>
        <section className={styles.card} aria-labelledby="rencana-kerja-title">
          <h2 id="rencana-kerja-title" className={styles.cardTitle}>
            <IconAgentTrace size={18} />
            <span>Rencana kerja</span>
          </h2>

          {planSteps.length === 0 ? (
            <p className={styles.mutedText}>Menyusun rencana sub-tugas investigasi...</p>
          ) : (
            <ol className={styles.planList}>
              {planSteps.map((stepText, idx) => {
                const isDone = !loading || idx < toolResults.length;
                const isRunning = loading && idx === toolResults.length;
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
                    <span>{stepText.replace(/^Sub-task \d+:\s*/i, '')}</span>
                  </li>
                );
              })}
            </ol>
          )}
        </section>

        <section className={styles.card} aria-labelledby="log-aktivitas-title">
          <h2 id="log-aktivitas-title" className={styles.cardTitle}>
            <IconSearch size={18} />
            <span>Log aktivitas</span>
          </h2>

          {activityItems.length === 0 ? (
            <p className={styles.mutedText}>Memulai pemanggilan tool otonom...</p>
          ) : (
            <div className={styles.activityList}>
              {activityItems.map((item, idx) => (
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
                      <div>
                        <div className={styles.activityTitle}>{item.title}</div>
                        <div className={styles.activityMeta}>
                          {item.timeLabel} · {item.durationLabel}
                        </div>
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
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Temuan Sementara (2-col grid matching docs/UI.pdf Page 5) */}
      {analyses.length > 0 && (
        <section className={styles.pageStack} style={{ gap: '12px' }} aria-labelledby="temuan-title">
          <h2 id="temuan-title" className={styles.cardTitle}>
            <span>Temuan sementara ({analyses.length} bukti)</span>
          </h2>
          <div className={styles.findingsGrid}>
            {analyses.map((item, idx) => {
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
                      <IconAlert size={13} />
                      <span>
                        {SEVERITY_LABELS[item.severity]} · {CATEGORY_LABELS[item.category]}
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

      {/* Legality & Guidance Summary */}
      {legality && guidance && (
        <section className={styles.card} aria-labelledby="guidance-title">
          <div className={styles.calloutTitleRow}>
            <h2 id="guidance-title" className={styles.cardTitle}>
              <IconShieldSeal size={18} />
              <span>Pahami situasi &amp; langkah darurat</span>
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

          <p className={styles.mutedText} style={{ color: 'var(--text-primary)' }}>
            {guidance.plain_summary}
          </p>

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

      {/* Grounded Regulations */}
      {legality && regulations.length > 0 && (
        <section className={styles.card} aria-labelledby="pasal-title">
          <h2 id="pasal-title" className={styles.cardTitle}>
            <IconLawBook size={18} />
            <span>Rujukan pasal hukum Hybrid RAG ({regulations.length} pasal)</span>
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
        <div className={styles.stepFooter}>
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
