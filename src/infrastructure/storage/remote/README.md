# Remote Storage Adapter Contract (Future Supabase / Postgres)

This folder is intentionally **unwired** in Local Session Mode so the app runs with zero paid SDKs, zero backend secrets, and zero runtime API calls.

## Swapping to Supabase / Postgres Later

1. Install `@supabase/supabase-js` only when ready to deploy cloud sync.
2. Implement `RepositoryBundle` from [`src/core/ports/repositories.ts`](../../../core/ports/repositories.ts):
   - `AuthSessionPort` -> `supabase.auth.getSession()` / `onAuthStateChange()`
   - `OrganizationRepository` -> `public.organizations`
   - `ProfileRepository` -> `public.user_profiles` (`external_auth_id = auth.uid()`)
   - `GarmentRepository` -> `public.garments`
   - `OutfitRepository` -> `public.outfits`
   - `WearLogRepository` -> `public.wear_logs`
   - `ColorProfileRepository` -> `public.color_profiles`
   - `BackupRepository` -> reuse client-side `exportScope` / `importBackup`
3. Update `src/infrastructure/container.ts` to return the remote bundle when `NEXT_PUBLIC_STORAGE_DRIVER === "supabase"`.
4. **Zero UI or domain service changes required.**

## Target Postgres RLS Pattern

Every owned table carries `organization_id UUID NOT NULL` and `owner_user_id UUID NOT NULL`, plus `created_at`, `updated_at`, `deleted_at`, `revision`, and `sync_status`:

```sql
ALTER TABLE garments ENABLE ROW LEVEL SECURITY;

CREATE POLICY garments_owner_isolation ON garments
  USING (
    owner_user_id IN (
      SELECT id FROM user_profiles WHERE external_auth_id = auth.uid()::text
    )
    AND deleted_at IS NULL
  );
```
