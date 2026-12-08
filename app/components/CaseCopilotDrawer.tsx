'use client';

import { useEffect, useState } from 'react';
import { IconClose, IconCopilot } from './BuktiIcons';
import { askCopilot, CopilotResponse } from '../services/agentApi';
import styles from '../cases/[caseId]/workspace.module.css';

interface ChatMessage {
  role: 'user' | 'copilot';
  text: string;
}

interface CaseCopilotDrawerProps {
  open: boolean;
  caseId: string;
  onClose: () => void;
  onDraftUpdated: (res: CopilotResponse) => void;
}

const QUICK_PROMPTS = [
  'Tambahkan catatan bahwa penagih menghubungi di luar jam wajar (malam hari).',
  'Jelaskan pasal regulasi apa saja yang dilanggar pada kasus ini.',
  'Persingkat kronologi agar siap disalin ke formulir APPK OJK.',
];

export function CaseCopilotDrawer({
  open,
  caseId,
  onClose,
  onDraftUpdated,
}: CaseCopilotDrawerProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'copilot',
      text: 'Saya Case Co-Pilot. Anda bisa menanyakan pasal pelanggaran pada kasus ini atau meminta revisi nada maupun isi draf sebelum menyetujui pengiriman.',
    },
  ]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const sendMessage = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || sending) return;
    setErrorMsg('');
    setInput('');
    setMessages((prev) => [...prev, { role: 'user', text: trimmed }]);
    setSending(true);
    try {
      const res = await askCopilot(caseId, trimmed);
      setMessages((prev) => [...prev, { role: 'copilot', text: res.reply }]);
      onDraftUpdated(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menghubungi Case Co-Pilot.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      className={styles.drawerBackdrop}
      role="dialog"
      aria-modal="true"
      aria-labelledby="copilot-drawer-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={styles.drawerPanel}>
        <div className={styles.drawerHeader}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <IconCopilot size={20} />
            <h2 id="copilot-drawer-title" style={{ fontSize: '1.05rem', fontWeight: 600 }}>
              Case Co-Pilot
            </h2>
          </div>
          <button
            type="button"
            className={styles.closeBtn}
            onClick={onClose}
            aria-label="Tutup panel Case Co-Pilot"
          >
            <IconClose size={18} />
          </button>
        </div>

        <div className={styles.drawerBody}>
          {messages.map((msg, idx) => (
            <div
              key={idx}
              className={`${styles.msgBubble} ${
                msg.role === 'user' ? styles.msgUser : styles.msgCopilot
              }`}
            >
              {msg.text}
            </div>
          ))}
          {sending && (
            <div className={`${styles.msgBubble} ${styles.msgCopilot}`} role="status">
              Menyusun jawaban dan memeriksa draf...
            </div>
          )}
          {errorMsg && (
            <div className={`${styles.callout} ${styles.statusDanger}`} role="alert">
              {errorMsg}
            </div>
          )}
        </div>

        <div className={styles.drawerFooter}>
          <div className={styles.quickChips}>
            {QUICK_PROMPTS.map((q) => (
              <button
                key={q}
                type="button"
                className={styles.chipBtn}
                disabled={sending}
                onClick={() => void sendMessage(q)}
              >
                {q}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage(input);
            }}
            style={{ display: 'flex', gap: '8px' }}
          >
            <input
              id="copilot-message-input"
              name="copilot_message"
              type="text"
              className={styles.textInput}
              placeholder="Minta revisi draf atau tanyakan pasal..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              aria-label="Pesan untuk Case Co-Pilot"
            />
            <button
              type="submit"
              className={styles.btnPrimary}
              disabled={sending || !input.trim()}
            >
              Kirim
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
