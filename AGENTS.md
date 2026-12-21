# AGENTS.md — Drape Wardrobe Engine (Top-Level Rules)

These are **non-negotiable, permanent rules** for any agent or contributor working in this repository.

## 1. GitHub & Deployment Rules
- **NEVER run `git push` (or push to GitHub / any remote) unless the user explicitly asks to push.**
- Keep changes local on the dev server (`http://localhost:3040`) until the user reviews and explicitly instructs pushing.
- Never commit secrets, `.env` files, or large unused binary assets (`public/models/` is ignored).

## 2. Port & Environment Reservation
- **NEVER use port `3000`** (reserved exclusively for Opal Flow / Rupali Flow).
- Always run this app on port **`3040`**.

## 3. Zero-AI / Local-First Core
- **Zero AI APIs** and **zero paid external runtime SDKs**.
- All color science, calibration, WebGL2 rendering, outfit scoring, and buy checks run deterministically on the user's device.

## 4. Neutral Onboarding Guarantee
- When `ColorProfile.isEnabled === false`, **`+ Add Piece`** and **`Library`** remain **100% neutral** — zero unsolicited color warnings, seasonal ratings, or style judgments.

## 5. UI & Visual Discipline
- **Matte minimalist UI only** — no glossy highlights, no glowing borders, no light bleed onto buttons or cards.
- Follow `DESIGN_SYSTEM.md` (no yellow/amber/gold UI chrome).
- Keep the earlier 4-tab `/legacy` route parked and untouched unless explicitly requested.

## 6. Verification Before Reporting
- Always run `npx tsc --noEmit` and `npx vitest run` after edits inside `src/`.
- Do **not** run `git push` as part of verification.
