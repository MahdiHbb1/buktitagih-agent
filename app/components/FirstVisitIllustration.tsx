import styles from './FirstVisitGuide.module.css';

const guideSteps = [
  [
    ['Mulai tanpa akun', 'Ruang pribadi Anda'],
    ['Pilih bukti penting', 'Foto, pesan, atau berkas'],
    ['Jaga data pribadi', 'Periksa sebelum dibagikan'],
    ['Anda pegang kendali', 'Lanjut hanya jika setuju'],
  ],
  [
    ['Pilih 3–10 berkas', 'Foto atau dokumen'],
    ['Pilih bukti relevan', 'Percakapan dan panggilan'],
    ['Pastikan terbaca', 'Unggah foto yang jelas'],
    ['Simpan berurutan', 'Bukti tersimpan di sesi'],
  ],
  [
    ['Susun urutan waktu', 'Mulai dari kejadian awal'],
    ['Periksa fakta utama', 'Cocokkan dengan bukti'],
    ['Baca rangkuman', 'Pastikan ceritanya tepat'],
    ['Koreksi bila perlu', 'Anda yang menentukan'],
  ],
  [
    ['Tinjau data pribadi', 'Pastikan sudah terlindungi'],
    ['Periksa isi laporan', 'Ubah jika belum tepat'],
    ['Setujui sebelum lanjut', 'Tidak dikirim otomatis'],
    ['Pilih kanal resmi', 'Kirim sendiri dengan sadar'],
  ],
] as const;

interface FirstVisitIllustrationProps {
  slideIndex: number;
}

export function FirstVisitIllustration({ slideIndex }: FirstVisitIllustrationProps) {
  const steps = guideSteps[slideIndex] ?? guideSteps[0];

  return (
    <svg
      className={styles.illustration}
      viewBox="40 10 520 430"
      role="img"
      aria-label={`Checklist panduan: ${steps.map((step) => step[0]).join(', ')}`}
      xmlns="http://www.w3.org/2000/svg"
    >
      <g transform="rotate(14 456 297)">
        <rect className={styles.calendarBoard} x="378" y="194" width="176" height="206" rx="15" />
        <path className={styles.calendarTop} d="M378 210a16 16 0 0 1 16-16h144a16 16 0 0 1 16 16v37H378z" />
        <path className={styles.calendarRing} d="M414 204v28m48-28v28m48-28v28" />
        <path className={styles.calendarGrid} d="M400 264h132M400 308h132M400 352h132M444 250v132m44-132v132m44-132v132" />
        <path className={styles.calendarMark} d="m410 278 18 18m0-18-18 18m70 26 18 18m0-18-18 18" />
      </g>

      <path className={styles.pencilBody} d="m78 282 23-14 139 139-23 23z" />
      <path className={styles.pencilHighlight} d="m88 276 9-5 139 139-9 6z" />
      <path className={styles.pencilTip} d="m217 430 23 4-4-23z" />
      <path className={styles.pencilEraser} d="m78 282-13-14a14 14 0 0 1 20-20l16 15z" />

      <g transform="rotate(6 313 236)">
        <rect className={styles.boardShadow} x="166" y="76" width="326" height="338" rx="15" />
        <rect className={styles.boardFrame} x="158" y="65" width="326" height="338" rx="15" />
        <rect className={styles.paper} x="174" y="82" width="294" height="304" rx="7" />
        <path className={styles.clip} d="M276 69V45a37 37 0 0 1 74 0v24h31a15 15 0 0 1 15 15H246a15 15 0 0 1 15-15z" />
        <circle className={styles.clipHole} cx="313" cy="42" r="9" />

        <rect className={styles.checkBox} x="201" y="129" width="35" height="35" rx="6" />
        <path className={styles.checkMark} d="m209 146 8 8 15-17" />
        <text className={styles.paperText} x="254" y="142">{steps[0][0]}</text>
        <text className={styles.paperSubtext} x="254" y="157">{steps[0][1]}</text>

        <rect className={styles.checkBox} x="201" y="196" width="35" height="35" rx="6" />
        <path className={styles.checkMark} d="m209 213 8 8 15-17" />
        <text className={styles.paperText} x="254" y="209">{steps[1][0]}</text>
        <text className={styles.paperSubtext} x="254" y="224">{steps[1][1]}</text>

        <rect className={styles.checkBoxMuted} x="201" y="263" width="35" height="35" rx="6" />
        <text className={styles.paperText} x="254" y="276">{steps[2][0]}</text>
        <text className={styles.paperSubtext} x="254" y="291">{steps[2][1]}</text>

        <rect className={styles.checkBoxMuted} x="201" y="330" width="35" height="35" rx="6" />
        <text className={styles.paperText} x="254" y="343">{steps[3][0]}</text>
        <text className={styles.paperSubtext} x="254" y="358">{steps[3][1]}</text>
      </g>

      <g>
        <circle className={styles.clockRim} cx="145" cy="146" r="68" />
        <circle className={styles.clockFace} cx="145" cy="146" r="58" />
        <path className={styles.clockTicks} d="M145 98v9m0 78v9m-48-48h9m78 0h9m-81-34 6 7m55 55 6 7m0-69-6 7m-55 55-6 7" />
        <path className={styles.clockHands} d="M145 146 145 113m0 33 29 13" />
        <circle className={styles.clockPin} cx="145" cy="146" r="4" />
      </g>
    </svg>
  );
}
