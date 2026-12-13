'use client';

import {
  IconAlert,
  IconArrowLeft,
  IconArrowRight,
  IconRedact,
  IconTimeline,
} from './BuktiIcons';
import { EntityItem, EvidenceAnalysis, TimelineFinding } from '../services/agentApi';
import styles from '../cases/[caseId]/workspace.module.css';

interface HitlVerificationPanelProps {
  analyses: EvidenceAnalysis[];
  timeline: TimelineFinding | null;
  editedEntities: Record<string, string>;
  redactedValues: string[];
  locked: boolean;
  onEditEntityValue: (key: string, nextValue: string) => void;
  onToggleRedaction: (value: string) => void;
  onPrevStep: () => void;
  onNextStep: () => void;
}

export function HitlVerificationPanel({
  analyses,
  timeline,
  editedEntities,
  redactedValues,
  locked,
  onEditEntityValue,
  onToggleRedaction,
  onPrevStep,
  onNextStep,
}: HitlVerificationPanelProps) {
  const flattenedEntities: Array<{ key: string; evidenceId: string; entity: EntityItem }> = [];
  for (const analysis of analyses) {
    analysis.entities.forEach((entity, idx) => {
      flattenedEntities.push({
        key: `${analysis.evidence_id}:${idx}:${entity.entity_type}`,
        evidenceId: analysis.evidence_id,
        entity,
      });
    });
  }

  return (
    <section className={styles.sheet} aria-labelledby="step2-heading">
      <header className={styles.sheetHeader}>
        <h2 id="step2-heading" className={styles.sheetTitle}>
          <IconTimeline size={22} />
          <span>Langkah 2: Verifikasi Fakta &amp; Sensor Data Pribadi</span>
        </h2>
        <p className={styles.sheetLead}>
          Periksa hasil pembacaan setiap bukti di bawah ini. Perbaiki teks yang salah baca dan
          pastikan informasi sensitif seperti NIK atau nama korban ditandai{' '}
          <span className="monoCode">[DISENSOR]</span> bila perlu.
        </p>
      </header>

      {timeline?.flooding_detected && (
        <div className={`${styles.callout} ${styles.statusDanger}`} role="status">
          <div className={styles.calloutRow}>
            <IconAlert size={18} />
            <span>
              Deteksi Lintas-Bukti (SPAM_FLOODING): {timeline.max_contacts_per_day} kontak dalam 1
              hari
            </span>
          </div>
          <span className={styles.mutedText} style={{ color: 'inherit' }}>
            Melampaui batas wajar 3 kali per hari sesuai POJK No. 22 Tahun 2023 Pasal 62 ayat (2)
            huruf d.
          </span>
        </div>
      )}

      {timeline && timeline.needs_human_verification_ids.length > 0 && (
        <div className={`${styles.callout} ${styles.statusCopper}`} role="status">
          <div className={styles.calloutRow}>
            <IconAlert size={18} />
            <span>
              Perlu Pengecekan Manusia ({timeline.needs_human_verification_ids.join(', ')})
            </span>
          </div>
          <span className={styles.mutedText} style={{ color: 'inherit' }}>
            Sebagian bukti memiliki tingkat keyakinan di bawah 75% atau buram. Pastikan data
            entitas pada tabel di bawah sudah benar sebelum lanjut menyetujui draf.
          </span>
        </div>
      )}

      <div className={styles.subSection}>
        <h3 className={styles.subTitle}>Ringkasan Temuan per Bukti ({analyses.length})</h3>
        {analyses.length === 0 ? (
          <p className={styles.mutedText}>Belum ada analisis bukti untuk diverifikasi.</p>
        ) : (
          <ul className={styles.hairlineList}>
            {analyses.map((item) => (
              <li key={item.evidence_id} className={styles.hairlineItem}>
                <div className={styles.itemTopRow}>
                  <strong className="monoCode">Bukti: {item.evidence_id}</strong>
                  <div className={styles.chipGroup}>
                    <span className={styles.badgeChip}>{item.category}</span>
                    <span className={styles.badgeChip}>Tingkat: {item.severity}</span>
                    <span
                      className={`${styles.badgeChip} tabularNums ${
                        item.needs_human_verification ? styles.statusCopper : styles.statusSuccess
                      }`}
                    >
                      Keyakinan: {item.confidence}%
                    </span>
                  </div>
                </div>
                <p className={styles.mutedText}>{item.reason}</p>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className={styles.subSection}>
        <h3 className={styles.subTitle}>
          <IconRedact size={18} />
          <span>Entitas Terdeteksi &amp; Kontrol Sensor Privasi ({flattenedEntities.length})</span>
        </h3>
        {flattenedEntities.length === 0 ? (
          <p className={styles.mutedText}>Tidak ada entitas yang diekstrak dari bukti.</p>
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.entityTable}>
              <thead>
                <tr>
                  <th>Bukti</th>
                  <th>Jenis Data</th>
                  <th>Nilai Entitas (Dapat Diedit)</th>
                  <th>Privasi</th>
                </tr>
              </thead>
              <tbody>
                {flattenedEntities.map(({ key, evidenceId, entity }, rowIdx) => {
                  const currentVal = editedEntities[key] ?? entity.entity_value;
                  const isRedacted = redactedValues.includes(currentVal);
                  const safeFieldId = `entity-${rowIdx}-${evidenceId}-${entity.entity_type}`.replace(
                    /[^a-zA-Z0-9_-]/g,
                    '_',
                  );
                  return (
                    <tr key={key}>
                      <td className="monoCode">{evidenceId}</td>
                      <td>{entity.entity_type}</td>
                      <td>
                        <input
                          id={`${safeFieldId}-value`}
                          name={`${safeFieldId}_value`}
                          type="text"
                          className={styles.inlineInput}
                          value={currentVal}
                          disabled={locked}
                          aria-label={`Edit nilai ${entity.entity_type} untuk ${evidenceId}`}
                          onChange={(e) => onEditEntityValue(key, e.target.value)}
                        />
                      </td>
                      <td>
                        <label
                          htmlFor={`${safeFieldId}-redact`}
                          className={styles.piiToggleLabel}
                        >
                          <input
                            id={`${safeFieldId}-redact`}
                            name={`${safeFieldId}_redact`}
                            type="checkbox"
                            className={styles.piiCheckbox}
                            checked={isRedacted}
                            disabled={locked}
                            onChange={() => onToggleRedaction(currentVal)}
                          />
                          <span
                            className={`${styles.piiStatusPill} ${
                              isRedacted ? styles.piiStatusRedacted : styles.piiStatusVisible
                            }`}
                          >
                            {isRedacted ? '[DISENSOR]' : 'Tampilkan'}
                          </span>
                        </label>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <footer className={styles.stepFooter}>
        <button type="button" className={styles.btnSecondary} onClick={onPrevStep}>
          <IconArrowLeft size={16} />
          <span>Kembali ke Hasil Analisis</span>
        </button>
        <button type="button" className={styles.btnPrimary} onClick={onNextStep}>
          <span>Konfirmasi &amp; Tinjau Draf Laporan</span>
          <IconArrowRight size={18} />
        </button>
      </footer>
    </section>
  );
}
