# Drape Intelligence Specification (Pass 1 — Signal-vs-Noise Audit)

> **Status:** PASS 1 COMPLETE (Read-Only Spec). **Zero files inside `src/` have been modified.**
> **Source Audited:** *Drape Wardrobe Engine: Multidisciplinary Scientific and Behavioral Specification* (56 pp., T1–T4 evidence grading).
> **Runtime Guarantee:** 100% offline, deterministic TypeScript (`src/core/knowledge/` + `src/core/styling/`). Zero AI APIs at runtime.

---

## 1. Pruned & Accepted Rules

Only rules that are **(a)** Evidence Tier `T1`, `T2`, or `T3` AND **(b)** mathematically measurable from our garment, material, metal, occasion, persona, and `ColorProfile` fields are accepted.

- **Evidence Tier Mapping:**
  - `T1` → `evidenceTier: "physics"` (**12 rules** + foundational `ALG-01` dual-space rule)
  - `T2` → `evidenceTier: "empirical"` (**12 rules**)
  - `T3` → `evidenceTier: "heuristic"` (**10 rules**, with `CLT-01..03` grouped as the South Asian cultural rule family)
- **Color-Space Contract (`ALG-01`, `physics`):** Store coordinates and palette/axis envelopes in **Linear sRGB + OKLCH** (`L_OK ∈ [0,1]`, `C_OK ∈ [0,0.4]`, `H_OK ∈ [0°,360°]`); compute all pairwise perceptual distances (redundancy, near-match clash, palette proximity) using **CIEDE2000 (`ΔE00`)** on D65 CIELAB because raw Euclidean OKLab has higher discrimination error (COMBVD `STRESS = 47.35` vs. `29.13` for `ΔE00`).

### 1A. T1 — Optical & Thermal Physics (`evidenceTier: "physics"`, 12 rules)

| Rule ID | Domain | Trigger Formula / Threshold (OKLCH / CIELAB / `ΔE00`) | Scoring Adjustment / Action | Boundary Condition / Caveat |
|---|---|---|---|---|
| **OPT-01** | `colorOptics` | Face-Frame Zone (`≤15°` from eye center: `outer` collar/lapel, `base` top, `tie`) AND garment hue opposes profile `b*`/temperature envelope | `−12` to `−25 pts`; flag simultaneous chromatic shift | Peaks when garment-skin `ΔL* < 20` (Kirschmann's 4th Law); low-chroma neutrals (`C_OK < 0.025`) induce minimal shift |
| **OPT-02** | `colorOptics` | Below-Waist Zone (`>23°` from eye center: `bottom`, `shoes`, socks) violates undertone or near-face dark limit | `0 pts` optical deduction (exempt from face-frame penalty) | Applies strictly when separated from face; score only outfit harmony & formality |
| **OPT-03** | `colorOptics` | `oliveFlag === true` (`h*_skin ∈ 63°–72°`, `a* < 9.0`) AND face-frame garment is cool pastel / icy blue-violet (`L* > 78`, `H_OK ∈ 210°–300°`) | `−18 pts` sallow-induction penalty; suggest warm-neutral or deeper mid-value | Exception: consultant-verified high-chroma Cool/Bright Olive profiles may wear clear jewel shades |
| **OPT-04** | `colorOptics` | Torso contrast `ΔL*_torso` deviates `>20` units from user facial contrast target | `−8` to `−15 pts` contrast mismatch penalty; suggest adjusting base/outer lightness | Compute deep-skin (`L* < 35`) contrast using both `ΔL*` and Michelson contrast |
| **OPT-05** | `colorOptics` | Plain/zero-print garment (`pattern === "plain"`) near face with borderline undertone distance (`ΔE00` near palette edge) | Increase undertone strictness weight by `+15%` (gamut expansion) | Does not apply to high-frequency micro-checks/prints where spatial assimilation softens contrast |
| **OPT-06** | `colorOptics` | Color scan lacks physical Calibration Card OR reference patch clipped (`>10%` pixels `≥248` sRGB) | Withhold `"Exact Match"`; surface `METAMERISM_UNVERIFIED` / `REFERENCE_CLIPPED` in Buy Check | Ambient CCT presets reduce cast error but cannot restore missing LED spectral bands (low R9) |
| **SRF-01** | `surfaceAndMetals` | Daytime business/casual (`formality ≤ 4`, daylight) AND torso garment `fabricFinish ∈ {"satin", "gloss"}` | `−14 pts` daytime-glare penalty; recommend matte/low-luster weave | Exempt in `evening` / `festive_cultural` lighting where point light rewards sheen |
| **SRF-02** | `surfaceAndMetals` | Muted chroma (`maxC ≤ 0.14`) OR `oliveFlag === true` AND face-proximal metal finish is mirror-polished cool | `−6 pts` specular-clash penalty; favor brushed, satin, matte black, gunmetal, bronze | High-clarity profiles (Bright Winter/Spring, True Winter) receive `+4 pts` for polished hardware |
| **ANT-01** | `antiPsychology` | Adjacent non-suit garments (`suitSetId` mismatch/null) with `ΔE00 ∈ [2.0, 9.0]` AND `ΔL* < 12.0` (`ΔL_OK < 0.10`) AND (`ΔH_OK < 18°` OR both near-white `L* > 85`) | `−20 pts` (`UNCANNY_NEAR_MATCH` hard warning); recommend stepping `ΔL* ≥ 18` | Exempt if `ΔE00 < 2.0` (true visual match) or matching `suitSetId` |
| **ANT-02** | `antiPsychology` | Face-frame garment `C_OK > 0.18` (neon / hyper-saturated) AND occasion `≠ festive_cultural` | `−16 pts` (`GAZE_HIJACK` saliency alert); cap chroma to preserve eye-contact primacy | Exempt for high-visibility sportswear or explicit `stand_out` statement toggle |
| **ANT-03** | `antiPsychology` | Adjacent torso layers both `L* < 25` (`L_OK < 0.35`) AND `ΔL* < 12.0` AND identical smooth matte finish | `−10 pts` (`FLAT_DARK_VOID`); recommend contrasting weave relief or lifting base `L*` | Exempt in black-tie evening wear where satin lapels create specular separation |
| **CLT-04** | `culturalAndClimate` | `climateBias === "hot_humid"` (`>30°C`, `RH > 60%`) AND `!indoorAC` AND (`layerCount > 2` OR `fabricWeight === "heavy"`) | Hard-filter `−40 pts` thermal penalty; `+8 pts` breathability bonus for `light` linen/cotton/piqué/tropical wool | Penalty lifts when `indoorAC === true` |

### 1B. T2 — Replicated Empirical Psychology (`evidenceTier: "empirical"`, 12 rules)

| Rule ID | Domain | Trigger Formula / Threshold | Scoring Adjustment / Action | Boundary Condition / Caveat |
|---|---|---|---|---|
| **PSY-01** | `contextPsychology` | `occasion === "serious"` AND torso `C_OK > 0.11` | `−12 pts` arousal/distraction penalty; favor low-to-muted anchors (navy/charcoal) | Exception: explicit `roomIntent === "stand_out"` for creative/sales pitches |
| **PSY-02** | `contextPsychology` | `roomIntent === "warmth"` / client rapport AND dominant stark black (`L* < 15`) at `formality === 5` | `−8 pts` warmth-deficit penalty; soften with navy, espresso, or warm cream | Lower distance penalty in architecture, fashion, or creative client rooms |
| **PSY-03** | `contextPsychology` | Coordination extremes: all items `ΔH_OK < 12°, ΔL* < 15` (matchy-matchy) OR `≥3` unrelated high-chroma hues | `−10 pts` moderate-coordination penalty (Gray et al., 2014 inverted-U law) | Matched 2/3-piece suits sharing `suitSetId` exempt from uniform-hue penalty |
| **PSY-04** | `contextPsychology` | `roomIntent ∈ {"stand_out", "creative"}` in `friends` / creative networking room | Raise accent chroma ceiling to `C_OK ≤ 0.14`; `+6 pts` extraversion/openness bonus on 10–30% accent | Keep dominant 60% anchor grounded |
| **PSY-05** | `contextPsychology` | Intentional nonconformity (`redSneakersMode === true`: suit `F=5` + pristine minimal leather sneakers `F=2.5`) | Permit formality bridge **only** when `condition === "pristine"`, coherence is high, and not conservative interview | Backfires in conservative hiring interviews or when shoes look scuffed/careless |
| **PSY-06** | `contextPsychology` | `condition === "worn"` / faded garment used at `formality ≥ 4` | `−15 pts` thin-slicing competence penalty; prioritize crisp inventory | Based on Oh et al. (2020) rapid competence cues; fit/condition beat price tags |
| **WRR-01** | `wearerAndPersonas` | Daily `Dress Me` recommendation surface requested | Output strictly **1 Dominant Pick + 3 Structurally Distinct Alternatives** (`k = 4`) | Resolves Chernev et al. (2015) choice-overload moderators; manual browse remains open |
| **WRR-02** | `wearerAndPersonas` | `personaArchetype === "quiet_executive"` (or `perceivedAgeGoal === "slightly_mature"`) | `+0.5` formality offset, cap accent chroma at `0.75 × C_max`, favor collared/structured torso layers | Never exceed `+1.0` above room median (avoids overdressed friction) |
| **WRR-03** | `wearerAndPersonas` | `roomIntent === "focus"` AND occasion permits structured dress | `+6 pts` toward structured collar/jacket framing congruent with wearer's role | Strictly subjective framing — **never** claim IQ, attention, or Stroop boosts |
| **WRR-04** | `wearerAndPersonas` | Active `personaArchetype` (12 universal archetypes) | Apply deterministic parametric offsets (`deltaLOffset`, `chromaMultiplier`, `formalityOffset`, `structureBias`) | Consultant overrides in `occasionRules` supersede archetype defaults |
| **ANT-04** | `antiPsychology` | `\|F_outfit − F_room\| ≥ 2.0` | `−22 pts` (`SOCIAL_FRICTION_MISMATCH`); flag `"overdressed"` (`+2`) or `"underdressed"` (`−2`) | Optimal positive offset is `0` to `+1.0` tier above room median |
| **ANT-07** | `antiPsychology` | **Buy Check ONLY:** scanned in-store without Calibration Card OR from mannequin display | Surface `STORE_SPOTLIGHT_MIRAGE` & `MANNEQUIN_HALO_CHECK` reminder | **Never** trigger inside neutral `+ Add Piece` or `Library` |

### 1C. T3 — Tailoring, Proportion & Cultural Heuristics (`evidenceTier: "heuristic"`, 10 rules)

| Rule ID | Domain | Trigger Formula / Threshold | Scoring Adjustment / Action | Boundary Condition / Caveat |
|---|---|---|---|---|
| **SRF-03** | `surfaceAndMetals` | `tucked === true` AND (`waistcoat` enabled OR `hasBeltLoops === false` OR black-tie) | Suppress belt (`belt.enabled = false`) with concise tailoring tip | Applies to tailored menswear; untucked casual hides belt automatically |
| **SRF-04** | `surfaceAndMetals` | `tucked === true` AND leather/suede shoes AND (belt color family `≠` shoe color family OR sheen delta `> 1`) | `−12 pts` (`F ≥ 4`) or `−6 pts` (`F = 3`); align family & sheen (not exact hex) | Exempt for minimalist white leather sneakers (omit belt or match trousers) |
| **SRF-05** | `surfaceAndMetals` | Visible metal hardware temperature mismatch (`watch` vs. `belt` buckle) at `formality ≥ 4` | `−4 pts` micro-tip note | Wedding bands and matte leather straps exempt |
| **ANT-05** | `antiPsychology` | **Buy Check ONLY:** candidate within `ΔE00 ≤ 6.0` of an owned item in same slot | Flag `COMFORT_BIAS_REDUNDANCY` (strong warning at `ΔE00 ≤ 4.0`); name overlapping piece | Allow override if owned piece is marked `condition === "worn"` |
| **ANT-06** | `antiPsychology` | **Buy Check ONLY:** candidate unlocks `< 2` valid outfits (`score ≥ 70`) with owned closet | Flag `ORPHAN_PIECE_FALLACY`; identify missing companion slot | Exempt for standalone special-occasion sets (tuxedo, wedding sherwani) |
| **PRP-01** | `proportionsAndGestalt` | Socks visible AND `\|L*_socks − L*_trousers\| > 25` | `−8 pts` leg-line break penalty; recommend socks within `ΔL* ≤ 15` of trousers | Exempt for athletic/errand outfits (`F ≤ 2`) with shorts |
| **PRP-03** | `proportionsAndGestalt` | `faceShape` / `shoulderBuild` conflicts with `collarType` (e.g., round + wide cutaway) | Soft advisory `±6 pts` framing tip | Never blocks a valid formal suit if user owns only one dress shirt |
| **PRP-04** | `proportionsAndGestalt` | Zero-print outfit (`pattern === "plain"`) has `uniqueTextureCount < 2` AND `F < 5` | `−6 pts` flat-uniform penalty; `+6 pts` for `≥2` distinct tactile finishes | Exempt for matched formal worsted wool suits (`suitSetId` match) |
| **PRP-05** | `proportionsAndGestalt` | Visible outfit splits into `>2` competing high-chroma zones (`accentArea > 35%`) | `−8 pts` 60-30-10 hierarchy penalty; anchor `~60%` in core neutral | Exempt in `festive_cultural` contexts |
| **CLT-01..03** | `culturalAndClimate` | South Asian modifiers: **CLT-01** ritual white (`L*>92, C_OK<0.02`) or black (`L*<15`) → `−35 pts`; **CLT-02** wedding-guest bridal red (`H_OK 15–35°, C_OK>0.14`) → `−25 pts`; **CLT-03** festive chroma lift (`C_OK ≤ 0.17`) + controlled luster | Hard taboo gate / warning / festive ceiling boost | Relax black for sangeet/cocktail; relax white for kasavu/explicit invite codes; keep `OPT-01` active |

---

## 2. Explicitly Rejected & Deferred Content

### 2A. All 15 Excluded T4 Myths (`[T4: Myth/Exclude]`)

| Myth ID | Claim | 1-Line Empirical Reason for Exclusion |
|---|---|---|
| **MYTH-01** | Wrist vein test determines undertone | Perceived vein color reflects scattering, depth, oxygenation, and melanin — not facial undertone (Kienle et al., 1996). |
| **MYTH-02** | Clothing boosts selective attention or IQ | Lab-coat Stroop effect failed preregistered direct replication (Burns et al., 2019). |
| **MYTH-03** | Baker-Miller Pink calms aggression / weakens muscles | Controlled prison and lab studies repeatedly failed to replicate (Genschow et al., 2014). |
| **MYTH-04** | Red guarantees competitive wins or strong romance | Combat-sport win rates vanished in 1996–2020 Olympic/UFC data; romance effects shrank to `d = 0.13–0.26`. |
| **MYTH-05** | Rigid 1-to-1 color horoscopes ("blue = trust") | Saturation, lightness, typicality, and cultural context override hue names (Wilms & Oberfeld, 2018; Jonauskaite et al., 2020). |
| **MYTH-06** | Horizontal stripes make you look wider | Inverted by psychophysics: horizontal stripes yield a mild thinning effect (Helmholtz illusion, Koutsoumpis et al., 2021). |
| **MYTH-07** | Black uniforms drive sports aggression / imply guilt | Failed replication across expanded sports archives and 3D avatar guilt tests (Goldschmied et al., 2026). |
| **MYTH-08** | Brief green exposure boosts creativity | Early priming claims lack robust independent replication. |
| **MYTH-09** | Red reliably impairs cognitive performance | Meta-analysis of 67 effects (Gnambs, 2020) found only weak, limited evidence insufficient for penalties. |
| **MYTH-10** | Willpower / decision fatigue is a finite fuel tank | Multi-lab replications found near-zero ego depletion (`d = 0.04–0.06`); solve choice-overload moderators instead. |
| **MYTH-11** | Strict 4-season analysis is a clinical diagnosis | Applied consulting framework atop Munsell axes; 4 buckets misclassify olive, neutral, and deep-melanin skins. |
| **MYTH-12** | Tan/deep skin automatically equals warm undertone | Fitzpatrick measures UV response, not colorimetric hue; deep skins span both warm and cool `h*`. |
| **MYTH-13** | Facial redness/flushing proves cool undertone | Surface capillary perfusion raises `a*` independently of underlying melanin/carotenoid hue. |
| **MYTH-14** | Kibbe body types / somatotypes are validated laws | Lack peer-reviewed validation; replaced with measurable contour/neck/shoulder geometry. |
| **MYTH-15** | Warm seasons can never wear black shoes / exact-hex belt match | Chromatic induction decays beyond `10°` from the face; leather needs family + sheen alignment, not hex identity. |

### 2B. Deferred Non-Measurable / Missing-Data Rules (Excluded from v2 Scoring)

| Rule ID | Reason Deferred |
|---|---|
| **PRP-02** (Tie width vs. lapel width in cm) | Current `GarmentItem` templates do not store physical `tieWidthCm` / `lapelWidthCm` measurements; defer until optional tailoring specs exist. |
| **SRF-06** (Eyewear visual weight penalty) | No eyewear inventory slot exists yet in the 2.5D engine; keep out of scoring to avoid phantom warnings. |
| **PRP-06** (Leg-ratio tuck enforcement) | Requires explicit user `build: "shorter_legs"` intake field and can clash with boxy tees; keep tucked state strictly user/rule-controlled. |

---

## 3. Minimal Additive Schema Additions (Backward-Compatible)

All new fields are **optional with safe defaults** so existing `schemaVersion: 1` saved closets migrate with zero breakage. When `ColorProfile.isEnabled === false`, `+ Add Piece` and `Library` emit **zero** warnings.

### `GarmentItem` (additive optional fields)
| Field | Type | Default | Used By |
|---|---|---|---|
| `fabricFinish` | `"matte" \| "textured" \| "satin" \| "gloss"` | `"matte"` | `SRF-01`, `ANT-03`, `PRP-04` |
| `fabricWeight` | `"light" \| "medium" \| "heavy"` | `"medium"` | `CLT-04` |
| `pattern` | `"plain" \| "micro_check" \| "striped" \| "graphic"` | `"plain"` | `OPT-05`, `PRP-04` |
| `collarType` | `"crew" \| "v_neck" \| "point" \| "spread" \| "button_down" \| "mandarin" \| "polo" \| "lapel" \| "none"` | `"none"` | `PRP-03`, `WRR-02` |
| `hardwareMetal` | `"matte_black" \| "gunmetal" \| "bronze" \| "brushed_gold" \| "gold" \| "brass" \| "silver" \| "none"` | `"none"` | `SRF-02`, `SRF-05` |
| `condition` | `"pristine" \| "good" \| "worn"` | `"good"` | `PSY-05`, `PSY-06`, `ANT-05` |

### `ColorProfileV2` (additive optional fields)
| Field | Type | Default | Used By |
|---|---|---|---|
| `oliveFlag` | `boolean` | `false` | `OPT-03`, `SRF-02` |
| `personaArchetype` | 12-archetype enum (e.g., `"quiet_executive"`, `"warm_founder"`, `"minimalist_precision"`, `"creative_strategist"`, `"relaxed_pragmatist"`, …) | `"balanced_classic"` | `WRR-02`, `WRR-04` |
| `culturalContext` | `"global_minimalist" \| "western_corporate" \| "south_asian"` | `"global_minimalist"` | `CLT-01..03` |
| `climateBias` | `"mild" \| "hot_humid" \| "cold"` | `"mild"` | `CLT-04` |
| `faceShape` | `"oval" \| "round" \| "oblong" \| "square" \| "unspecified"` | `"unspecified"` | `PRP-03` |
| `overrideNotes` | `{ belowWaistBlackAllowed?: boolean; forceAllowIds?: string[] }` | `{}` | Precedence Level 1 |

---

## 4. Conflict-Resolution Precedence Hierarchy (6 Levels)

Strictly highest priority to lowest — lower levels may **never** override higher levels:

1. **Level 1 — Explicit Consultant / User Hard Override:** In-person draping entries (`hardAvoids`, `belowWaistBlackAllowed`, `forceAllowIds`, `consultantNotes`).
2. **Level 2 — Hard Veto / Unwearable Constraints:** User-vetoed combos, severe thermal heat-trap (`CLT-04`), and high-friction mourning/ritual taboos (`CLT-01`).
3. **Level 3 — T1 Optical & Simultaneous-Contrast Physics (Face-Zone `≤15°`):** `OPT-01..06`, `SRF-01..02`, `ANT-01..03`.
4. **Level 4 — Cultural / Climate / Occasion Formality Guardrails:** `ANT-04` (`|F_outfit − F_room| ≤ 1`), `CLT-02..03`.
5. **Level 5 — T2 Context Psychology, Room Intent & Persona Archetypes:** `PSY-01..06`, `WRR-01..04`, `ANT-07`.
6. **Level 6 — T3 Tailoring / 60-30-10 / Micro-Texture & Rotation Optimization:** `SRF-03..05`, `PRP-01..05`, `ANT-05..06`, wear-log rotation.

---

## 5. Calibrated Explainability Lexicon (`explainability.kb.ts`)

Every user-facing sentence matches its Evidence Tier:

- **T1 (`physics`) — Direct physical phrasing:** *"reduces harsh glare under your jawline"*, *"keeps a clean 36-point lightness step"*, *"avoids an uncanny near-match clash at ΔE00 = 3.0"*, *"keeps airflow higher in humid heat"*.
- **T2 (`empirical`) — Calibrated probabilistic phrasing:** *"tends to read as composed and approachable"*, *"commonly signals competence without formal distance"*, *"often supports a structured, focused role feel"*.
- **T3 (`heuristic`) — Tailoring & craft phrasing:** *"creates a cleaner vertical leg line"*, *"balances collar scale with your face contour"*, *"pairs matte suede over jersey cotton for depth without prints"*.
- **Banned Phrases (Zero Tolerance):** *"scientifically proves"*, *"guarantees you will command the room"*, *"subconsciously forces trust"*, *"boosts your IQ/attention"*, *"universally makes you look taller/richer"*.
