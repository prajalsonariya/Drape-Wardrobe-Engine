# Data Model — Drape Wardrobe Engine (`schemaVersion: 1`)

All entities are validated at runtime with **Zod** ([`src/core/domain/schemas.ts`](./src/core/domain/schemas.ts)).

## Shared Audit & Sync Metadata

Every mutable entity includes:

| Field | Type | Notes |
|---|---|---|
| `id` | `UUID v4` | Generated via `crypto.randomUUID()` |
| `createdAt` | `ISO-8601 UTC` | Immutable creation timestamp |
| `updatedAt` | `ISO-8601 UTC` | Updated on every write |
| `deletedAt` | `ISO-8601 UTC \| null` | Nullable soft-delete tombstone |
| `revision` | `integer >= 1` | Incremented on every write |
| `syncStatus` | `"local" \| "pending" \| "synced"` | Ready for future delta sync |

## Entities

### `Organization`
- `id`, `name`, `slug`, `branding: { displayTitle, accentHex? }`

### `UserProfile`
- `id`, `organizationId`, `username` (validated slug, unique per org), `displayName`
- `role`: `"owner" | "consultant" | "client"`
- `externalAuthId`: `string | null` (reserved for future auth provider; **no passwords/PINs**)
- `activeColorProfileId`: `UUID | null` (defaults to `null` — neutral mode)

### `GarmentItem`
- `id`, `organizationId`, `ownerUserId`
- `name`, `slot` (`outer | mid | base | tie | bottom | shoes`), `templateId`, `hex` (`#RRGGBB` uppercase)
- `status`: `"owned" | "wishlist"`
- `notes?`, `priceMinor: integer | null` (minor currency units, e.g., paise), `currency` (`"INR"` default)

### `Outfit`
- `id`, `organizationId`, `ownerUserId`, `name`
- Nullable garment UUID refs: `outerItemId`, `midItemId`, `baseItemId`, `tieItemId`, `bottomItemId`, `shoesItemId`
- `outerState` (`open | closed`), `baseTucked` (`boolean`), `soleTone` (`white | cream | gum | tonal`)

### `WearLog`
- `id`, `organizationId`, `ownerUserId`
- `outfitId: UUID | null`, `garmentItemIds: UUID[]`, `wornOnDate: YYYY-MM-DD`, `note?`

### `ColorProfile` *(decoupled, OFF by default)*
- `id`, `organizationId`, `ownerUserId`, `label`, `season`, `preferredHexes[]`, `avoidHexes[]`, `notes?`

### `BackupPayload` (`format: "wardrobe-backup"`)
- `schemaVersion`, `exportedAt`, `organization`, `profile`, `garments[]`, `outfits[]`, `wearLogs[]`, `colorProfiles[]`
- Validated via Zod + version check with preview confirmation before overwriting any data.
