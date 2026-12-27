import {
  CurrencyCode,
  GarmentItem,
  GarmentSlotDomain,
  OuterStateDomain,
  Outfit,
  OwnershipStatus,
  SoleToneDomain,
  StylingPreference,
  TenantScope,
  WearLog,
} from "@/core/domain/schemas";
import {
  createAuditMeta,
  majorToMinor,
  newUuid,
  touchAuditMeta,
} from "@/core/domain/invariants";
import { Result, err, ok } from "@/core/domain/result";
import { RepositoryBundle } from "@/core/ports/repositories";

export interface AddGarmentInput {
  id?: string;
  name: string;
  slot: GarmentSlotDomain;
  templateId: string;
  hex: string;
  status: OwnershipStatus;
  notes?: string;
  priceMajor?: number;
  currency?: CurrencyCode;
  stylingPreference?: StylingPreference;
}

export interface SaveOutfitInput {
  id?: string;
  name: string;
  outerItemId: string | null;
  outerState: OuterStateDomain;
  midItemId: string | null;
  baseItemId: string | null;
  baseTucked: boolean;
  tieItemId: string | null;
  bottomItemId: string | null;
  shoesItemId: string | null;
  soleTone: SoleToneDomain;
}

export function createWardrobeService(
  repos: RepositoryBundle,
  validTemplateIds?: ReadonlySet<string>
) {
  return {
    async listGarments(scope: TenantScope): Promise<Result<GarmentItem[]>> {
      return repos.garments.list(scope);
    },

    async addGarment(
      scope: TenantScope,
      input: AddGarmentInput
    ): Promise<Result<GarmentItem>> {
      if (validTemplateIds && !validTemplateIds.has(input.templateId)) {
        return err(
          "MISSING_TEMPLATE",
          `Unknown garment template "${input.templateId}"`
        );
      }

      const item: GarmentItem = {
        id: input.id ?? newUuid(),
        organizationId: scope.organizationId,
        ownerUserId: scope.userId,
        name: input.name.trim(),
        slot: input.slot,
        templateId: input.templateId,
        hex: input.hex.toUpperCase(),
        status: input.status,
        notes: input.notes?.trim() || undefined,
        priceMinor: majorToMinor(input.priceMajor),
        currency: input.currency ?? "INR",
        stylingPreference: input.stylingPreference,
        ...createAuditMeta(),
      };

      return repos.garments.upsert(scope, item);
    },

    async updateGarment(
      scope: TenantScope,
      id: string,
      patch: Partial<
        Pick<
          GarmentItem,
          | "name"
          | "hex"
          | "status"
          | "notes"
          | "templateId"
          | "priceMinor"
          | "currency"
          | "stylingPreference"
        >
      >
    ): Promise<Result<GarmentItem>> {
      const existingRes = await repos.garments.getById(scope, id);
      if (!existingRes.ok) return existingRes;
      if (!existingRes.value) {
        return err("NOT_FOUND", "Garment not found in active profile");
      }

      if (
        patch.templateId &&
        validTemplateIds &&
        !validTemplateIds.has(patch.templateId)
      ) {
        return err(
          "MISSING_TEMPLATE",
          `Unknown garment template "${patch.templateId}"`
        );
      }

      const next: GarmentItem = {
        ...existingRes.value,
        ...patch,
        hex: patch.hex ? patch.hex.toUpperCase() : existingRes.value.hex,
        ...touchAuditMeta(existingRes.value),
      };
      return repos.garments.upsert(scope, next);
    },

    async deleteGarment(
      scope: TenantScope,
      id: string
    ): Promise<Result<void>> {
      return repos.garments.softDelete(scope, id);
    },

    async listOutfits(scope: TenantScope): Promise<Result<Outfit[]>> {
      return repos.outfits.list(scope);
    },

    async saveOutfit(
      scope: TenantScope,
      input: SaveOutfitInput
    ): Promise<Result<Outfit>> {
      const outfit: Outfit = {
        id: input.id ?? newUuid(),
        organizationId: scope.organizationId,
        ownerUserId: scope.userId,
        name: input.name.trim(),
        outerItemId: input.outerItemId,
        outerState: input.outerState,
        midItemId: input.midItemId,
        baseItemId: input.baseItemId,
        baseTucked: input.baseTucked,
        tieItemId: input.tieItemId,
        bottomItemId: input.bottomItemId,
        shoesItemId: input.shoesItemId,
        soleTone: input.soleTone,
        ...createAuditMeta(),
      };
      return repos.outfits.upsert(scope, outfit);
    },

    async deleteOutfit(scope: TenantScope, id: string): Promise<Result<void>> {
      return repos.outfits.softDelete(scope, id);
    },

    async listWearLogs(scope: TenantScope): Promise<Result<WearLog[]>> {
      return repos.wearLogs.list(scope);
    },

    async logWear(
      scope: TenantScope,
      input: {
        outfitId: string | null;
        garmentItemIds: string[];
        wornOnDate: string;
        note?: string;
      }
    ): Promise<Result<WearLog>> {
      const log: WearLog = {
        id: newUuid(),
        organizationId: scope.organizationId,
        ownerUserId: scope.userId,
        outfitId: input.outfitId,
        garmentItemIds: input.garmentItemIds,
        wornOnDate: input.wornOnDate,
        note: input.note?.trim() || undefined,
        ...createAuditMeta(),
      };
      return repos.wearLogs.upsert(scope, log);
    },

    async loadScopeState(scope: TenantScope) {
      const [garmentsRes, outfitsRes, wearLogsRes] = await Promise.all([
        repos.garments.list(scope),
        repos.outfits.list(scope),
        repos.wearLogs.list(scope),
      ]);
      if (!garmentsRes.ok) return garmentsRes;
      if (!outfitsRes.ok) return outfitsRes;
      if (!wearLogsRes.ok) return wearLogsRes;
      return ok({
        garments: garmentsRes.value,
        outfits: outfitsRes.value,
        wearLogs: wearLogsRes.value,
      });
    },
  };
}
