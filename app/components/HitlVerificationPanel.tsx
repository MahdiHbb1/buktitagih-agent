'use client';

import { useState } from 'react';
import {
  IconAlert,
  IconArrowLeft,
  IconArrowRight,
  IconCopilot,
  IconFileText,
  IconHitlGate,
  IconRedact,
} from './BuktiIcons';
import {
  DraftPackage,
  EntityItem,
  EntityType,
  EvidenceAnalysis,
  LegalityResult,
  TimelineFinding,
} from '../services/agentApi';
import { applyPreviewRedaction } from '../utils/redaction';
import styles from '../cases/[caseId]/workspace.module.css';

interface HitlVerificationPanelProps {
  analyses: EvidenceAnalysis[];
  legality: LegalityResult | null;
  timeline: TimelineFinding | null;
  drafts: DraftPackage | null;
  editedEntities: Record<string, string>;
  redactedValues: string[];
  heldEvidenceIds: string[];
  locked: boolean;
  onEditEntityValue: (key: string, nextValue: string) => void;
  onToggleRedaction: (value: string) => void;
  onToggleHoldEvidence: (evidenceId: string) => void;
  onOpenCopilot: () => void;
  onPrevStep: () => void;
  onNextStep: () => void;
  saving?: boolean;
  errorMessage?: string;
}

const ENTITY_LABELS: Record<EntityType, string> = {
  victim: 'Nama Pelapor / Korban',
  actor: 'Nama Penagih / Pelaku',
  phone_number: 'Nomor HP / Kontak',
  organization: 'Aplikasi Penagih',
  date_time: 'Waktu Kejadian',
  location: 'Lokasi',
  key_event: 'Kejadian Kunci',
};

type DraftTab = 'pdf' | 'email' | 'reply';

export function HitlVerificationPanel({
  analyses,
  legality,
  timeline,
  drafts,
  editedEntities,
  redactedValues,
  heldEvidenceIds,
  locked,
  onEditEntityValue,
  onToggleRedaction,
  onToggleHoldEvidence,
  onOpenCopilot,
  onPrevStep,
  onNextStep,
  saving = false,
  errorMessage = '',
}: HitlVerificationPanelProps) {
  const [activeTab, setActiveTab] = useState<DraftTab>('pdf');

  const groupedEntities: Array<{
    groupKey: string;
    keys: string[];
    evidenceId: string;
    entity: EntityItem;
  }> = [];
  const groupIndexBySig = new Map<string, number>();

  for (const analysis of analyses) {
    analysis.entities.forEach((entity, idx) => {
      const key = `${analysis.evidence_id}:${idx}:${entity.entity_type}`;
      const normalized = entity.entity_value.trim().toLowerCase();
      const sig = `${entity.entity_type}::${normalized}`;
      const existingIdx = groupIndexBySig.get(sig);
      if (existingIdx !== undefined) {
        groupedEntities[existingIdx].keys.push(key);
        if (entity.confidence > groupedEntities[existingIdx].entity.confidence) {
          groupedEntities[existingIdx].entity = entity;
        }
      } else {
        groupIndexBySig.set(sig, groupedEntities.length);
        groupedEntities.push({
          groupKey: key,
          keys: [key],
          evidenceId: analysis.evidence_id,
          entity,
        });
      }
    });
  }

  return (
    <div className={styles.pageStack}>
      <section className={styles.checkpointCard} aria-labelledby="checkpoint1-title">
        <div className={styles.checkpointHead}>
          <span className={styles.lockIconBox}>
            <IconHitlGate size={18} />
          </span>
          <div>
            <h1 id="checkpoint1-title" className={styles.checkpointTitle}>
              Checkpoint 1: Periksa data Anda
            </h1>
            <p className={styles.checkpointSub}>
              Koreksi hasil baca AI jika perlu, lalu centang data pribadi yang ingin disamarkan
              menjadi <span className="monoCode">[DISENSOR]</span> sebelum masuk ke laporan.
            </p>
          </div>
        </div>
      </section>

      {/* Flooding Alert */}
      {timeline?.flooding_detected && (
        <div className={`${styles.callout} ${styles.calloutDanger}`} role="status">
          <div className={styles.calloutTitleRow}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <IconAlert size={17} />
              <span>
                Terdeteksi penagihan berulang: {timeline.max_contacts_per_day} kontak dalam 1 hari
              </span>
            </span>
          </div>
          <span>
            Melampaui batas wajar 3 kali per hari sesuai POJK No. 22 Tahun 2023 Pasal 62 ayat (2)
            huruf d.
          </span>
        </div>
      )}

      {/* Blurry / Low Confidence Verification Alert */}
      {timeline && timeline.needs_human_verification_ids.length > 0 && (
        <div className={`${styles.callout} ${styles.calloutAmber}`} role="status">
          <div className={styles.calloutTitleRow}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <IconAlert size={17} />
              <span>Perlu diperiksa ulang oleh Anda</span>
            </span>
          </div>
          <span>
            Bukti berikut terlihat buram atau terpotong. Periksa kembali isinya atau tahan untuk
            verifikasi manual:
          </span>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '4px' }}>
            {timeline.needs_human_verification_ids.map((evId) => {
              const held = heldEvidenceIds.includes(evId);
              return (
                <label
                  key={evId}
                  className={styles.toggleLabel}
                  style={{
                    padding: '6px 10px',
                    borderRadius: '10px',
                    backgroundColor: 'var(--bg-surface)',
                    border: '1px solid var(--tertiary-border)',
                  }}
                >
                  <input
                    type="checkbox"
                    className={styles.toggleCheckbox}
                    checked={held}
                    disabled={locked}
                    onChange={() => onToggleHoldEvidence(evId)}
                  />
                  <span>
                    <span className="monoCode">{evId}</span>: Tahan untuk verifikasi manual
                  </span>
                </label>
              );
            })}
          </div>
        </div>
      )}

      <section className={styles.pageStack} style={{ gap: '12px' }} aria-labelledby="entities-title">
        <div className={styles.calloutTitleRow}>
          <h2 id="entities-title" className={styles.cardTitle}>
            <IconRedact size={18} />
            <span>Data terdeteksi &amp; sensor privasi ({groupedEntities.length})</span>
          </h2>
          <span className={`${styles.statusPill} ${styles.pillIndigo}`}>
            {redactedValues.length} item disensor
          </span>
        </div>

        {groupedEntities.length === 0 ? (
          <div className={styles.card}>
            <p className={styles.mutedText}>Tidak ada entitas yang diekstrak dari bukti.</p>
          </div>
        ) : (
          <div className={styles.entityGrid}>
            {groupedEntities.map(({ groupKey, keys, evidenceId, entity }, rowIdx) => {
              const currentVal = editedEntities[groupKey] ?? entity.entity_value;
              const isRedacted = redactedValues.includes(currentVal);
              const isIllegalOrg =
                entity.entity_type === 'organization' &&
                legality &&
                legality.status !== 'LEGAL_OJK';
              const orgPillLabel =
                legality?.status === 'ILEGAL_TERIDENTIFIKASI'
                  ? 'Terindikasi ilegal'
                  : 'Tidak terdaftar OJK';
              const safeId = `entity-${rowIdx}-${evidenceId}-${entity.entity_type}`.replace(
                /[^a-zA-Z0-9_-]/g,
                '_',
              );

              return (
                <article key={groupKey} className={styles.entityCard}>
                  <div className={styles.entityCardTop}>
                    <span className={styles.entityLabel}>
                      {ENTITY_LABELS[entity.entity_type] || entity.entity_type}
                    </span>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                      {keys.length > 1 && (
                        <span className={`${styles.statusPill} ${styles.pillNeutral}`}>
                          Di {keys.length} bukti
                        </span>
                      )}
                      {isRedacted ? (
                        <span className={`${styles.statusPill} ${styles.pillIndigo}`}>
                          Sensor Aktif
                        </span>
                      ) : isIllegalOrg ? (
                        <span className={`${styles.statusPill} ${styles.pillDanger}`}>
                          {orgPillLabel}
                        </span>
                      ) : (
                        <span
                          className={`${styles.statusPill} ${
                            entity.confidence < 75 ? styles.pillAmber : styles.pillSuccess
                          } tabularNums`}
                        >
                          {entity.confidence}%
                        </span>
                      )}
                    </div>
                  </div>

                  <input
                    id={`${safeId}-value`}
                    type="text"
                    className={styles.entityInput}
                    value={currentVal}
                    disabled={locked}
                    aria-label={`Edit ${ENTITY_LABELS[entity.entity_type]} dari ${evidenceId}`}
                    onChange={(e) => {
                      const nextVal = e.target.value;
                      keys.forEach((k) => onEditEntityValue(k, nextVal));
                    }}
                  />

                  <div className={styles.entityBottom}>
                    {isRedacted ? (
                      <span className={styles.disensorChip}>[DISENSOR]</span>
                    ) : (
                      <span className={styles.mutedText} style={{ fontSize: '0.78rem' }}>
                        Tampak di laporan
                      </span>
                    )}

                    <label htmlFor={`${safeId}-redact`} className={styles.toggleLabel}>
                      <input
                        id={`${safeId}-redact`}
                        type="checkbox"
                        className={styles.toggleCheckbox}
                        checked={isRedacted}
                        disabled={locked}
                        onChange={() => onToggleRedaction(currentVal)}
                      />
                      <span>Sensor data ini</span>
                    </label>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {drafts && (
        <section className={styles.card} aria-labelledby="draft-preview-title">
          <div className={styles.tabHeaderRow}>
            <div>
              <h2 id="draft-preview-title" className={styles.cardTitle}>
                <IconFileText size={18} />
                <span>Pratinjau 3 draf laporan</span>
              </h2>
              <p className={styles.mutedText}>
                Teks bertanda <span className="monoCode">[DISENSOR]</span> langsung diterapkan pada
                pratinjau di bawah. Anda juga bisa meminta revisi lewat Asisten AI.
              </p>
            </div>
            <button
              type="button"
              className={styles.copilotBtn}
              disabled={locked}
              onClick={onOpenCopilot}
            >
              <IconCopilot size={16} />
              <span>Ubah draf (Asisten AI)</span>
            </button>
          </div>

          <div className={styles.tabTrack} role="tablist" aria-label="Pilih draf pratinjau">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'pdf'}
              className={`${styles.tabBtn} ${activeTab === 'pdf' ? styles.tabBtnActive : ''}`}
              onClick={() => setActiveTab('pdf')}
            >
              Paket PDF
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'email'}
              className={`${styles.tabBtn} ${activeTab === 'email' ? styles.tabBtnActive : ''}`}
              onClick={() => setActiveTab('email')}
            >
              Email
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'reply'}
              className={`${styles.tabBtn} ${activeTab === 'reply' ? styles.tabBtnActive : ''}`}
              onClick={() => setActiveTab('reply')}
            >
              Balasan Tegas
            </button>
          </div>

          <div role="tabpanel" className={styles.previewDocument}>
            {activeTab === 'pdf' && (
              <>
                <strong>{applyPreviewRedaction(drafts.pdf_summary_title, redactedValues)}</strong>
                {'\n\n'}
                {applyPreviewRedaction(drafts.pdf_chronology, redactedValues)}
              </>
            )}
            {activeTab === 'email' && (
              <>
                <strong>Subjek: {applyPreviewRedaction(drafts.email_subject, redactedValues)}</strong>
                {'\n\n'}
                {applyPreviewRedaction(drafts.email_body, redactedValues)}
              </>
            )}
            {activeTab === 'reply' && applyPreviewRedaction(drafts.reply_draft_to_collector, redactedValues)}
          </div>
        </section>
      )}

      {errorMessage && (
        <div className={`${styles.callout} ${styles.calloutDanger}`} role="alert">
          <span>{errorMessage}</span>
        </div>
      )}

      <footer className={styles.stepFooter}>
        <button type="button" className={styles.secondaryBtn} onClick={onPrevStep}>
          <IconArrowLeft size={16} />
          <span>Kembali ke penyelidikan</span>
        </button>
        <button
          type="button"
          className={styles.primaryBtn}
          disabled={locked || saving}
          onClick={onNextStep}
        >
          <span>{saving ? 'Menyimpan checkpoint...' : 'Lanjut ke persetujuan'}</span>
          <IconArrowRight size={18} />
        </button>
      </footer>
    </div>
  );
}
