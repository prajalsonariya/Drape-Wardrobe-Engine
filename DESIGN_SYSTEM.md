# WARDROBE — MONOCHROME OBSIDIAN DESIGN SYSTEM & UI CONSTITUTION

> **MANDATORY UI LAW FOR ALL ENGINEERS & AI AGENTS**: Every screen, modal, card, and component in this project must strictly adhere to this specification. Never use default AI-dashboard colors, neon borders, yellow/amber tones, or explanatory text paragraphs.

---

## 1. Brand Philosophy: Quiet Luxury & Spatial Poka-Yoke

The visual identity is **Monochrome Obsidian**: deep matte charcoal surfaces (`#0e0e0e` to `#1a1a1a`), whisper-quiet `1px` hairline borders (`rgba(255, 255, 255, 0.08)`), and crisp pure-white (`#ffffff` / `#e6e6e6`) interactive contrast.

Keeping the entire chrome strictly monochrome ensures that the **actual 3D garments and calibrated fabric colors** remain the undisputed visual hero on every screen.

Simplicity is achieved through **geometry, contrast, and progressive disclosure**—never through instructional sentences or multi-colored buttons.

---

## 2. Canonical Color Tokens (Strict Monochrome)

| Token | Hex / Value | Usage |
| :--- | :--- | :--- |
| `--background` | `#111111` | App canvas background |
| `--surface-container-lowest` | `#0e0e0e` | Recessed inputs, inner wells, segmented control track |
| `--surface-container` | `#1a1a1a` | Primary cards, modals, panels |
| `--surface-container-low` | `#1c1b1b` | Subtle secondary wells |
| `--surface-container-high` | `#2a2a2a` | Hover states, subtle badges |
| `--primary` | `#ffffff` / `#e6e6e6` | Primary buttons, active segment pills, primary headlines |
| `--on-primary` | `#111111` / `#000000` | Text/icons inside primary white buttons |
| `--on-surface` | `#e6e6e6` | Primary body and data text |
| `--on-surface-variant` | `#8c8c8c` | Muted labels (`text-[#8c8c8c]`) |
| `--border-hairline` | `rgba(255, 255, 255, 0.08)` | Standard container and input borders (`border-white/10` or `border-white/[0.08]`) |

### Strict Color Restraint Law
1. **ABSOLUTE BAN ON YELLOW / AMBER / GOLD**: **NEVER** use yellow, amber, or gold (`amber-*`, `yellow-*`, `#fbbf24`, `#f59e0b`, `#eab308`, golden gradients, or amber badges/text/borders) **ANYWHERE** in the app — not on buttons, not on badges, not on alerts, not on calibration dots, not on icons. Use cool monochrome (`white`, `#e6e6e6`, `#8c8c8c`), crisp indigo/steel (`indigo-400`), sky (`sky-400`), emerald (`emerald-400`), violet (`violet-400`), or crimson/rose (`rose-400`) only as micro-accents where semantic status is required.
2. **BANNED on Buttons & Containers**: Never use emerald green, sky blue, purple, yellow/amber, or rose red as primary button fills, banner backgrounds, or thick container borders.
3. **Primary & Active States Are Always White-on-Black**:
   - Active tabs, selected occasions/moods, active toggles, and primary CTAs (`WEAR`, `SAVE`, `SCAN`, `SHUFFLE`, `OPEN`) must **always** use `bg-white text-black font-bold` (or `bg-[#e6e6e6] text-[#111111]`).
4. **Unselected / Secondary States**:
   - `bg-[#0e0e0e]` or `bg-transparent` with `border border-white/10 text-[#8c8c8c] hover:text-white hover:border-white/25`.
5. **Disabled States (Silent Poka-Yoke)**:
   - `bg-white/[0.06] text-white/25 border border-white/5 cursor-not-allowed`.
   - Do not add colored warning banners explaining why a button is disabled; the muted monochrome contrast communicates it silently.
6. **Where Color Is Permitted (Micro-Accents & Garments Only)**:
   - The 3D garment renders themselves and their calibrated color swatches (`w-3 h-3 rounded-full`).
   - Tiny `6px` status indicator dots (`w-1.5 h-1.5 rounded-full`) or subtle semantic text (`rose-400` for hard rule warnings, `emerald-400` for high-score micro-dots).

---

## 3. Typography & The Zero-Sentence Law

- **Font Family**: `Geist`, `-apple-system`, `BlinkMacSystemFont`, sans-serif. Monospace (`Geist Mono`) for scores, hex codes, counts, and dates.
- **Section Labels**: `10px` (`text-[10px]`), `font-bold`, `uppercase`, `tracking-widest` (`0.1em`), `text-[#8c8c8c]`.
- **The 2-Word Label Rule**:
  - Labels and buttons must be **1 to 3 words maximum**:
    - Correct: `STUDIO`, `STYLE ME`, `VAULT`, `PLANNER`, `SHUFFLE`, `LAYER`, `SWAP TEE`, `LOVE`, `VETO`, `WEAR`, `SCAN`, `+ ADD`, `CALIBRATE`, `USE`, `SAVE`, `OPEN`.
    - Banned: Long instructional button copy or verbose multi-clause UI labels.
- **Zero Helper Paragraphs**: Never render explanatory `<p>` tags under section headers or inside operational modals. If an action is self-evident from its label, zero subtext is allowed.

---

## 4. Component Architecture Standards

1. **Modals**:
   - Container: `bg-[#1a1a1a] border border-white/10 rounded-2xl p-6 shadow-2xl max-w-md w-full`.
   - Header: Clean title (`text-base font-bold uppercase tracking-widest text-white`) + minimal close `X` icon button.
   - Optional actions stay collapsed as compact `11px` hairline pills (`bg-[#0e0e0e] border border-white/10 text-[#8c8c8c] hover:text-white px-3 py-1.5 rounded-lg`) until clicked.
2. **Segmented Toggles**:
   - Track: `bg-[#0e0e0e] p-1 rounded-xl border border-white/[0.08] grid`.
   - Active Pill: `bg-white text-black font-bold rounded-lg py-2 text-xs uppercase tracking-widest`.
   - Inactive Pill: `text-[#8c8c8c] hover:text-white font-bold rounded-lg py-2 text-xs uppercase tracking-widest`.
3. **Cards & Surfaces**:
   - Primary Surface: `bg-[#1a1a1a] border border-white/[0.08] rounded-xl p-4`.
   - Recessed Wells / Inputs: `bg-[#0e0e0e] border border-white/10 rounded-lg`.
   - Hover / Subtle Badges: `bg-[#2a2a2a] text-[#e6e6e6]`.
