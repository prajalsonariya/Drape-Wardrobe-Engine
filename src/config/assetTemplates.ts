/**
 * Declarative Asset Template Registry entry point.
 * Centralizes template catalog & asset manifest under `src/config/`.
 */
export {
  DEFAULT_STUDIO_ASSETS,
  GARMENT_TEMPLATES,
  SOLE_TONE_HEX,
  getTemplateDef,
} from "@/types/templates";
export type {
  GarmentKey,
  GarmentTemplateDef,
  OuterState,
  PrimaryGarmentTab,
  SoleTone,
  StudioAssetKey,
  TextureType,
  ViewMode,
} from "@/types/templates";
