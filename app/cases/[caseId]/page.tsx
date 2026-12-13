'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { ApprovalActionCenter } from '../../components/ApprovalActionCenter';
import { BrandLogo } from '../../components/BrandLogo';
import { IconAlert, IconCheck, IconCopilot, IconHitlGate } from '../../components/BuktiIcons';
import { CaseCopilotDrawer } from '../../components/CaseCopilotDrawer';
import { HitlVerificationPanel } from '../../components/HitlVerificationPanel';
import { LiveAgentTrace } from '../../components/LiveAgentTrace';
import { ThemeToggle } from '../../components/ThemeToggle';
import {
  CaseRecord,
  CaseStatus,
  CopilotResponse,
  EntityItem,
  EvidenceInputPayload,
  executeCaseApproval,
  getCase,
  investigateCaseStream,
  TraceEvent,
} from '../../services/agentApi';
import styles from './workspace.module.css';

type GuidedStep = 1 | 2 | 3;

function CaseWorkspaceInner() {
  const params = useParams<{ caseId: string }>();
  const searchParams = useSearchParams();
  const caseId = decodeURIComponent(params.caseId || '');
  const demoScenarioId = searchParams.get('demo');
  const sourceParam = searchParams.get('source');

  const [caseRecord, setCaseRecord] = useState<CaseRecord | null>(null);
  const [planSteps, setPlanSteps] = useState<string[]>([]);
  const [traceEvents, setTraceEvents] = useState<TraceEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [activeStep, setActiveStep] = useState<GuidedStep>(1);

  const [editedEntities, setEditedEntities] = useState<Record<string, string>>({});
  const [redactedValues, setRedactedValues] = useState<string[]>([]);
  const [recipientEmail, setRecipientEmail] = useState('');
  const [reviewerNote, setReviewerNote] = useState('');
  const [submittingHitl, setSubmittingHitl] = useState(false);
  const [actionError, setActionError] = useState('');
  const [copilotOpen, setCopilotOpen] = useState(false);

  const startedRef = useRef(false);

  useEffect(() => {
    if (!caseId || startedRef.current) return;
    startedRef.current = true;

    let autoRedactDefault = true;
    try {
      const prefRaw = window.sessionStorage.getItem(`buktitagih_prefs_${caseId}`);
      if (prefRaw) {
        const parsed = JSON.parse(prefRaw) as {
          recipientEmail?: string;
          autoRedactPii?: boolean;
        };
        if (parsed.recipientEmail) setRecipientEmail(parsed.recipientEmail);
        if (typeof parsed.autoRedactPii === 'boolean') autoRedactDefault = parsed.autoRedactPii;
      }
    } catch {
      // Ignore storage errors
    }

    const hydrateFromRecord = (rec: CaseRecord) => {
      setCaseRecord(rec);
      setPlanSteps(rec.plan_steps || []);
      setTraceEvents(rec.trace_events || []);
      if (autoRedactDefault && rec.draft_package?.pii_candidates?.length) {
        setRedactedValues(rec.draft_package.pii_candidates);
      }
      if (rec.status === 'EXECUTED' || rec.status === 'REJECTED') {
        setActiveStep(3);
      }
    };

    const run = async () => {
      setLoading(true);
      setErrorMsg('');
      try {
        const persistedKey = `buktitagih_persisted_${caseId}`;
        let alreadyPersisted = false;
        try {
          alreadyPersisted = window.sessionStorage.getItem(persistedKey) === '1';
        } catch {
          alreadyPersisted = false;
        }

        // Load persisted state only when revisiting/reloading or opening a saved case URL directly
        if (alreadyPersisted || (!demoScenarioId && sourceParam !== 'upload')) {
          try {
            const existing = await getCase(caseId);
            hydrateFromRecord(existing);
            setLoading(false);
            return;
          } catch {
            // Case not yet persisted; start fresh investigation if demo or batch payload exists
          }
        }

        let evidences: EvidenceInputPayload[] | undefined;
        if (sourceParam === 'upload') {
          const rawBatch = window.sessionStorage.getItem(`buktitagih_batch_${caseId}`);
          if (rawBatch) {
            const parsed = JSON.parse(rawBatch) as {
              evidences: EvidenceInputPayload[];
              recipientEmail?: string;
              autoRedactPii?: boolean;
            };
            evidences = parsed.evidences;
            if (parsed.recipientEmail) setRecipientEmail(parsed.recipientEmail);
            if (typeof parsed.autoRedactPii === 'boolean') {
              autoRedactDefault = parsed.autoRedactPii;
            }
          }
        }

        if (!demoScenarioId && (!evidences || evidences.length === 0)) {
          throw new Error(
            'Kasus tidak ditemukan di penyimpanan agen dan tidak ada berkas unggahan aktif.',
          );
        }

        const finalRec = await investigateCaseStream(
          caseId,
          {
            demo_scenario_id: demoScenarioId,
            evidences,
          },
          (ev) => {
            if (ev.event === 'plan_created' && ev.steps) {
              setPlanSteps(ev.steps);
            }
            setTraceEvents((prev) => [...prev, ev]);
          },
        );
        try {
          window.sessionStorage.setItem(persistedKey, '1');
        } catch {
          // Ignore storage failures
        }
        hydrateFromRecord(finalRec);
      } catch (err) {
        setErrorMsg(
          err instanceof Error ? err.message : 'Gagal memuat atau menjalankan investigasi kasus.',
        );
      } finally {
        setLoading(false);
      }
    };

    void run();
  }, [caseId, demoScenarioId, sourceParam]);

  const handleEditEntityValue = (key: string, nextValue: string) => {
    setEditedEntities((prev) => ({ ...prev, [key]: nextValue }));
  };

  const handleToggleRedaction = (value: string) => {
    const clean = value.trim();
    if (!clean) return;
    setRedactedValues((prev) =>
      prev.includes(clean) ? prev.filter((item) => item !== clean) : [...prev, clean],
    );
  };

  const buildEditedEntitiesPayload = (): EntityItem[] => {
    if (!caseRecord) return [];
    const items: EntityItem[] = [];
    for (const analysis of caseRecord.analyses) {
      analysis.entities.forEach((entity, idx) => {
        const key = `${analysis.evidence_id}:${idx}:${entity.entity_type}`;
        const updatedVal = (editedEntities[key] ?? entity.entity_value).trim();
        if (updatedVal) {
          items.push({
            ...entity,
            entity_value: updatedVal,
            verified_by_human: true,
            is_pii_redacted: redactedValues.includes(updatedVal),
          });
        }
      });
    }
    return items;
  };

  const handleHitlDecision = async (decision: 'APPROVED' | 'REJECTED') => {
    if (!caseRecord) return;
    setActionError('');
    setSubmittingHitl(true);
    try {
      const updated = await executeCaseApproval(caseId, {
        decision,
        recipient_email: recipientEmail.trim() || null,
        redacted_entity_values: redactedValues,
        edited_entities: buildEditedEntitiesPayload(),
        reviewer_note: reviewerNote.trim() || null,
      });
      setCaseRecord(updated);
      setActiveStep(3);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Gagal mengeksekusi keputusan HITL.');
    } finally {
      setSubmittingHitl(false);
    }
  };

  const handleCopilotUpdated = (res: CopilotResponse) => {
    setCaseRecord((prev) =>
      prev
        ? {
            ...prev,
            status: res.status,
            draft_package: res.draft_package,
            audit_logs: res.audit_logs,
          }
        : prev,
    );
  };

  const currentStatus: CaseStatus = caseRecord?.status ?? 'INVESTIGATING';
  const statusClass =
    currentStatus === 'EXECUTED'
      ? styles.statusSuccess
      : currentStatus === 'REJECTED'
        ? styles.statusDanger
        : styles.statusCopper;

  const isTerminal = currentStatus === 'EXECUTED' || currentStatus === 'REJECTED';

  const selectStep = (step: GuidedStep) => {
    if (loading && step > 1) return;
    setActiveStep(step);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className={styles.shell}>
      <header className={`${styles.topbar} noPrint`}>
        <nav className={styles.topbarInner} aria-label="Navigasi ruang kasus">
          <Link href="/" className="brandLockup" aria-label="Kembali ke beranda BuktiTagih AI">
            <BrandLogo variant="full" size={30} />
          </Link>

          <div className={styles.topbarControls}>
            <button
              type="button"
              className={styles.btnCopper}
              disabled={!caseRecord}
              onClick={() => setCopilotOpen(true)}
            >
              <IconCopilot size={18} />
              <span>Tanya Case Co-Pilot</span>
            </button>
            <Link href="/" className={styles.btnSecondary}>
              Kasus Baru
            </Link>
            <ThemeToggle />
          </div>
        </nav>
      </header>

      <section className={styles.caseHeroBand} aria-labelledby="case-title">
        <div className={styles.caseHeroBackdrop} aria-hidden="true" />
        <div className={styles.caseHeroInner}>
          <div className={styles.caseSummaryBar}>
            <div>
              <h1 id="case-title" className={styles.caseTitle}>
                Ruang Investigasi Kasus
              </h1>
              <div className={styles.caseMetaChips}>
                <span className={styles.caseIdChip}>ID: {caseId}</span>
                {caseRecord && (
                  <span className={styles.caseIdChip}>
                    {caseRecord.evidences.length} berkas bukti
                  </span>
                )}
                {caseRecord?.legality?.status && (
                  <span
                    className={`${styles.caseLegalityChip} ${
                      caseRecord.legality.status === 'LEGAL_OJK'
                        ? styles.statusSuccess
                        : styles.statusDanger
                    }`}
                  >
                    {caseRecord.legality.status}
                  </span>
                )}
              </div>
            </div>

            <div className={`${styles.statusPill} ${statusClass}`} role="status">
              {currentStatus === 'EXECUTED' ? (
                <IconCheck size={16} />
              ) : currentStatus === 'REJECTED' ? (
                <IconAlert size={16} />
              ) : (
                <IconHitlGate size={16} />
              )}
              <span>Status: {currentStatus}</span>
            </div>
          </div>
        </div>
      </section>

      <main className={styles.main}>

        {errorMsg && (
          <div className={`${styles.callout} ${styles.statusDanger}`} role="alert">
            <div className={styles.calloutRow}>
              <IconAlert size={18} />
              <span>Terjadi Kesalahan Investigasi</span>
            </div>
            <p className={styles.mutedText} style={{ color: 'inherit' }}>
              {errorMsg}
            </p>
            <div style={{ marginTop: '6px' }}>
              <Link href="/" className={styles.btnSecondary}>
                Kembali ke Beranda
              </Link>
            </div>
          </div>
        )}

        <nav className={`${styles.stepperNav} noPrint`} aria-label="Tahapan penyelesaian laporan">
          <button
            type="button"
            className={`${styles.stepBtn} ${activeStep === 1 ? styles.stepBtnActive : ''}`}
            aria-current={activeStep === 1 ? 'step' : undefined}
            onClick={() => selectStep(1)}
          >
            <span
              className={`${styles.stepNumBadge} ${
                !loading && caseRecord && activeStep > 1 ? styles.stepNumDone : ''
              }`}
            >
              {!loading && caseRecord && activeStep > 1 ? <IconCheck size={14} /> : '1'}
            </span>
            <span className={styles.stepLabelWrap}>
              <span className={styles.stepTitle}>Hasil Analisis &amp; Pasal</span>
              <span className={styles.stepHint}>
                {caseRecord?.legality?.status || 'Cek OJK & rujukan hukum'}
              </span>
            </span>
          </button>

          <button
            type="button"
            disabled={loading || !caseRecord}
            className={`${styles.stepBtn} ${activeStep === 2 ? styles.stepBtnActive : ''}`}
            aria-current={activeStep === 2 ? 'step' : undefined}
            onClick={() => selectStep(2)}
          >
            <span
              className={`${styles.stepNumBadge} ${
                activeStep > 2 || isTerminal ? styles.stepNumDone : ''
              }`}
            >
              {activeStep > 2 || isTerminal ? <IconCheck size={14} /> : '2'}
            </span>
            <span className={styles.stepLabelWrap}>
              <span className={styles.stepTitle}>Periksa Fakta &amp; Privasi</span>
              <span className={styles.stepHint}>Koreksi entitas &amp; sensor PII</span>
            </span>
          </button>

          <button
            type="button"
            disabled={loading || !caseRecord}
            className={`${styles.stepBtn} ${activeStep === 3 ? styles.stepBtnActive : ''}`}
            aria-current={activeStep === 3 ? 'step' : undefined}
            onClick={() => selectStep(3)}
          >
            <span
              className={`${styles.stepNumBadge} ${isTerminal ? styles.stepNumDone : ''}`}
            >
              {isTerminal ? <IconCheck size={14} /> : '3'}
            </span>
            <span className={styles.stepLabelWrap}>
              <span className={styles.stepTitle}>Tinjau Draf &amp; Kirim</span>
              <span className={styles.stepHint}>PDF, email resmi &amp; persetujuan</span>
            </span>
          </button>
        </nav>

        {activeStep === 1 && (
          <LiveAgentTrace
            loading={loading}
            planSteps={planSteps}
            traceEvents={traceEvents}
            legality={caseRecord?.legality ?? null}
            regulations={caseRecord?.regulations ?? []}
            guidance={caseRecord?.guidance ?? null}
            onNextStep={() => selectStep(2)}
          />
        )}

        {activeStep === 2 && (
          <HitlVerificationPanel
            analyses={caseRecord?.analyses ?? []}
            timeline={caseRecord?.timeline ?? null}
            editedEntities={editedEntities}
            redactedValues={redactedValues}
            locked={isTerminal}
            onEditEntityValue={handleEditEntityValue}
            onToggleRedaction={handleToggleRedaction}
            onPrevStep={() => selectStep(1)}
            onNextStep={() => selectStep(3)}
          />
        )}

        {activeStep === 3 && (
          <ApprovalActionCenter
            status={currentStatus}
            drafts={caseRecord?.draft_package ?? null}
            recipientEmail={recipientEmail}
            reviewerNote={reviewerNote}
            redactedValues={redactedValues}
            auditLogs={caseRecord?.audit_logs ?? []}
            executionReceipt={caseRecord?.execution_receipt ?? null}
            submitting={submittingHitl}
            actionError={actionError}
            onChangeRecipientEmail={setRecipientEmail}
            onChangeReviewerNote={setReviewerNote}
            onOpenCopilot={() => setCopilotOpen(true)}
            onApprove={() => void handleHitlDecision('APPROVED')}
            onReject={() => void handleHitlDecision('REJECTED')}
            onPrevStep={() => selectStep(2)}
          />
        )}
      </main>

      <CaseCopilotDrawer
        open={copilotOpen}
        caseId={caseId}
        onClose={() => setCopilotOpen(false)}
        onDraftUpdated={handleCopilotUpdated}
      />
    </div>
  );
}

export default function CaseWorkspacePage() {
  return (
    <Suspense fallback={<div style={{ padding: '40px' }}>Memuat ruang kasus...</div>}>
      <CaseWorkspaceInner />
    </Suspense>
  );
}
