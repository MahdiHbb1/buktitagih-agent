'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { IconCheck, IconLoader } from './BuktiIcons';
import type { TraceEvent } from '../services/agentApi';
import styles from './InvestigationPipelineGraph.module.css';

interface InvestigationPipelineGraphProps {
  loading: boolean;
  traceEvents: TraceEvent[];
  evidenceCount: number;
  legalityLabel?: string;
}

const PIPELINE_NODES = [
  {
    toolName: 'analyze_evidence_vision',
    index: '01',
    label: 'Baca Bukti',
    meta: 'Vision & SHA-256',
  },
  {
    toolName: 'check_ojk_legality',
    index: '02',
    label: 'Cek OJK',
    meta: 'Izin & Kanal',
  },
  {
    toolName: 'correlate_case_timeline',
    index: '03',
    label: 'Linimasa',
    meta: 'Urutan & >3x/hr',
  },
  {
    toolName: 'retrieve_regulations',
    index: '04',
    label: '16 Pasal RI',
    meta: 'Hybrid RAG',
  },
  {
    toolName: 'synthesize_case_guidance',
    index: '05',
    label: 'Mitigasi',
    meta: 'Langkah Cepat',
  },
  {
    toolName: 'prepare_complaint_plan',
    index: '06',
    label: '3 Draf & HITL',
    meta: 'Kunci 409',
  },
] as const;

function formatDuration(ms: number): string {
  if (ms >= 1000) return `${(ms / 1000).toFixed(1)} dtk`;
  return `${Math.max(0, Math.round(ms))} ms`;
}

function formatTimer(ms: number): string {
  const totalSec = Math.max(0, ms) / 1000;
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${secs.toFixed(1).padStart(4, '0')}`;
}

export function InvestigationPipelineGraph({
  loading,
  traceEvents,
  evidenceCount,
  legalityLabel,
}: InvestigationPipelineGraphProps) {
  const startTimeRef = useRef<number | null>(null);
  const [elapsedMs, setElapsedMs] = useState(0);

  useEffect(() => {
    if (!loading) return;
    if (startTimeRef.current === null) {
      startTimeRef.current = Date.now();
    }
    const tick = () => {
      if (startTimeRef.current !== null) {
        setElapsedMs(Date.now() - startTimeRef.current);
      }
    };
    tick();
    const timer = window.setInterval(tick, 100);
    return () => window.clearInterval(timer);
  }, [loading]);

  const { nodes, completedCount, totalMeasuredMs, maxDurationMs, activeNode } = useMemo(() => {
    const startSet = new Set<string>();
    const resultMap = new Map<string, number>();

    for (const ev of traceEvents) {
      if (ev.event === 'tool_start' && ev.tool_name) {
        startSet.add(ev.tool_name);
      } else if (ev.event === 'tool_result' && ev.tool_name) {
        resultMap.set(ev.tool_name, Math.max(0, ev.duration_ms ?? 0));
      }
    }

    const mapped = PIPELINE_NODES.map((node) => {
      const hasResult = resultMap.has(node.toolName);
      const isStarted = startSet.has(node.toolName);
      let status: 'done' | 'active' | 'pending' = 'pending';
      if (hasResult) {
        status = 'done';
      } else if (loading && isStarted) {
        status = 'active';
      } else if (!loading && resultMap.size === 0) {
        status = 'pending';
      }
      return {
        ...node,
        status,
        durationMs: hasResult ? resultMap.get(node.toolName) ?? 0 : null,
      };
    });

    // Keep Node 01 visibly alive from millisecond 0 while waiting for the first SSE event.
    if (loading && !mapped.some((n) => n.status === 'active') && resultMap.size === 0) {
      mapped[0].status = 'active';
    } else if (
      loading &&
      !mapped.some((n) => n.status === 'active') &&
      resultMap.size < PIPELINE_NODES.length
    ) {
      const nextPending = mapped.find((n) => n.status === 'pending');
      if (nextPending) nextPending.status = 'active';
    }

    const doneCount = mapped.filter((n) => n.status === 'done').length;
    const measuredSum = Array.from(resultMap.values()).reduce((sum, v) => sum + v, 0);
    const maxMs = Math.max(1, ...Array.from(resultMap.values()));
    const current = mapped.find((n) => n.status === 'active') ?? null;

    return {
      nodes: mapped,
      completedCount: doneCount,
      totalMeasuredMs: measuredSum,
      maxDurationMs: maxMs,
      activeNode: current,
    };
  }, [loading, traceEvents]);

  const progressPct =
    !loading && completedCount > 0
      ? Math.round((completedCount / PIPELINE_NODES.length) * 100)
      : Math.min(
          94,
          Math.max(
            8,
            Math.round(((completedCount + (loading ? 0.45 : 0)) / PIPELINE_NODES.length) * 100),
          ),
        );

  const displayTime = loading
    ? formatTimer(elapsedMs)
    : totalMeasuredMs > 0
      ? formatDuration(totalMeasuredMs)
      : formatTimer(elapsedMs);

  const headline = loading
    ? completedCount === PIPELINE_NODES.length
      ? 'Menyelesaikan ringkasan akhir...'
      : activeNode
        ? `Sedang menjalankan: ${activeNode.label} (${activeNode.meta})`
        : 'Menghubungkan ke pipeline agen...'
    : legalityLabel || 'Seluruh 6 tahap pemeriksaan selesai diverifikasi.';

  return (
    <section
      className={styles.stage}
      aria-label="Grafik proses pipeline agen 6 tool"
      aria-live="polite"
    >
      <div className={styles.steppedColumns} aria-hidden="true">
        <span />
        <span />
        <span />
        <span />
        <span />
        <span />
      </div>
      <div className={styles.jadeHalo} aria-hidden="true" />

      <div className={styles.inner}>
        {/* Top Row: Live Status + Liquid Glass Telemetry */}
        <div className={styles.headerRow}>
          <div className={styles.headerCopy}>
            <div className={styles.eyebrowRow}>
              <span className={styles.eyebrow}>02 / PIPELINE AGEN 6 TOOL</span>
              <span
                className={`${styles.livePill} ${
                  loading ? styles.livePillActive : styles.livePillDone
                }`}
              >
                {loading && <span className={styles.liveDot} aria-hidden="true" />}
                <span>
                  {loading
                    ? 'BEKERJA DI BALIK LAYAR'
                    : `${completedCount} / ${PIPELINE_NODES.length} SELESAI`}
                </span>
              </span>
            </div>
            <p className={styles.headline}>{headline}</p>
            {evidenceCount > 0 && (
              <span className={styles.evidenceMeta}>
                Memproses {evidenceCount} berkas bukti terhitung SHA-256
              </span>
            )}
          </div>

          <div className={styles.glassTelemetry}>
            <span className={styles.telemetryKey}>{loading ? 'WAKTU BERJALAN' : 'TOTAL DURASI'}</span>
            <span className={`${styles.telemetryValue} tabularNums`}>{displayTime}</span>
            <span className={`${styles.telemetrySub} tabularNums`}>
              {completedCount} / {PIPELINE_NODES.length} tahap selesai
            </span>
          </div>
        </div>

        {/* Hairline Progress Rail */}
        <div className={styles.railWrap} aria-hidden="true">
          <div className={styles.railFill} style={{ width: `${progressPct}%` }}>
            {loading && <span className={styles.railSweep} />}
          </div>
        </div>

        {/* 6-Node Connected Pipeline Graph */}
        <ol className={styles.nodeGrid}>
          {nodes.map((node, idx) => {
            const nextNode = nodes[idx + 1];
            const connectorDone = node.status === 'done' && nextNode?.status === 'done';
            const connectorActive =
              loading && node.status === 'done' && nextNode?.status === 'active';

            return (
              <li key={node.toolName} className={styles.nodeCell}>
                <div
                  className={`${styles.nodeCard} ${
                    node.status === 'done'
                      ? styles.nodeDone
                      : node.status === 'active'
                        ? styles.nodeActive
                        : styles.nodePending
                  }`}
                >
                  <div className={styles.nodeTop}>
                    <span className={styles.nodeIndex}>{node.index}</span>
                    <span
                      className={`${styles.nodeStateIcon} ${
                        node.status === 'done'
                          ? styles.iconDone
                          : node.status === 'active'
                            ? styles.iconActive
                            : styles.iconPending
                      }`}
                      aria-hidden="true"
                    >
                      {node.status === 'done' ? (
                        <IconCheck size={12} />
                      ) : node.status === 'active' ? (
                        <IconLoader size={12} className="spinIcon" />
                      ) : (
                        <span className={styles.pendingDot} />
                      )}
                    </span>
                  </div>

                  <div className={styles.nodeBody}>
                    <strong className={styles.nodeLabel}>{node.label}</strong>
                    <span className={styles.nodeMeta}>{node.meta}</span>
                  </div>

                  <span className={`${styles.nodeTiming} tabularNums`}>
                    {node.status === 'done' && node.durationMs !== null
                      ? formatDuration(node.durationMs)
                      : node.status === 'active'
                        ? 'Berjalan'
                        : 'Antre'}
                  </span>
                </div>

                {idx < nodes.length - 1 && (
                  <span
                    className={`${styles.connector} ${
                      connectorDone
                        ? styles.connectorDone
                        : connectorActive
                          ? styles.connectorActive
                          : ''
                    }`}
                    aria-hidden="true"
                  >
                    {connectorActive && <span className={styles.signalPulse} />}
                  </span>
                )}
              </li>
            );
          })}
        </ol>

        {/* Real Measured Per-Tool Latency Bar Graph */}
        <div className={styles.telemetryBarSection}>
          <div className={styles.barHeader}>
            <span className={styles.barTitle}>Grafik durasi nyata per tool</span>
            <span className={styles.barLegend}>
              {totalMeasuredMs > 0
                ? `Terukur langsung (${formatDuration(totalMeasuredMs)})`
                : 'Menunggu data durasi nyata...'}
            </span>
          </div>

          <div className={styles.barGrid}>
            {nodes.map((node) => {
              const barPct =
                node.status === 'done' && node.durationMs !== null
                  ? Math.max(8, Math.round((node.durationMs / maxDurationMs) * 100))
                  : node.status === 'active'
                    ? 46
                    : 0;

              return (
                <div key={node.toolName} className={styles.barCol}>
                  <div className={styles.barTrack} aria-hidden="true">
                    <div
                      className={`${styles.barFill} ${
                        node.status === 'active' ? styles.barFillActive : ''
                      }`}
                      style={{ height: `${barPct}%` }}
                    />
                  </div>
                  <span className={styles.barIdx}>{node.index}</span>
                  <span className={`${styles.barVal} tabularNums`}>
                    {node.status === 'done' && node.durationMs !== null
                      ? node.durationMs >= 1000
                        ? `${(node.durationMs / 1000).toFixed(1)}s`
                        : `${node.durationMs}ms`
                      : node.status === 'active'
                        ? '...'
                        : '-'}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
