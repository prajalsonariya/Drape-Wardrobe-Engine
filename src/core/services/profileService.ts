import {
  Organization,
  Session,
  UserProfile,
  UserRole,
} from "@/core/domain/schemas";
import {
  createAuditMeta,
  newUuid,
  normalizeUsername,
  nowIsoUtc,
  touchAuditMeta,
  validateUsername,
} from "@/core/domain/invariants";
import { Result, err, ok } from "@/core/domain/result";
import { RepositoryBundle } from "@/core/ports/repositories";

export interface LocalAccountSnapshot {
  session: Session | null;
  activeOrganization: Organization | null;
  activeProfile: UserProfile | null;
  profiles: UserProfile[];
  organizations: Organization[];
}

export interface CreateLocalProfileInput {
  username: string;
  displayName?: string;
  organizationName?: string;
  organizationId?: string;
  role?: UserRole;
}

export function createProfileService(repos: RepositoryBundle) {
  return {
    async getSnapshot(): Promise<Result<LocalAccountSnapshot>> {
      const [sessionRes, orgsRes, profilesRes] = await Promise.all([
        repos.session.getSession(),
        repos.organizations.listAll(),
        repos.profiles.listAll(),
      ]);
      if (!sessionRes.ok) return sessionRes;
      if (!orgsRes.ok) return orgsRes;
      if (!profilesRes.ok) return profilesRes;

      const session = sessionRes.value;
      const activeProfile = session
        ? profilesRes.value.find((p) => p.id === session.userId) ?? null
        : null;
      const activeOrganization = session
        ? orgsRes.value.find((o) => o.id === session.organizationId) ?? null
        : null;

      return ok({
        session,
        activeOrganization,
        activeProfile,
        profiles: profilesRes.value,
        organizations: orgsRes.value,
      });
    },

    /**
     * Zero-friction local profile creation: username + displayName only.
     * NO passwords, NO email, NO OTPs, NO fake crypto.
     */
    async createLocalProfile(
      input: CreateLocalProfileInput
    ): Promise<
      Result<{ organization: Organization; profile: UserProfile; session: Session }>
    > {
      const parsedUsername = validateUsername(input.username);
      if (!parsedUsername.success) {
        return err(
          "VALIDATION_ERROR",
          parsedUsername.error.issues[0]?.message ?? "Invalid username"
        );
      }

      const username = parsedUsername.data;
      const displayName = (input.displayName?.trim() || username).slice(0, 60);

      let organization: Organization | null = null;
      if (input.organizationId) {
        const orgRes = await repos.organizations.getById(input.organizationId);
        if (!orgRes.ok) return orgRes;
        organization = orgRes.value;
      }

      if (!organization) {
        const existingOrgs = await repos.organizations.listAll();
        if (!existingOrgs.ok) return existingOrgs;
        if (!input.organizationName && existingOrgs.value.length > 0) {
          organization = existingOrgs.value[0];
        } else {
          const orgName = (input.organizationName?.trim() || "Personal Workspace").slice(
            0,
            80
          );
          const newOrg: Organization = {
            id: newUuid(),
            name: orgName,
            slug: normalizeUsername(orgName) || "workspace",
            branding: { displayTitle: "Drape" },
            ...createAuditMeta(),
          };
          const orgSave = await repos.organizations.upsert(newOrg);
          if (!orgSave.ok) return orgSave;
          organization = orgSave.value;
        }
      }

      const existingUser = await repos.profiles.findByUsername(
        organization.id,
        username
      );
      if (!existingUser.ok) return existingUser;
      if (existingUser.value) {
        return err(
          "DUPLICATE_USERNAME",
          `Username "@${username}" already exists in this workspace`
        );
      }

      const profile: UserProfile = {
        id: newUuid(),
        organizationId: organization.id,
        username,
        displayName,
        role: input.role ?? "owner",
        externalAuthId: null,
        activeColorProfileId: null,
        ...createAuditMeta(),
      };

      const saveRes = await repos.profiles.upsert(profile);
      if (!saveRes.ok) return saveRes;

      const session: Session = {
        mode: "local",
        organizationId: organization.id,
        userId: saveRes.value.id,
        establishedAt: nowIsoUtc(),
      };
      const sessRes = await repos.session.setSession(session);
      if (!sessRes.ok) return sessRes;

      return ok({ organization, profile: saveRes.value, session });
    },

    async switchProfile(profileId: string): Promise<Result<Session>> {
      const profRes = await repos.profiles.getById(profileId);
      if (!profRes.ok) return profRes;
      if (!profRes.value || profRes.value.deletedAt !== null) {
        return err("NOT_FOUND", "Profile not found");
      }
      const session: Session = {
        mode: "local",
        organizationId: profRes.value.organizationId,
        userId: profRes.value.id,
        establishedAt: nowIsoUtc(),
      };
      const saveRes = await repos.session.setSession(session);
      if (!saveRes.ok) return saveRes;
      return ok(session);
    },

    async updateProfile(
      profileId: string,
      patch: { username?: string; displayName?: string }
    ): Promise<Result<UserProfile>> {
      const profRes = await repos.profiles.getById(profileId);
      if (!profRes.ok) return profRes;
      if (!profRes.value) return err("NOT_FOUND", "Profile not found");

      let nextUsername = profRes.value.username;
      if (patch.username !== undefined) {
        const parsed = validateUsername(patch.username);
        if (!parsed.success) {
          return err(
            "VALIDATION_ERROR",
            parsed.error.issues[0]?.message ?? "Invalid username"
          );
        }
        nextUsername = parsed.data;
      }

      const next: UserProfile = {
        ...profRes.value,
        username: nextUsername,
        displayName:
          patch.displayName !== undefined
            ? patch.displayName.trim().slice(0, 60) || nextUsername
            : profRes.value.displayName,
        ...touchAuditMeta(profRes.value),
      };

      return repos.profiles.upsert(next);
    },

    async updateOrganizationName(
      organizationId: string,
      name: string
    ): Promise<Result<Organization>> {
      const orgRes = await repos.organizations.getById(organizationId);
      if (!orgRes.ok) return orgRes;
      if (!orgRes.value) return err("NOT_FOUND", "Workspace not found");

      const cleanName = name.trim().slice(0, 80);
      if (!cleanName) {
        return err("VALIDATION_ERROR", "Workspace name cannot be empty");
      }
      const next: Organization = {
        ...orgRes.value,
        name: cleanName,
        slug: normalizeUsername(cleanName) || orgRes.value.slug,
        ...touchAuditMeta(orgRes.value),
      };
      return repos.organizations.upsert(next);
    },
  };
}
