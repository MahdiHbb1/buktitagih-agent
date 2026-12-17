'use client';

import React from 'react';
import { IconCheck, IconHitlGate } from './BuktiIcons';
import styles from './CaseStepper.module.css';

export type WorkflowStep = 1 | 2 | 3 | 4;

interface CaseStepperProps {
  currentStep: WorkflowStep;
  maxReachableStep?: WorkflowStep;
  isExecuted?: boolean;
  onSelectStep?: (step: WorkflowStep) => void;
  compact?: boolean;
}

const STEPS: Array<{ step: WorkflowStep; label: string }> = [
  { step: 1, label: 'Bukti' },
  { step: 2, label: 'Selidik' },
  { step: 3, label: 'Periksa' },
  { step: 4, label: 'Setujui' },
];

export function CaseStepper({
  currentStep,
  maxReachableStep = currentStep,
  isExecuted = false,
  onSelectStep,
  compact = false,
}: CaseStepperProps) {
  const content = (
    <div className={styles.stepperGrid}>
      {STEPS.map(({ step, label }) => {
        const isDone = isExecuted ? true : step < currentStep;
        const isActive = !isExecuted && step === currentStep;
        const isLockedGate = step === 4 && !isActive && !isDone;
        const disabled = !onSelectStep || step > maxReachableStep;

        const circleClass = isDone
          ? styles.stepCircleDone
          : isActive
            ? styles.stepCircleActive
            : isLockedGate
              ? styles.stepCircleLock
              : styles.stepCircle;

        return (
          <button
            key={step}
            type="button"
            disabled={disabled}
            onClick={() => onSelectStep?.(step)}
            className={`${styles.stepBtn} ${isActive ? styles.stepBtnActive : ''}`}
            aria-current={isActive ? 'step' : undefined}
          >
            <span className={`${styles.stepCircle} ${circleClass}`}>
              {isDone ? (
                <IconCheck size={15} />
              ) : isLockedGate ? (
                <IconHitlGate size={14} />
              ) : (
                step
              )}
            </span>
            <span className={styles.stepLabel}>
              {compact ? `${step}. ${label}` : label}
            </span>
          </button>
        );
      })}
    </div>
  );

  if (compact) {
    return content;
  }

  return (
    <nav className={`${styles.stepperCard} noPrint`} aria-label="Tahapan penyusunan bukti">
      {content}
    </nav>
  );
}
