import deepAutumnJson from "@/config/colorSeason.json";
import { ColorSeasonConfig } from "@/types/studio";

export const DEEP_AUTUMN_PRESET = deepAutumnJson as ColorSeasonConfig;

export const COOL_WINTER_PRESET: ColorSeasonConfig = {
  id: "cool-winter",
  clientName: "Cool Winter Preset",
  season: "Cool Winter",
  clientProfile: "Cool undertone, high contrast hair and eyes",
  bestShades: [
    { name: "Obsidian Black", hex: "#141518", note: "Core anchor" },
    { name: "Crisp White", hex: "#F5F6F8", note: "Sharp contrast" },
    { name: "True Navy", hex: "#162447", note: "Authoritative dark" },
    { name: "Slate Charcoal", hex: "#353B45", note: "Cool neutral" },
    { name: "Ice Blue", hex: "#B6D8F2", note: "Clean base accent" },
    { name: "Emerald Pine", hex: "#1B4D3E", note: "Cool depth" },
    { name: "Burgundy Berry", hex: "#641E35", note: "Rich cool accent" },
    { name: "Cool Silver", hex: "#BFC5CE", note: "Refined light neutral" },
  ],
  avoidShades: [
    { name: "Warm Beige", hex: "#C8B99F", reason: "Warm yellow cast" },
    { name: "Rust Terracotta", hex: "#944830", reason: "Clashes cool undertone" },
    { name: "Olive Drab", hex: "#6B6B3B", reason: "Muddies complexion" },
    { name: "Warm Cream", hex: "#EAE2D3", reason: "Reads slightly dull" },
  ],
};

export const SOFT_SUMMER_PRESET: ColorSeasonConfig = {
  id: "soft-summer",
  clientName: "Soft Summer Preset",
  season: "Soft Summer",
  clientProfile: "Muted cool-neutral undertone, soft contrast",
  bestShades: [
    { name: "Soft Navy", hex: "#2E3C54", note: "Gentle dark anchor" },
    { name: "Dove Grey", hex: "#9AA2AC", note: "Soft neutral" },
    { name: "Stone Blue", hex: "#5F788C", note: "Core blue" },
    { name: "Sage Mist", hex: "#7E9387", note: "Muted green" },
    { name: "Dusty Plum", hex: "#634A5E", note: "Low-contrast depth" },
    { name: "Soft Chalk", hex: "#E6E8EC", note: "Soft light base" },
    { name: "Pewter", hex: "#4D5259", note: "Balanced neutral" },
  ],
  avoidShades: [
    { name: "Stark Black", hex: "#08080A", reason: "Too harsh for soft contrast" },
    { name: "Rust Orange", hex: "#A84A28", reason: "Overpowers muted tone" },
    { name: "Neon Green", hex: "#39FF14", reason: "Neon impulse trap" },
    { name: "Electric Cyan", hex: "#00F0FF", reason: "Neon impulse trap" },
  ],
};

export const SEASON_PRESETS: ColorSeasonConfig[] = [
  DEEP_AUTUMN_PRESET,
  COOL_WINTER_PRESET,
  SOFT_SUMMER_PRESET,
];
