# BuktiTagih AI v2 — Design System & Brand Direction (`DESIGN.md`)

## 1. Visual World & Editorial Identity
- **Aesthetic World:** *Modern Legal Press* (Light-first Warm Archival Vellum `#FAF9F6`) with *Nocturnal Chambers* Dark Mode (`#0B0F17`), modeled on editorial legal journals and consumer-protection case dockets.
- **Core Goal:** Immediate calm, effortless readability, zero AI-template clutter (no nested card stacks, no 4px colored left accent bars, no kickers above headings, no glowing borders).
- **Voice Rules:** Calm, authoritative Indonesian; zero em-dashes (`—`) in UI copy; zero marketing buzzwords; only verified OJK 2025 consumer complaint data cited verbatim (`21.886 pengaduan sektor fintech dari 56.620 pengaduan konsumen sepanjang 2025`).

## 2. Typography Stack (Self-Hosted `@fontsource-variable`)
Zero external Google Fonts runtime network dependency during CI or production builds:
- **Display / Headings (`--font-display`):** `Source Serif 4 Variable`, Georgia, serif (`text-wrap: balance`, `-0.02em` tracking).
- **Body / UI Controls (`--font-sans`):** `Public Sans Variable`, system-ui, sans-serif (`text-wrap: pretty`, `1.6` line height).
- **Forensic Identifiers (`--font-mono`):** `JetBrains Mono Variable`, ui-monospace (`tabular-nums`, reserved strictly for SHA-256 hashes, timestamps, `[DISENSOR]` tokens, and HTTP receipts).

## 3. Verified Color Palette (WCAG AA Checked via `contrast-check.py`)
### Light Mode (`[data-theme="light"]`, default)
| Token | Hex | Role | Contrast Verified |
|---|---|---|---|
| `--bg-canvas` | `#FAF9F6` | Warm archival vellum ground | — |
| `--bg-surface` | `#FFFFFF` | Elevated workspace & intake sheets | — |
| `--bg-subtle` | `#F2F0EB` | Segmented tracks, table headers, stepper rail | — |
| `--text-primary` | `#0F172A` | Primary ink | `16.96:1` on canvas |
| `--text-secondary` | `#475569` | Labels & secondary metadata | `7.20:1` on canvas |
| `--brand-primary` | `#102A43` | Authoritative Deep Navy CTAs & brand primary | `14.64:1` white-on-navy |
| `--accent-copper` | `#92400E` | Burnished Seal Amber for HITL & Co-Pilot accents | `6.37:1` on `#FEF3C7` |
| `--danger-ink` | `#B91C1C` | Illegal / threat violation indicators | `5.91:1` on `#FEF2F2` |
| `--success-ink` | `#166534` | Verified / executed status confirmation | `6.81:1` on `#F0FDF4` |

### Dark Mode (`[data-theme="dark"]`)
| Token | Hex | Role | Contrast Verified |
|---|---|---|---|
| `--bg-canvas` | `#0B0F17` | Nocturnal obsidian slate canvas | — |
| `--bg-surface` | `#121824` | Elevated workspace cards | — |
| `--bg-subtle` | `#1A2232` | Stepper rail & segmented tracks | — |
| `--text-primary` | `#F8FAFC` | Crisp light ink | `18.33:1` on canvas |
| `--text-secondary` | `#B0BECF` | Secondary metadata & descriptions | `9.40:1` on surface |
| `--brand-primary` | `#2563EB` | Interactive primary action blue | `5.17:1` white-on-blue |
| `--link-accent` | `#93C5FD` | Links & inline accents | `9.85:1` on surface |
| `--accent-copper` | `#FBBF24` | Amber HITL highlight | `9.62:1` on `#29200E` |

## 4. Custom Brand Mark & Uniform Iconography
- **Logo ("Monogram B + Amber Seal"):** [`public/logo-buktitagih.svg`](public/logo-buktitagih.svg), [`public/favicon.svg`](public/favicon.svg), and [`app/components/BrandLogo.tsx`](app/components/BrandLogo.tsx). Audited at **100/100** (`svg_audit.py`), 25 anchors, `evenodd` architectural counters + concentric radial notch framing a Burnished Amber seal (`r=24`), verified visually at 256px, 64px, 32px, and 16px.
- **UI Icon Set (`app/components/BuktiIcons.tsx`):** Crisp `lucide-react` strokes uniformly calibrated at `strokeWidth={1.75}` with `flexShrink: 0`.

## 5. UX Architecture
- **Landing (`/`):** Editorial 2-column above-the-fold layout combining value proposition, plain-Indonesian 3-step journey, and anonymous intake sheet (`collapsible` optional settings), plus a full-width below-the-fold 2-card 1-click simulation section.
- **Workspace (`/cases/[caseId]`):** Focused 3-Step Horizontal Stepper (`1. Hasil Analisis & Pasal` -> `2. Periksa Fakta & Privasi` -> `3. Tinjau Draf & Kirim`), keeping only one cognitive job on screen per step while preserving full auditability and persistent reload hydration.
