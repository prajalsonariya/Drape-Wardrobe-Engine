/**
 * Offline OKLCH/OKLab Nearest Color Name Dictionary (Zero AI, Zero API)
 * ~120 curated menswear & wardrobe color names so decoded/custom shades
 * get clean human titles (e.g. "Warm Taupe Chinos", "Midnight Navy Overshirt")
 * while keeping the exact hex code as subtle technical metadata.
 */

import { deltaEOk, hexToLinearRgb, linearRgbToOklab, OKLab } from "./colorSpace";

interface NamedColor {
  name: string;
  hex: string;
}

const RAW_MENSWEAR_COLORS: readonly NamedColor[] = [
  // Blacks, Charcoals & Near-Blacks
  { name: "Obsidian", hex: "#060809" },
  { name: "Jet Black", hex: "#0C0D0F" },
  { name: "Carbon Black", hex: "#141517" },
  { name: "Ink Black", hex: "#12151C" },
  { name: "Soot", hex: "#1C1C1E" },
  { name: "Onyx", hex: "#232527" },
  { name: "Charcoal", hex: "#33363A" },
  { name: "Graphite", hex: "#3E4247" },
  { name: "Iron Gray", hex: "#4B4F54" },
  { name: "Slate Gray", hex: "#5C6268" },
  { name: "Steel Gray", hex: "#6F767D" },
  { name: "Pewter", hex: "#828689" },
  { name: "Medium Gray", hex: "#929598" },
  { name: "Ash Gray", hex: "#A8AAAD" },
  { name: "Silver", hex: "#C2C4C6" },
  { name: "Heather Gray", hex: "#B5B7BA" },
  { name: "Dove Gray", hex: "#CECFD0" },
  { name: "Cloud Gray", hex: "#DFE0E2" },

  // Whites, Creams & Off-Whites
  { name: "Optic White", hex: "#F7F8F8" },
  { name: "Ivory", hex: "#F4F0E6" },
  { name: "Warm Cream", hex: "#EAE2D3" },
  { name: "Ecru", hex: "#E6DFCE" },
  { name: "Alabaster", hex: "#ECE8DF" },
  { name: "Bone", hex: "#DED8CA" },
  { name: "Chalk", hex: "#E9E6DF" },
  { name: "Parchment", hex: "#DBD0BA" },

  // Beiges, Sands, Taupes & Khakis
  { name: "Oatmeal", hex: "#D4CBB8" },
  { name: "Stone", hex: "#C6BFB1" },
  { name: "Sand", hex: "#C9BA9E" },
  { name: "Warm Sand", hex: "#C4B193" },
  { name: "Champagne", hex: "#D9CCA8" },
  { name: "Light Khaki", hex: "#BFA988" },
  { name: "Khaki", hex: "#A99474" },
  { name: "Putty", hex: "#B3A795" },
  { name: "Greige", hex: "#A69E92" },
  { name: "Warm Taupe", hex: "#968572" },
  { name: "Taupe", hex: "#8A7B6B" },
  { name: "Mushroom", hex: "#8C7F73" },
  { name: "Driftwood", hex: "#7E6F5E" },
  { name: "Dark Taupe", hex: "#6B5D50" },
  { name: "Mole", hex: "#5A4F45" },

  // Browns, Tans, Camels & Espresso
  { name: "Camel", hex: "#B68F62" },
  { name: "Warm Camel", hex: "#C19560" },
  { name: "Tan", hex: "#A8845B" },
  { name: "Biscuit", hex: "#BA9B77" },
  { name: "Cognac", hex: "#9B6239" },
  { name: "Saddle Brown", hex: "#825230" },
  { name: "Tobacco", hex: "#7A5434" },
  { name: "Chestnut", hex: "#73422D" },
  { name: "Walnut", hex: "#644836" },
  { name: "Umber", hex: "#5C4434" },
  { name: "Mocha", hex: "#523B2F" },
  { name: "Chocolate", hex: "#473024" },
  { name: "Espresso", hex: "#35251D" },
  { name: "Dark Espresso", hex: "#261B15" },
  { name: "Mahogany", hex: "#4C251F" },

  // Navys, Denims & Blues
  { name: "Midnight Navy", hex: "#0F1629" },
  { name: "Deep Navy", hex: "#151F38" },
  { name: "Classic Navy", hex: "#1E2B48" },
  { name: "Dark Indigo", hex: "#202A44" },
  { name: "Indigo", hex: "#2A395B" },
  { name: "Raw Denim", hex: "#2F3E5C" },
  { name: "Blue Denim", hex: "#434D68" },
  { name: "Slate Blue", hex: "#4F627A" },
  { name: "Steel Blue", hex: "#56708A" },
  { name: "Washed Denim", hex: "#657B96" },
  { name: "Dusty Blue", hex: "#788FA3" },
  { name: "Chambray", hex: "#869DB2" },
  { name: "Ice Blue", hex: "#B7C7D4" },
  { name: "Sky Blue", hex: "#9BB7D0" },
  { name: "Cornflower", hex: "#5B7EB3" },
  { name: "Cobalt", hex: "#2D5291" },
  { name: "Royal Blue", hex: "#244382" },
  { name: "Airforce Blue", hex: "#4E6882" },

  // Teals, Greens & Olives
  { name: "Deep Teal", hex: "#1D3B3F" },
  { name: "Petrol", hex: "#244A52" },
  { name: "Muted Teal", hex: "#3B6469" },
  { name: "Dark Forest", hex: "#1E2F26" },
  { name: "Forest Green", hex: "#2B4435" },
  { name: "Bottle Green", hex: "#263E31" },
  { name: "Pine", hex: "#334E40" },
  { name: "Spruce", hex: "#3F594E" },
  { name: "Dark Olive", hex: "#3C402B" },
  { name: "Olive Drab", hex: "#4D5236" },
  { name: "Olive", hex: "#5D6141" },
  { name: "Army Green", hex: "#535B3C" },
  { name: "Moss", hex: "#69704F" },
  { name: "Sage", hex: "#8A947D" },
  { name: "Eucalyptus", hex: "#7E9084" },
  { name: "Lichen", hex: "#9BA38E" },
  { name: "Seafoam", hex: "#9DB5AC" },
  { name: "Mint", hex: "#B6CFC2" },

  // Burgundies, Reds, Rusts & Terracottas
  { name: "Oxblood", hex: "#3B181C" },
  { name: "Bordeaux", hex: "#4E1F27" },
  { name: "Burgundy", hex: "#5F242C" },
  { name: "Wine", hex: "#6D2832" },
  { name: "Maroon", hex: "#5A2124" },
  { name: "Brick Red", hex: "#8C342B" },
  { name: "Rust", hex: "#9A4A2E" },
  { name: "Burnt Sienna", hex: "#A35233" },
  { name: "Terracotta", hex: "#B36449" },
  { name: "Clay", hex: "#A86E58" },
  { name: "Copper", hex: "#9E5E3E" },
  { name: "Cinnamon", hex: "#8F573B" },
  { name: "Crimson", hex: "#9B222C" },
  { name: "Muted Red", hex: "#A13E3E" },

  // Pinks, Roses, Plums & Purples
  { name: "Dusty Rose", hex: "#C9A9B3" },
  { name: "Blush", hex: "#DBBFC5" },
  { name: "Rosewood", hex: "#8D5B62" },
  { name: "Mauve", hex: "#91727E" },
  { name: "Plum", hex: "#523244" },
  { name: "Aubergine", hex: "#3B2231" },
  { name: "Muted Lavender", hex: "#A399AD" },
  { name: "Heather Purple", hex: "#7D728A" },

  // Yellows, Mustards & Ochres
  { name: "Mustard", hex: "#B89336" },
  { name: "Ochre", hex: "#B3863C" },
  { name: "Antique Gold", hex: "#9F813C" },
  { name: "Honey", hex: "#C49E4E" },
  { name: "Butter", hex: "#E4D4A3" },
  { name: "Pale Yellow", hex: "#E9DFB8" },
];

const PRECOMPUTED: { name: string; lab: OKLab }[] = RAW_MENSWEAR_COLORS.map((c) => ({
  name: c.name,
  lab: linearRgbToOklab(hexToLinearRgb(c.hex)),
}));

/**
 * Returns the nearest clean menswear color name for any hex code
 * using perceptual OKLab distance.
 */
export function getNearestColorName(hex: string): string {
  const normalized = hex.trim();
  if (!/^#?[0-9a-fA-F]{3,6}$/.test(normalized)) {
    return hex.toUpperCase();
  }
  const target = linearRgbToOklab(hexToLinearRgb(normalized));
  let bestName = PRECOMPUTED[0].name;
  let bestDist = Infinity;

  for (let i = 0; i < PRECOMPUTED.length; i++) {
    const d = deltaEOk(target, PRECOMPUTED[i].lab);
    if (d < bestDist) {
      bestDist = d;
      bestName = PRECOMPUTED[i].name;
    }
  }
  return bestName;
}
