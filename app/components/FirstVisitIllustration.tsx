import styles from './FirstVisitGuide.module.css';

interface FirstVisitIllustrationProps {
  slideIndex: number;
}

export function FirstVisitIllustration({ slideIndex }: FirstVisitIllustrationProps) {
  const visualLabels = [
    'Checklist awal dan kendali pengguna',
    'Kumpulan foto dan berkas bukti',
    'Urutan kejadian yang tersambung',
    'Pemeriksaan data pribadi dan persetujuan',
  ];

  return (
    <svg
      className={styles.illustration}
      viewBox="40 10 520 430"
      role="img"
      aria-label={visualLabels[slideIndex] ?? visualLabels[0]}
      xmlns="http://www.w3.org/2000/svg"
    >
      {slideIndex === 0 && <WelcomeVisual />}
      {slideIndex === 1 && <UploadVisual />}
      {slideIndex === 2 && <TimelineVisual />}
      {slideIndex === 3 && <PrivacyVisual />}
    </svg>
  );
}

function WelcomeVisual() {
  return (
    <>
      <g transform="rotate(14 456 297)">
        <rect className={styles.calendarBoard} x="378" y="194" width="176" height="206" rx="15" />
        <path className={styles.calendarTop} d="M378 210a16 16 0 0 1 16-16h144a16 16 0 0 1 16 16v37H378z" />
        <path className={styles.calendarRing} d="M414 204v28m48-28v28m48-28v28" />
        <path className={styles.calendarGrid} d="M400 264h132M400 308h132M400 352h132M444 250v132m44-132v132m44-132v132" />
        <path className={styles.calendarMark} d="m410 278 18 18m0-18-18 18m70 26 18 18m0-18-18 18" />
      </g>
      <g transform="rotate(6 313 236)">
        <rect className={styles.boardShadow} x="166" y="76" width="326" height="338" rx="15" />
        <rect className={styles.boardFrame} x="158" y="65" width="326" height="338" rx="15" />
        <rect className={styles.paper} x="174" y="82" width="294" height="304" rx="7" />
        <path className={styles.clip} d="M276 69V45a37 37 0 0 1 74 0v24h31a15 15 0 0 1 15 15H246a15 15 0 0 1 15-15z" />
        <circle className={styles.clipHole} cx="313" cy="42" r="9" />
        <WelcomeRow y={144} title="Mulai tanpa akun" subtitle="Ruang pribadi Anda" checked />
        <WelcomeRow y={211} title="Pilih bukti penting" subtitle="Foto, pesan, atau berkas" checked />
        <WelcomeRow y={278} title="Jaga data pribadi" subtitle="Periksa sebelum dibagikan" />
        <WelcomeRow y={345} title="Anda pegang kendali" subtitle="Lanjut hanya jika setuju" />
      </g>
      <g>
        <circle className={styles.clockRim} cx="145" cy="146" r="68" />
        <circle className={styles.clockFace} cx="145" cy="146" r="58" />
        <path className={styles.clockTicks} d="M145 98v9m0 78v9m-48-48h9m78 0h9m-81-34 6 7m55 55 6 7m0-69-6 7m-55 55-6 7" />
        <path className={styles.clockHands} d="M145 146 145 113m0 33 29 13" />
        <circle className={styles.clockPin} cx="145" cy="146" r="4" />
      </g>
    </>
  );
}

function WelcomeRow({ y, title, subtitle, checked = false }: { y: number; title: string; subtitle: string; checked?: boolean }) {
  return (
    <g>
      <rect className={checked ? styles.checkBox : styles.checkBoxMuted} x="201" y={y - 15} width="35" height="35" rx="6" />
      {checked && <path className={styles.checkMark} d={`m209 ${y + 2} 8 8 15-17`} />}
      <text className={styles.paperText} x="254" y={y - 2}>{title}</text>
      <text className={styles.paperSubtext} x="254" y={y + 13}>{subtitle}</text>
    </g>
  );
}

function UploadVisual() {
  return (
    <>
      <circle className={styles.uploadHalo} cx="318" cy="222" r="188" />
      <g transform="rotate(-8 245 238)">
        <rect className={styles.photoFrame} x="112" y="154" width="178" height="164" rx="18" />
        <rect className={styles.photoSky} x="128" y="170" width="146" height="102" rx="10" />
        <path className={styles.photoChat} d="M145 208h58v31h-58zm19 31-12 14 29-14" />
        <circle className={styles.photoCheck} cx="256" cy="178" r="18" />
        <path className={styles.checkMark} d="m247 178 7 7 13-16" />
      </g>
      <g transform="rotate(5 356 230)">
        <rect className={styles.photoFrame} x="238" y="116" width="208" height="202" rx="18" />
        <rect className={styles.photoSky} x="256" y="134" width="172" height="122" rx="10" />
        <path className={styles.photoChat} d="M278 172h112v38H278zm74 38 21 17-7-17" />
        <path className={styles.photoDocument} d="M278 279h128M278 294h92" />
        <circle className={styles.photoCheck} cx="416" cy="142" r="19" />
        <path className={styles.checkMark} d="m407 142 7 7 14-17" />
      </g>
      <g transform="rotate(-3 422 354)">
        <rect className={styles.photoFrame} x="337" y="318" width="156" height="96" rx="14" />
        <rect className={styles.photoSky} x="351" y="332" width="128" height="68" rx="8" />
        <path className={styles.photoDocument} d="M365 354h98M365 368h76M365 382h54" />
      </g>
      <g className={styles.carouselDots}>
        <circle cx="302" cy="423" r="5" className={styles.dotActive} />
        <circle cx="320" cy="423" r="5" />
        <circle cx="338" cy="423" r="5" />
      </g>
      <g transform="translate(85 345)">
        <rect className={styles.uploadBadge} x="0" y="0" width="178" height="58" rx="29" />
        <path className={styles.uploadArrow} d="M30 40V20m0 0-10 10m10-10 10 10" />
        <text className={styles.uploadBadgeText} x="58" y="25">3 berkas dipilih</text>
        <text className={styles.uploadBadgeSub} x="58" y="42">Siap diunggah</text>
      </g>
    </>
  );
}

function TimelineVisual() {
  return (
    <>
      <path className={styles.timelineThread} d="M160 348C238 328 238 214 318 194S398 118 454 90" />
      <g transform="rotate(-5 158 348)">
        <rect className={styles.photoFrame} x="82" y="300" width="176" height="124" rx="16" />
        <rect className={styles.photoSky} x="96" y="314" width="148" height="82" rx="9" />
        <path className={styles.photoChat} d="M112 334h72v29h-72zm48 29-12 11 25-11" />
        <circle className={styles.timelineNode} cx="251" cy="348" r="12" />
        <text className={styles.timelineNumber} x="251" y="353">1</text>
      </g>
      <g transform="rotate(2 314 220)">
        <rect className={styles.photoFrame} x="238" y="166" width="176" height="124" rx="16" />
        <rect className={styles.photoSky} x="252" y="180" width="148" height="82" rx="9" />
        <path className={styles.photoDocument} d="M268 202h116M268 218h92M268 234h62" />
        <circle className={styles.timelineNode} cx="426" cy="220" r="12" />
        <text className={styles.timelineNumber} x="426" y="225">2</text>
      </g>
      <g transform="rotate(-3 451 112)">
        <rect className={styles.photoFrame} x="374" y="58" width="176" height="124" rx="16" />
        <rect className={styles.photoSky} x="388" y="72" width="148" height="82" rx="9" />
        <path className={styles.photoChat} d="M404 93h96v36h-96zm70 36 18 13-5-13" />
        <circle className={styles.timelineNode} cx="362" cy="112" r="12" />
        <text className={styles.timelineNumber} x="362" y="117">3</text>
      </g>
      <g transform="translate(132 82)">
        <rect className={styles.timelineBadge} x="0" y="0" width="232" height="50" rx="25" />
        <text className={styles.timelineBadgeText} x="116" y="31" textAnchor="middle">Urutan kejadian terbentuk</text>
      </g>
    </>
  );
}

function PrivacyVisual() {
  return (
    <>
      <circle className={styles.uploadHalo} cx="318" cy="220" r="188" />
      <g transform="rotate(-3 300 232)">
        <rect className={styles.privacyPanel} x="168" y="78" width="288" height="316" rx="22" />
        <path className={styles.shieldOuter} d="M312 104c36 22 70 24 90 24v70c0 72-38 120-90 146-52-26-90-74-90-146v-70c20 0 54-2 90-24z" />
        <path className={styles.shieldInner} d="M312 132c25 14 48 17 66 18v48c0 54-28 91-66 112-38-21-66-58-66-112v-48c18-1 41-4 66-18z" />
        <path className={styles.shieldCheck} d="m278 222 24 24 49-58" />
        <rect className={styles.privacyRow} x="202" y="312" width="220" height="54" rx="14" />
        <circle className={styles.privacyEye} cx="222" cy="339" r="10" />
        <path className={styles.privacyEyeMark} d="m216 339 4 4 8-9" />
        <text className={styles.privacyText} x="242" y="335">Data pribadi dilindungi</text>
        <text className={styles.privacySubtext} x="242" y="352">Tinjau sebelum melanjutkan</text>
      </g>
      <g transform="translate(96 292)">
        <rect className={styles.approvalBadge} x="0" y="0" width="148" height="68" rx="34" />
        <circle className={styles.approvalDot} cx="34" cy="34" r="16" />
        <path className={styles.checkMark} d="m26 34 6 6 11-13" />
        <text className={styles.approvalText} x="58" y="31">Anda setuju</text>
        <text className={styles.approvalSubtext} x="58" y="47">Kontrol Anda</text>
      </g>
    </>
  );
}
