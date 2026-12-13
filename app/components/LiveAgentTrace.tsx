'use client';

import {
  IconAgentTrace,
  IconAlert,
  IconArrowRight,
  IconCheck,
  IconChevronDown,
  IconLawBook,
  IconShieldSeal,
} from './BuktiIcons';
import {
  CaseGuidance,
  LegalityResult,
  RegulationChunk,
  TraceEvent,
} from '../services/agentApi';
import styles from '../cases/[caseId]/workspace.module.css';

interface LiveAgentTraceProps {
  loading: boolean;
  planSteps: string[];
  traceEvents: TraceEvent[];
  legality: LegalityResult | null;
  regulations: RegulationChunk[];
  guidance: CaseGuidance | null;
  onNextStep: () => void;
}

export function LiveAgentTrace({
  loading,
  planSteps,
  traceEvents,
  legality,
  regulations,
  guidance,
  onNextStep,
}: LiveAgentTraceProps) {
  const toolResults = traceEvents.filter((ev) => ev.event === 'tool_result');
  const activeStart = [...traceEvents].reverse().find((ev) => ev.event === 'tool_start');

  const riskBadgeClass =
    guidance?.risk_level === 'KRITIS' || guidance?.risk_level === 'TINGGI'
      ? styles.statusDanger
      : guidance?.risk_level === 'SEDANG'
        ? styles.statusCopper
        : styles.statusSuccess;

  return (
    <section className={styles.sheet} aria-labelledby="step1-heading">
      <header className={styles.sheetHeader}>
        <h2 id="step1-heading" className={styles.sheetTitle}>
          <IconLawBook size={22} />
          <span>Langkah 1: Hasil Analisis, Mitigasi &amp; Rencana Tindak Lanjut</span>
        </h2>
        <p className={styles.sheetLead}>
          Ringkasan berikut menjelaskan arti temuan kasus Anda dalam bahasa yang mudah dipahami,
          langkah perlindungan diri segera, serta jalur pelaporan resmi yang disarankan.
        </p>
      </header>

      {loading && (
        <div className={`${styles.callout} ${styles.statusCopper}`} role="status">
          <div className={styles.calloutRow}>
            <IconAgentTrace size={18} />
            <span>Agen sedang menginvestigasi kasus Anda...</span>
          </div>
          <span className={styles.mutedText}>
            {activeStart?.tool_name
              ? `Menjalankan ${activeStart.tool_name}: ${activeStart.detail || ''}`
              : 'Menyusun rencana investigasi, memeriksa OJK, dan mengambil pasal Hybrid RAG...'}
          </span>
        </div>
      )}

      {legality && (
        <div
          className={`${styles.callout} ${
            legality.status === 'LEGAL_OJK' ? styles.statusSuccess : styles.statusDanger
          }`}
        >
          <div className={styles.itemTopRow}>
            <div className={styles.calloutRow}>
              {legality.status === 'LEGAL_OJK' ? <IconCheck size={18} /> : <IconAlert size={18} />}
              <span>
                Status: {legality.status}
                {legality.matched_name ? ` (${legality.matched_name})` : ''}
              </span>
            </div>
            {guidance && (
              <span className={`${styles.badgeChip} ${riskBadgeClass}`}>
                Risiko Kasus: {guidance.risk_level}
              </span>
            )}
          </div>
          <p className={styles.mutedText} style={{ color: 'inherit' }}>
            {legality.rationale}
          </p>
          <div className={styles.channelChipList} aria-label="Kanal pelaporan rekomendasi">
            {legality.recommended_channels.map((ch) => (
              <span key={ch} className={styles.channelChip}>
                {ch}
              </span>
            ))}
          </div>
        </div>
      )}

      {(guidance || legality) && (
        <div className={styles.step1Grid}>
          <div className={styles.step1Col}>
            {guidance && (
              <div className={styles.subSection}>
                <h3 className={styles.subTitle}>
                  <IconShieldSeal size={18} />
                  <span>Pahami Situasi Anda Sekarang</span>
                </h3>
                <p className={styles.plainSummary}>{guidance.plain_summary}</p>
                {guidance.key_violations_explained.length > 0 && (
                  <ul className={styles.hairlineList}>
                    {guidance.key_violations_explained.map((item, idx) => (
                      <li key={idx} className={styles.hairlineItem}>
                        <p className={styles.mutedText} style={{ color: 'var(--text-primary)' }}>
                          {item}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {guidance && guidance.immediate_mitigation.length > 0 && (
              <div className={styles.subSection}>
                <h3 className={styles.subTitle}>
                  <IconAlert size={18} />
                  <span>Langkah Mitigasi Darurat Sekarang</span>
                </h3>
                <ul className={styles.hairlineList}>
                  {guidance.immediate_mitigation.map((step, idx) => (
                    <li key={idx} className={styles.hairlineItem}>
                      <div className={styles.itemTopRow}>
                        <strong style={{ fontSize: '0.94rem' }}>{step.title}</strong>
                        <span
                          className={`${styles.badgeChip} ${
                            step.priority === 'SEGERA' ? styles.statusDanger : styles.statusCopper
                          }`}
                        >
                          {step.priority}
                        </span>
                      </div>
                      <p className={styles.mutedText}>{step.action_detail}</p>
                    </li>
                  ))}
                </ul>

                {guidance.safety_boundaries.length > 0 && (
                  <div className={`${styles.callout} ${styles.statusCopper}`}>
                    <strong style={{ fontSize: '0.9rem' }}>
                      Yang Sebaiknya Dihindari (Jangan Lakukan)
                    </strong>
                    <ul className={styles.bulletCompactList}>
                      {guidance.safety_boundaries.map((warn, idx) => (
                        <li key={idx}>{warn}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className={styles.step1Col}>
            {guidance && guidance.next_steps.length > 0 && (
              <div className={styles.subSection}>
                <h3 className={styles.subTitle}>
                  <IconArrowRight size={18} />
                  <span>Langkah Selanjutnya &amp; Kanal Pelaporan Resmi</span>
                </h3>
                <ol className={styles.nextStepList}>
                  {guidance.next_steps.map((act) => (
                    <li key={act.step_order} className={styles.nextStepRow}>
                      <span className={styles.nextStepNum}>{act.step_order}</span>
                      <div className={styles.nextStepContent}>
                        <div className={styles.itemTopRow}>
                          <strong style={{ fontSize: '0.95rem' }}>{act.channel_name}</strong>
                          <span className="monoCode">{act.contact_or_portal}</span>
                        </div>
                        <p className={styles.mutedText}>
                          <strong>Lampiran:</strong> {act.what_to_send}
                        </p>
                        <p className={styles.mutedText}>{act.why_this_channel}</p>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
            )}

            {legality && (
              <div className={styles.subSection}>
                <h3 className={styles.subTitle}>
                  <IconLawBook size={18} />
                  <span>Rujukan Pasal Hukum Hybrid RAG ({regulations.length} pasal terverifikasi)</span>
                </h3>
                {regulations.length === 0 ? (
                  <p className={styles.mutedText}>
                    Tidak ditemukan pelanggaran pasal regulasi pada bukti yang diunggah.
                  </p>
                ) : (
                  <ul className={styles.hairlineList}>
                    {regulations.map((reg) => {
                      const scorePct = Math.round((reg.relevance_score ?? 0) * 100);
                      return (
                        <li key={reg.chunk_id} className={styles.hairlineItem}>
                          <div className={styles.itemTopRow}>
                            <strong style={{ fontSize: '0.94rem' }}>
                              {reg.law} ({reg.article})
                            </strong>
                            {scorePct > 0 && (
                              <span className={`${styles.badgeChip} tabularNums`}>
                                Relevansi RAG: {scorePct}%
                              </span>
                            )}
                          </div>
                          <p className={styles.mutedText}>{reg.note}</p>
                          {reg.sanction_or_remedy && (
                            <p className={styles.mutedText}>
                              <strong>Tindak Lanjut:</strong> {reg.sanction_or_remedy}
                            </p>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      <details className={styles.traceDetails} open={loading}>
        <summary className={styles.traceSummary}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
            <IconAgentTrace size={18} />
            <span>
              Rincian Jejak Kerja Agen AI ({toolResults.length} / 6 tahapan tool selesai)
            </span>
          </span>
          <IconChevronDown size={18} />
        </summary>

        <div className={styles.traceGrid}>
          <div>
            <h4 className={styles.subTitle} style={{ marginBottom: '8px' }}>
              Rencana Sub-Tugas Agen
            </h4>
            {planSteps.length === 0 ? (
              <p className={styles.mutedText}>Menunggu rencana investigasi...</p>
            ) : (
              <ol className={styles.planList}>
                {planSteps.map((step, i) => (
                  <li key={i}>{step}</li>
                ))}
              </ol>
            )}
          </div>

          <div>
            <h4 className={styles.subTitle} style={{ marginBottom: '8px' }}>
              Log Pemanggilan Tool
            </h4>
            {toolResults.length === 0 ? (
              <p className={styles.mutedText}>Belum ada pemanggilan tool yang selesai.</p>
            ) : (
              <ul className={styles.traceLogList}>
                {toolResults.map((ev, idx) => {
                  const hasAlert =
                    ev.tool_name === 'ojk_legality_tool' ||
                    (ev.summary?.toLowerCase().includes('buram') ?? false) ||
                    (ev.summary?.toLowerCase().includes('ilegal') ?? false);
                  return (
                    <li key={`${ev.tool_name}-${idx}`} className={styles.traceLogCard}>
                      <div className={styles.traceLogTop}>
                        <span className={styles.traceDotWrap}>
                          <span
                            className={`${styles.traceDot} ${
                              hasAlert ? styles.traceDotWarn : styles.traceDotOk
                            }`}
                            aria-hidden="true"
                          />
                          <span className={styles.toolName}>{ev.tool_name}</span>
                        </span>
                        <span className={styles.durationTag}>{ev.duration_ms ?? 0} ms</span>
                      </div>
                      <p className={styles.mutedText}>{ev.summary}</p>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </details>

      {!loading && legality && (
        <footer className={styles.stepFooter}>
          <span className={styles.mutedText}>
            Berikutnya: periksa temuan per bukti dan atur sensor data sensitif (KTP, nomor HP).
          </span>
          <button type="button" className={styles.btnPrimary} onClick={onNextStep}>
            <span>Lanjut: Periksa Fakta &amp; Privasi</span>
            <IconArrowRight size={18} />
          </button>
        </footer>
      )}
    </section>
  );
}
