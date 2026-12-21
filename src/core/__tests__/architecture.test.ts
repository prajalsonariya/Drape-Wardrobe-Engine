import { describe, expect, it } from "vitest";
import { MemoryKvDriver } from "@/infrastructure/storage/local/kvDriver";
import { createAppServices } from "@/infrastructure/container";
import {
  LOCAL_DB_STORAGE_KEY,
  createLocalRepositories,
} from "@/infrastructure/storage/local/localRepositories";
import {
  migrateAndValidateDatabase,
} from "@/infrastructure/storage/local/migrations";
import { SCHEMA_VERSION } from "@/core/domain/schemas";
import {
  majorToMinor,
  minorToMajor,
  validateUsername,
} from "@/core/domain/invariants";

describe("Wardrobe B2B SaaS Foundation", () => {
  it("(a) validates usernames, money minor units, and rejects corrupt stored JSON", async () => {
    expect(validateUsername("prajal_01").success).toBe(true);
    expect(validateUsername("bad user!").success).toBe(false);
    expect(validateUsername("a").success).toBe(false);

    expect(majorToMinor(2499.5)).toBe(249950);
    expect(minorToMajor(249950)).toBe(2499.5);
    expect(majorToMinor(undefined)).toBeNull();

    const driver = new MemoryKvDriver();
    await driver.set(LOCAL_DB_STORAGE_KEY, "{not valid json!!!");
    const repos = createLocalRepositories(driver);
    const res = await repos.profiles.listAll();
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.code).toBe("CORRUPT_DATA");
    }
  });

  it("(b) runs versioned schema migrations and rejects newer incompatible versions", () => {
    const migRes = migrateAndValidateDatabase(
      {
        legacyNote: "from v0",
      },
      {
        0: () => ({
          schemaVersion: SCHEMA_VERSION,
          organizations: [],
          profiles: [],
          garments: [],
          outfits: [],
          wearLogs: [],
          colorProfiles: [],
          session: null,
        }),
      }
    );
    expect(migRes.ok).toBe(true);
    if (migRes.ok) {
      expect(migRes.value.migrated).toBe(true);
      expect(migRes.value.db.schemaVersion).toBe(SCHEMA_VERSION);
    }

    const futureRes = migrateAndValidateDatabase({
      schemaVersion: SCHEMA_VERSION + 5,
    });
    expect(futureRes.ok).toBe(false);
    if (!futureRes.ok) {
      expect(futureRes.error.code).toBe("SCHEMA_VERSION_MISMATCH");
    }
  });

  it("(c) enforces strict tenant/user isolation between two local profiles", async () => {
    const services = createAppServices(new MemoryKvDriver());

    const aliceRes = await services.profiles.createLocalProfile({
      username: "alice",
      displayName: "Alice",
      organizationName: "Studio A",
    });
    expect(aliceRes.ok).toBe(true);
    if (!aliceRes.ok) return;

    const bobRes = await services.profiles.createLocalProfile({
      username: "bob",
      displayName: "Bob",
      organizationName: "Studio B",
    });
    expect(bobRes.ok).toBe(true);
    if (!bobRes.ok) return;

    const scopeA = {
      organizationId: aliceRes.value.organization.id,
      userId: aliceRes.value.profile.id,
    };
    const scopeB = {
      organizationId: bobRes.value.organization.id,
      userId: bobRes.value.profile.id,
    };

    const gA = await services.wardrobe.addGarment(scopeA, {
      name: "Espresso Tee",
      slot: "base",
      templateId: "tshirt_default",
      hex: "#4a3326",
      status: "owned",
      priceMajor: 1299,
    });
    expect(gA.ok).toBe(true);
    if (!gA.ok) return;

    // Newly created Profile B starts genuinely empty and cannot see Profile A's garments
    const listB = await services.wardrobe.listGarments(scopeB);
    expect(listB.ok).toBe(true);
    if (listB.ok) expect(listB.value).toHaveLength(0);

    // Cross-scope upsert attempt is rejected
    const spoofRes = await services.repos.garments.upsert(scopeB, gA.value);
    expect(spoofRes.ok).toBe(false);
    if (!spoofRes.ok) {
      expect(spoofRes.error.code).toBe("UNAUTHORIZED_SCOPE");
    }

    // Duplicate username in same workspace is rejected
    const dupRes = await services.profiles.createLocalProfile({
      username: "alice",
      organizationId: scopeA.organizationId,
    });
    expect(dupRes.ok).toBe(false);
    if (!dupRes.ok) {
      expect(dupRes.error.code).toBe("DUPLICATE_USERNAME");
    }
  });

  it("(d) filters soft-deleted records by default while preserving audit history", async () => {
    const services = createAppServices(new MemoryKvDriver());
    const prof = await services.profiles.createLocalProfile({
      username: "tester",
    });
    expect(prof.ok).toBe(true);
    if (!prof.ok) return;

    const scope = {
      organizationId: prof.value.organization.id,
      userId: prof.value.profile.id,
    };

    const itemRes = await services.wardrobe.addGarment(scope, {
      name: "Navy Blazer",
      slot: "outer",
      templateId: "suit_blazer",
      hex: "#1C2638",
      status: "owned",
    });
    expect(itemRes.ok).toBe(true);
    if (!itemRes.ok) return;

    const delRes = await services.wardrobe.deleteGarment(scope, itemRes.value.id);
    expect(delRes.ok).toBe(true);

    const activeList = await services.wardrobe.listGarments(scope);
    expect(activeList.ok).toBe(true);
    if (activeList.ok) expect(activeList.value).toHaveLength(0);

    const allList = await services.repos.garments.list(scope, {
      includeDeleted: true,
    });
    expect(allList.ok).toBe(true);
    if (allList.ok) {
      expect(allList.value).toHaveLength(1);
      expect(allList.value[0].deletedAt).not.toBeNull();
      expect(allList.value[0].revision).toBe(2);
    }
  });

  it("(e) round-trips backup export -> wipe -> import and rejects corrupt backups", async () => {
    const services = createAppServices(new MemoryKvDriver());
    const prof = await services.profiles.createLocalProfile({
      username: "prajal",
      displayName: "Prajal",
      organizationName: "Personal Closet",
    });
    expect(prof.ok).toBe(true);
    if (!prof.ok) return;

    const scope = {
      organizationId: prof.value.organization.id,
      userId: prof.value.profile.id,
    };

    const garment = await services.wardrobe.addGarment(scope, {
      name: "Burgundy Chinos",
      slot: "bottom",
      templateId: "chinos_default",
      hex: "#5C222E",
      status: "owned",
      priceMajor: 2999,
    });
    expect(garment.ok).toBe(true);
    if (!garment.ok) return;

    await services.wardrobe.saveOutfit(scope, {
      name: "Evening Smart",
      outerItemId: null,
      outerState: "open",
      midItemId: null,
      baseItemId: null,
      baseTucked: false,
      tieItemId: null,
      bottomItemId: garment.value.id,
      shoesItemId: null,
      soleTone: "cream",
    });

    const exportRes = await services.backup.exportJson(scope);
    expect(exportRes.ok).toBe(true);
    if (!exportRes.ok) return;

    // Wipe entire workspace
    const resetRes = await services.backup.resetWorkspace();
    expect(resetRes.ok).toBe(true);
    const afterWipe = await services.profiles.getSnapshot();
    expect(afterWipe.ok).toBe(true);
    if (afterWipe.ok) expect(afterWipe.value.profiles).toHaveLength(0);

    // Reject corrupt backup
    const badRes = services.backup.parseAndPreview('{"format":"wrong"}');
    expect(badRes.ok).toBe(false);
    if (!badRes.ok) expect(badRes.error.code).toBe("CORRUPT_BACKUP");

    // Validate & re-import real backup
    const previewRes = services.backup.parseAndPreview(exportRes.value);
    expect(previewRes.ok).toBe(true);
    if (!previewRes.ok) return;
    expect(previewRes.value.counts.garments).toBe(1);
    expect(previewRes.value.counts.outfits).toBe(1);

    const importRes = await services.backup.applyImport(
      previewRes.value.payload,
      "replace_scope"
    );
    expect(importRes.ok).toBe(true);

    const restored = await services.wardrobe.loadScopeState(scope);
    expect(restored.ok).toBe(true);
    if (restored.ok) {
      expect(restored.value.garments).toHaveLength(1);
      expect(restored.value.garments[0].priceMinor).toBe(299900);
      expect(restored.value.outfits).toHaveLength(1);
    }
  });
});
