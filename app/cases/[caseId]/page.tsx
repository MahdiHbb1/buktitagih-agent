'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { AppShell } from '../../components/AppShell';
import { ApprovalActionCenter } from '../../components/ApprovalActionCenter';
import {
  IconAlert,
  IconArrowRight,
  IconCheck,
  IconCopilot,
  IconCopy,
  IconFileText,
  IconHitlGate,
} from '../../components/BuktiIcons';
import { CaseCopilotDrawer } from '../../components/CaseCopilotDrawer';
import { CaseStepper, WorkflowStep } from '../../components/CaseStepper';
import { HitlVerificationPanel } from '../../components/HitlVerificationPanel';
import { LiveAgentTrace } from '../../components/LiveAgentTrace';
import {
  CaseRecord,
  CaseStatus,
  CopilotResponse,
  EntityItem,
  executeCaseApproval,
  getCase,
  investigateCaseStream,
  investigateCaseUploadStream,
  TraceEvent,
  verifyCaseGateOne,
} from '../../services/agentApi';
import { deleteUploadBatch, getUploadBatch, type UploadBatch } from '../../utils/uploadBatch';
import styles from './workspace.module.css';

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
  const [activeStep, setActiveStep] = useState<WorkflowStep>(2);

  const [editedEntities, setEditedEntities] = useState<Record<string, string>>({});
  const [redactedValues, setRedactedValues] = useState<string[]>([]);
  const [heldEvidenceIds, setHeldEvidenceIds] = useState<string[]>([]);
  const [recipientEmail, setRecipientEmail] = useState('');
  const [reviewerNote, setReviewerNote] = useState('');
  const [submittingHitl, setSubmittingHitl] = useState(false);
  const [savingGateOne, setSavingGateOne] = useState(false);
  const [actionError, setActionError] = useState('');
  const [gateOneError, setGateOneError] = useState('');
  const [copilotOpen, setCopilotOpen] = useState(false);
  const [copiedHashId, setCopiedHashId] = useState<string | null>(null);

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
      const currentPath = `${window.location.pathname}${window.location.search}`;
      window.sessionStorage.setItem('buktitagih_latest_case_id', caseId);
      window.sessionStorage.setItem('buktitagih_latest_case_url', currentPath);
    } catch {
      // Ignore storage errors
    }

    const hydrateFromRecord = (rec: CaseRecord) => {
      setCaseRecord(rec);
      setPlanSteps(rec.plan_steps || []);
      setTraceEvents(rec.trace_events || []);
      if (rec.gate_one_redaction?.redacted_entity_values) {
        setRedactedValues(rec.gate_one_redaction.redacted_entity_values);
      } else if (autoRedactDefault && rec.draft_package?.pii_candidates?.length) {
        setRedactedValues(rec.draft_package.pii_candidates);
      }
      if (rec.gate_one_redaction?.held_evidence_ids) {
        setHeldEvidenceIds(rec.gate_one_redaction.held_evidence_ids);
      } else if (rec.timeline?.held_evidence_ids) {
        setHeldEvidenceIds(rec.timeline.held_evidence_ids);
      } else if (rec.timeline?.needs_human_verification_ids?.length) {
        setHeldEvidenceIds(rec.timeline.needs_human_verification_ids);
      }
      if (rec.status === 'EXECUTED' || rec.status === 'REJECTED') {
        setActiveStep(4);
      }
    };

    const onTraceEvent = (ev: TraceEvent) => {
      if (ev.event === 'plan_created' && ev.steps) {
        setPlanSteps(ev.steps);
      }
      setTraceEvents((prev) => [...prev, ev]);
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

        if (alreadyPersisted || (!demoScenarioId && sourceParam !== 'upload')) {
          try {
            const existing = await getCase(caseId);
            hydrateFromRecord(existing);
            if (sourceParam === 'upload') {
              void deleteUploadBatch(caseId).catch(() => undefined);
            }
            setLoading(false);
            return;
          } catch {
            // Case not yet persisted; continue with stream
          }
        }

        let finalRec: CaseRecord;
        if (sourceParam === 'upload') {
          let batch: UploadBatch | null = null;
          try {
            batch = await getUploadBatch(caseId);
          } catch {
            throw new Error(
              'Penyimpanan lokal browser (IndexedDB) tidak dapat diakses. Izinkan penyimpanan situs lalu unggah ulang berkas.',
            );
          }
          if (!batch || batch.files.length === 0) {
            throw new Error(
              'Berkas unggahan tidak ditemukan di penyimpanan browser. Silakan unggah ulang dari halaman Buat Kasus.',
            );
          }
          if (batch.recipientEmail) setRecipientEmail(batch.recipientEmail);
          autoRedactDefault = batch.autoRedactPii;
          finalRec = await investigateCaseUploadStream(
            caseId,
            batch.files,
            batch.contextHeader,
            onTraceEvent,
          );
          void deleteUploadBatch(caseId).catch(() => undefined);
        } else {
          finalRec = await investigateCaseStream(
            caseId,
            { demo_scenario_id: demoScenarioId },
            onTraceEvent,
          );
        }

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

  const getOriginalEntityValue = (key: string): string => {
    if (!caseRecord) return '';
    const [evidenceId, idxRaw, ...typeParts] = key.split(':');
    const entityType = typeParts.join(':');
    const analysis = caseRecord.analyses.find((a) => a.evidence_id === evidenceId);
    const idx = Number(idxRaw);
    const entity = analysis?.entities[idx];
    if (!entity || entity.entity_type !== entityType) return '';
    return entity.entity_value;
  };

  const handleEditEntityValue = (key: string, nextValue: string) => {
    const prevValue = editedEntities[key] ?? getOriginalEntityValue(key);
    const prevTrim = prevValue.trim();
    const nextTrim = nextValue.trim();
    setEditedEntities((prev) => ({ ...prev, [key]: nextValue }));
    if (prevTrim && prevTrim !== nextTrim && redactedValues.includes(prevTrim)) {
      setRedactedValues((prev) => {
        if (!nextTrim) return prev;
        if (prev.includes(nextTrim)) return prev;
        // Keep the pre-edit value masked too, since it may still appear in drafts.
        return [...prev, nextTrim];
      });
    }
  };

  const handleToggleRedaction = (value: string) => {
    const clean = value.trim();
    if (!clean) return;
    setRedactedValues((prev) =>
      prev.includes(clean) ? prev.filter((item) => item !== clean) : [...prev, clean],
    );
  };

  const handleToggleHoldEvidence = (evId: string) => {
    setHeldEvidenceIds((prev) =>
      prev.includes(evId) ? prev.filter((item) => item !== evId) : [...prev, evId],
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
            original_value: entity.entity_value,
            evidence_id: analysis.evidence_id,
          });
        }
      });
    }
    return items;
  };

  const handleProceedToApproval = async () => {
    if (!caseRecord) return;
    setGateOneError('');
    setSavingGateOne(true);
    try {
      const updated = await verifyCaseGateOne(caseId, {
        redacted_entity_values: redactedValues,
        edited_entities: buildEditedEntitiesPayload(),
        held_evidence_ids: heldEvidenceIds,
        reviewer_note: null,
      });
      setCaseRecord(updated);
      if (updated.gate_one_redaction?.redacted_entity_values) {
        setRedactedValues(updated.gate_one_redaction.redacted_entity_values);
      }
      setActiveStep(4);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setGateOneError(
        err instanceof Error ? err.message : 'Gagal menyimpan verifikasi Gate 1.',
      );
    } finally {
      setSavingGateOne(false);
    }
  };

  const handleHitlDecision = async (
    decision: 'APPROVED' | 'REJECTED',
    confirmations = { confirm_facts: false, confirm_privacy: false, confirm_sandbox: false },
  ) => {
    if (!caseRecord) return;
    setActionError('');
    setSubmittingHitl(true);
    const holdNote =
      heldEvidenceIds.length > 0
        ? `Bukti ditahan manual: ${heldEvidenceIds.join(', ')}. `
        : '';
    try {
      const updated = await executeCaseApproval(caseId, {
        decision,
        ...confirmations,
        recipient_email: recipientEmail.trim() || null,
        redacted_entity_values: redactedValues,
        edited_entities: buildEditedEntitiesPayload(),
        reviewer_note: `${holdNote}${reviewerNote}`.trim() || null,
      });
      setCaseRecord(updated);
      setActiveStep(4);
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

  const handleCopyHash = async (evId: string, sha256: string) => {
    try {
      await navigator.clipboard.writeText(sha256);
      setCopiedHashId(evId);
      setTimeout(() => setCopiedHashId((p) => (p === evId ? null : p)), 1500);
    } catch {
      // Ignore clipboard failures
    }
  };

  const currentStatus: CaseStatus = caseRecord?.status ?? 'INVESTIGATING';
  const isTerminal = currentStatus === 'EXECUTED' || currentStatus === 'REJECTED';
  const maxReachable: WorkflowStep = loading || !caseRecord ? 2 : 4;

  const selectStep = (step: WorkflowStep) => {
    if (step > maxReachable) return;
    setActiveStep(step);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const reporterName =
    caseRecord?.analyses
      .flatMap((a) => a.entities)
      .find((e) => e.entity_type === 'victim')?.entity_value || 'Pelapor Anonim';
  const reporterPhone =
    caseRecord?.analyses
      .flatMap((a) => a.entities)
      .find((e) => e.entity_type === 'phone_number')?.entity_value || 'Sesi lokal · Tanpa login';

  const statusPillClass =
    currentStatus === 'EXECUTED'
      ? styles.pillSuccess
      : currentStatus === 'REJECTED'
        ? styles.pillDanger
        : loading
          ? styles.pillTeal
          : styles.pillAmber;

  const statusLabel =
    currentStatus === 'EXECUTED'
      ? 'Selesai'
      : currentStatus === 'REJECTED'
        ? 'Dibatalkan'
        : loading
          ? 'AI Bekerja'
          : activeStep === 3
            ? 'Periksa'
            : activeStep === 4
              ? 'Checkpoint'
              : 'Siap Periksa';

  return (
    <AppShell
      activeNav="kasus"
      mobileBadge={`#${caseId}`}
      sessionTitle={reporterName}
      sessionSubtitle={reporterPhone}
    >
      <div className={styles.pageStack}>
        {/* Case Top Meta Row */}
        <div className={`${styles.topMetaRow} noPrint`}>
          <span className={styles.caseIdText}>
            Kasus #{caseId}
            {caseRecord ? ` · ${caseRecord.evidences.length} berkas` : ''}
          </span>
          <div className={styles.headerRightGroup}>
            {caseRecord && (
              <button
                type="button"
                className={styles.copilotBtn}
                onClick={() => setCopilotOpen(true)}
              >
                <IconCopilot size={15} />
                <span>Co-Pilot</span>
              </button>
            )}
            <span className={`${styles.statusPill} ${statusPillClass}`} role="status">
              {currentStatus === 'EXECUTED' ? (
                <IconCheck size={14} />
              ) : (
                <IconHitlGate size={14} />
              )}
              <span>{statusLabel}</span>
            </span>
          </div>
        </div>

        {/* 4-Step Progress Stepper (docs/UI.pdf Pages 2–4) */}
        <CaseStepper
          currentStep={activeStep}
          maxReachableStep={maxReachable}
          isExecuted={currentStatus === 'EXECUTED'}
          onSelectStep={selectStep}
        />

        {errorMsg && (
          <div className={`${styles.callout} ${styles.calloutDanger}`} role="alert">
            <div className={styles.calloutTitleRow}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <IconAlert size={18} />
                <span>Terjadi kesalahan investigasi</span>
              </span>
            </div>
            <p>{errorMsg}</p>
            <div style={{ marginTop: '6px' }}>
              <Link href="/kasus/baru" className={styles.secondaryBtn}>
                Unggah ulang atau mulai kasus baru
              </Link>
            </div>
          </div>
        )}

        {/* Step 1: Brankas Bukti in Case View */}
        {activeStep === 1 && caseRecord && (
          <div className={styles.pageStack}>
            <div className={styles.headerActionRow}>
              <div>
                <h1 className={styles.pageTitle}>Kumpulan bukti kasus</h1>
                <p className={styles.pageSub}>
                  Daftar {caseRecord.evidences.length} berkas yang masuk ke brankas bukti beserta
                  sidik jari SHA-256.
                </p>
              </div>
              <button type="button" className={styles.primaryBtn} onClick={() => selectStep(2)}>
                <span>Lihat hasil penyelidikan</span>
                <IconArrowRight size={18} />
              </button>
            </div>

            <div className={styles.findingsGrid}>
              {caseRecord.evidences.map((ev) => {
                const analysis = caseRecord.analyses.find((a) => a.evidence_id === ev.evidence_id);
                const needsAttention = analysis?.needs_human_verification;
                return (
                  <article key={ev.evidence_id} className={styles.findingCard}>
                    <div className={styles.findingTop}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <span
                          className={`${styles.activityIconBox} ${
                            needsAttention ? styles.activityIconAmber : styles.activityIconMint
                          }`}
                        >
                          <IconFileText size={17} />
                        </span>
                        <div>
                          <div style={{ fontWeight: 700, fontSize: '0.94rem' }}>{ev.file_name}</div>
                          <div className="monoCode" style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                            sha256:{ev.sha256.slice(0, 8)}...{ev.sha256.slice(-4)}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        className={styles.secondaryBtn}
                        style={{ minHeight: '34px', padding: '0 10px', fontSize: '0.76rem' }}
                        onClick={() => void handleCopyHash(ev.evidence_id, ev.sha256)}
                      >
                        {copiedHashId === ev.evidence_id ? (
                          <IconCheck size={14} />
                        ) : (
                          <IconCopy size={14} />
                        )}
                        <span>{copiedHashId === ev.evidence_id ? 'Tersalin' : 'Salin Hash'}</span>
                      </button>
                    </div>

                    {analysis && (
                      <div className={styles.findingTop} style={{ paddingTop: '6px' }}>
                        <span
                          className={`${styles.statusPill} ${
                            analysis.severity === 'HIGH' ? styles.pillDanger : styles.pillIndigo
                          }`}
                        >
                          {analysis.category}
                        </span>
                        <span
                          className={`${styles.statusPill} ${
                            needsAttention ? styles.pillAmber : styles.pillSuccess
                          }`}
                        >
                          {needsAttention ? 'Perlu perhatian' : '✓ Siap'}
                        </span>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </div>
        )}

        {/* Step 2: Selidik (Live Agent Trace) */}
        {activeStep === 2 && (
          <LiveAgentTrace
            loading={loading}
            planSteps={planSteps}
            traceEvents={traceEvents}
            analyses={caseRecord?.analyses ?? []}
            legality={caseRecord?.legality ?? null}
            regulations={caseRecord?.regulations ?? []}
            guidance={caseRecord?.guidance ?? null}
            onNextStep={() => selectStep(3)}
          />
        )}

        {/* Step 3: Periksa (HITL Gate 1 + 3 Draft Preview + Co-Pilot) */}
        {activeStep === 3 && (
          <HitlVerificationPanel
            analyses={caseRecord?.analyses ?? []}
            legality={caseRecord?.legality ?? null}
            timeline={caseRecord?.timeline ?? null}
            drafts={caseRecord?.draft_package ?? null}
            editedEntities={editedEntities}
            redactedValues={redactedValues}
            heldEvidenceIds={heldEvidenceIds}
            locked={isTerminal}
            onEditEntityValue={handleEditEntityValue}
            onToggleRedaction={handleToggleRedaction}
            onToggleHoldEvidence={handleToggleHoldEvidence}
            onOpenCopilot={() => setCopilotOpen(true)}
            onPrevStep={() => selectStep(2)}
            onNextStep={() => void handleProceedToApproval()}
            saving={savingGateOne}
            errorMessage={gateOneError}
          />
        )}

        {/* Step 4: Setujui (HITL Gate 2 + Results & Audit Trail) */}
        {activeStep === 4 && (
          <ApprovalActionCenter
            caseId={caseId}
            status={currentStatus}
            drafts={caseRecord?.draft_package ?? null}
            recipientEmail={recipientEmail}
            reviewerNote={reviewerNote}
            redactedValues={redactedValues}
            auditLogs={caseRecord?.audit_logs ?? []}
            executionReceipt={caseRecord?.execution_receipt ?? null}
            submitting={submittingHitl}
            actionError={actionError}
            documentHashHint={caseRecord?.evidences?.[0]?.sha256 || ''}
            onChangeRecipientEmail={setRecipientEmail}
            onChangeReviewerNote={setReviewerNote}
            onOpenCopilot={() => setCopilotOpen(true)}
            onApprove={(confirmations) => void handleHitlDecision('APPROVED', confirmations)}
            onReject={() => void handleHitlDecision('REJECTED')}
            onPrevStep={() => selectStep(3)}
          />
        )}
      </div>

      <CaseCopilotDrawer
        open={copilotOpen}
        caseId={caseId}
        onClose={() => setCopilotOpen(false)}
        onDraftUpdated={handleCopilotUpdated}
      />
    </AppShell>
  );
}

export default function CaseWorkspacePage() {
  return (
    <Suspense fallback={<div style={{ padding: '40px' }}>Memuat ruang kasus...</div>}>
      <CaseWorkspaceInner />
    </Suspense>
  );
}
