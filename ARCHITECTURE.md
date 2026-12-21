# Architecture — Drape Wardrobe Engine

Drape is structured with strict **ports & adapters** boundaries so it runs today in zero-cost, zero-password **Local Session Mode** while staying plug-and-play for future multi-tenant Supabase/Postgres cloud sync.

## Layer Map

```text
src/
  core/
    domain/           Pure entities, Zod schemas, Result<T, AppError>, logger, invariants
    ports/            Repository interfaces (every query requires TenantScope) + AuthSessionPort
    services/         Application use cases (profiles, wardrobe CRUD, backup/import/reset)
  infrastructure/
    container.ts      Composition root selecting NEXT_PUBLIC_STORAGE_DRIVER ("local")
    storage/local/    IndexedDB KV driver (localStorage fallback), migrations, scoped repos
    storage/remote/   Contract README for future Supabase/Postgres adapters (unwired)
  config/             Declarative asset template registry & app constants
  store/              Zustand reactive client cache + ephemeral UI state (no direct DB APIs)
  webgl/              Pure client-side 2.5D fabric relighting WebGL2 engine
  components/studio/  UI components + ErrorBoundary + Settings -> Account & Data
```

## Key Architectural Decisions (ADRs)

- **ADR-001 — Zero Passwords in Local Mode:** No passwords, PINs, or fake client-side hashing exist anywhere. `UserProfile` reserves `externalAuthId: string | null` solely for future Supabase Auth / OIDC adapters.
- **ADR-002 — Explicit Tenant Scope Everywhere:** Every read, write, and soft-delete method on `GarmentRepository`, `OutfitRepository`, `WearLogRepository`, and `ColorProfileRepository` requires `scope: { organizationId, userId }`, mirroring future Postgres RLS policies.
- **ADR-003 — Neutral Library by Default:** `ColorProfile` is decoupled and `activeColorProfileId` defaults to `null`. Neither `+ Add Piece` nor `Library` emits seasonal scores or color warnings.
- **ADR-004 — IndexedDB + `localStorage` Fallback:** `IndexedDbKvDriver` handles large local libraries safely and falls back transparently to `localStorage` in restricted browsing modes. All reads/writes pass through Zod validation and forward-only `migrations.ts`.
- **ADR-005 — Soft Deletes & Sync Metadata:** Mutable records carry `createdAt`, `updatedAt`, `deletedAt`, `revision`, and `syncStatus` to make future multi-device delta sync deterministic.

## Swapping Local → Remote (Supabase / Postgres)

1. Provision tables matching [`DATA_MODEL.md`](./DATA_MODEL.md) with RLS enabled.
2. Implement `RepositoryBundle` inside `src/infrastructure/storage/remote/`.
3. Set `NEXT_PUBLIC_STORAGE_DRIVER=supabase` in `.env` and return the remote bundle in `src/infrastructure/container.ts`.
4. **No UI, Zustand, or domain service rewrites needed.**

## Parked Legacy Code

The earlier Three.js `/legacy` route (`src/app/legacy/page.tsx`, `src/components/ui/*`, `src/components/three/*`, `src/store/useWardrobeStore.ts`, `public/models/*`) and v1 files (`src/lib/storage.ts`, `src/data/seedData.ts`) remain parked and untouched pending explicit cleanup confirmation.
