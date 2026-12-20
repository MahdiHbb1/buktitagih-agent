# BuktiTagih AI v2.2: Design System & Brand Direction (`DESIGN.md`)

## 1. Visual World & Precision Legal-Forensics Identity
- **Aesthetic World:** *Precision Dark Legal-Forensics* (`#070A10` default canvas with `#0D121C` elevated surface and `rgba(255, 255, 255, 0.08)` hairline borders) alongside optional *Clean Daylight Paper* Light Mode (`#F8F9FB` canvas, `#FFFFFF` sheet), inspired by Linear precision grids and Harvey AI legal authority.
- **Core Goal:** Demonstrate working forensic AI-to-law proof directly in the first viewport (*App-in-Hero*), maintain calm authority without generic SaaS templates, and keep every human gate explicit.
- **Voice Rules:** Calm, direct Indonesian; zero em dashes (`\u2014`) or en dashes (`\u2013`) in UI copy; zero marketing buzzwords; only verified OJK 2025 consumer complaint data cited verbatim (`21.886 pengaduan sektor fintech dari 56.620 pengaduan konsumen sepanjang 2025`).

## 2. Typography Stack (Self-Hosted `@fontsource-variable`)
Zero external runtime font network dependency during CI or production builds:
- **Display & UI Headings (`--font-display`):** `Public Sans Variable`, system-ui, sans-serif (`text-wrap: balance`, `-0.035em` display tracking, `-0.025em` section headings).
- **Body / Controls (`--font-sans`):** `Public Sans Variable`, system-ui, sans-serif (`text-wrap: pretty`, `1.6` line height).
- **Forensic Identifiers (`--font-mono`):** `JetBrains Mono Variable`, ui-monospace (`tabular-nums`, strictly for SHA-256 hashes, timestamps, `[DISENSOR]` tokens, legal article codes, and HTTP receipts).

## 3. Verified Color Palette (WCAG AA Checked via `contrast-check.py`)
### Dark Mode (`[data-theme="dark"]`, default)
| Token | Hex / Value | Role | Contrast Verified |
|---|---|---|---|
| `--bg-canvas` | `#070A10` | Deep obsidian canvas | Base dark surface |
| `--bg-surface` | `#0D121C` | Elevated workbench frames & bento tiles | Elevated layer |
| `--bg-subtle` | `#131A28` | Window chrome headers & interactive inspector | Subtle layer |
| `--text-primary` | `#F4F6FA` | Primary ink | `18.31:1` on canvas |
| `--text-secondary` | `#9AA8BE` | Secondary labels & metadata | `8.23:1` on canvas / `7.78:1` on surface |
| `--brand-primary` | `#2563EB` | Interactive primary action blue | `5.17:1` white-on-blue |
| `--link-accent` | `#60A5FA` | Interactive links & focus highlights | `7.37:1` on surface |
| `--accent-copper` | `#FDE68A` | Amber HITL & PII seal highlight | `13.56:1` on `#261B0A` |
| `--danger-ink` | `#FECACA` | Threat / illegal OJK violation highlight | `12.13:1` on `#2A1216` |
| `--success-ink` | `#86EFAC` | Verified / zero-leak status highlight | `12.01:1` on `#0C2117` |

### Light Mode (`[data-theme="light"]`)
| Token | Hex / Value | Role | Contrast Verified |
|---|---|---|---|
| `--bg-canvas` | `#F8F9FB` | Cool archival daylight canvas | Base light surface |
| `--bg-surface` | `#FFFFFF` | Paper dossier & intake cards | Elevated layer |
| `--bg-subtle` | `#F1F3F7` | Window chrome headers & secondary segments | Subtle layer |
| `--text-primary` | `#0F172A` | Primary ink | `16.95:1` on canvas |
| `--text-secondary` | `#475569` | Secondary labels & metadata | `7.19:1` on canvas |
| `--brand-primary` | `#102A43` | Authoritative Deep Navy primary CTA | `14.64:1` white-on-navy |
| `--accent-copper` | `#92400E` | Burnished Seal Amber for HITL accents | `6.37:1` on `#FEF3C7` |

## 4. Custom Brand Mark & Uniform Iconography
- **Logo ("Shield Check + Amber Dot"):** [`public/icons/icon-512.png`](public/icons/icon-512.png), [`public/icons/icon-192.png`](public/icons/icon-192.png), [`public/icons/maskable-512.png`](public/icons/maskable-512.png), [`public/icons/apple-touch-icon.png`](public/icons/apple-touch-icon.png), and [`app/components/BrandLogo.tsx`](app/components/BrandLogo.tsx). BrandLogo renders the new icon + theme-aware wordmark; all PWA/favicon metadata points at the new PNG set.
- **UI Icon Set (`app/components/BuktiIcons.tsx`):** Uniform `lucide-react` strokes calibrated at `strokeWidth={1.75}` with `flexShrink: 0`.

## 5. UX Architecture
- **Landing (`/`):**
  1. Compact sticky hairline navigation bar with section anchors, `ThemeToggle`, and primary `Mulai Kasus` jump CTA.
  2. **Hero + App-in-Hero (`ForensicHeroStage`):** Subtle `1px` architectural grid backdrop, sharp display hook, inline trust strip, and a 3-column interactive workbench showing live evidence (`WhatsApp threat` vs `Flooding call log`), clickable 6-tool agent trace inspector, and high-contrast white paper dossier with live `[DISENSOR]` toggle.
  3. **Asymmetric Architecture Bento (`ForensicArchitectureBento`):** 12-column grid displaying OJK 2025 proportion bar (`21.886 / 56.620`), 2-gate HTTP 409 human approval proof, interactive 4-tab Hybrid RAG corpus (`POJK 22/2023`, `UU PDP 27/2022`, `UU ITE 1/2024`, `SEOJK 19/2023`), and deterministic fuzzy OJK router.
  4. **Split Intake Console:** Left 7 cols anonymous SHA-256 dropzone + optional preferences; right 5 cols 1-click judge scenarios.
- **Workspace (`/cases/[caseId]`):** Focused 3-Step Horizontal Stepper (`1. Hasil Analisis & Pasal` -> `2. Periksa Fakta & Privasi` -> `3. Tinjau Draf & Kirim`), keeping one cognitive job per step while preserving full auditability and persistent reload hydration.
