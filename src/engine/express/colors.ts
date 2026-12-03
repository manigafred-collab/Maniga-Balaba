import { hexToRgb } from "@/site/color";

function normalize(text: string): string {
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

// Couleurs demandées par le client (« couleurs prune, doré et rose poudré »).
// Seules les phrases qui parlent de couleurs sont lues : « des sacs noirs »
// décrit un produit, pas la charte du site.

const NAMED: [string, string][] = [
  ["rose poudre", "#F2DCD6"], ["vieux rose", "#C08081"], ["bleu nuit", "#1C2B4A"], ["bleu marine", "#1F2F55"],
  ["bleu ciel", "#CFE6F5"], ["bleu roi", "#1F4FB0"], ["vert foret", "#1F5C3F"], ["vert emeraude", "#0F7A5A"],
  ["vert olive", "#6B7A2E"], ["vert sauge", "#B8C9B3"], ["vert menthe", "#CDEBDD"], ["terre cuite", "#B4532A"],
  ["blanc casse", "#F7F4EE"], ["gris perle", "#E6E6E3"], ["navy blue", "#1F2F55"], ["forest green", "#1F5C3F"],
  ["powder pink", "#F2DCD6"], ["off white", "#F7F4EE"],
  ["prune", "#5B2A4E"], ["aubergine", "#4B2142"], ["bordeaux", "#7A1F33"], ["burgundy", "#7A1F33"],
  ["fuchsia", "#C2185B"], ["framboise", "#B0244F"], ["rouge", "#B3261E"], ["red", "#B3261E"],
  ["rose", "#D9517A"], ["pink", "#D9517A"], ["corail", "#E8705F"], ["coral", "#E8705F"], ["violet", "#5E35B1"],
  ["purple", "#5E35B1"], ["mauve", "#9C7BB0"], ["lavande", "#C9B8E0"], ["lavender", "#C9B8E0"],
  ["marine", "#1F2F55"], ["navy", "#1F2F55"], ["turquoise", "#138C8C"], ["bleu", "#1F5FAF"], ["blue", "#1F5FAF"],
  ["emeraude", "#0F7A5A"], ["emerald", "#0F7A5A"], ["olive", "#6B7A2E"], ["sauge", "#B8C9B3"], ["sage", "#B8C9B3"],
  ["kaki", "#6E6B3A"], ["vert", "#2E7D4F"], ["green", "#2E7D4F"], ["moutarde", "#C9961A"], ["mustard", "#C9961A"],
  ["jaune", "#E0B323"], ["yellow", "#E0B323"], ["orange", "#E06A1B"], ["terracotta", "#B4532A"],
  ["camel", "#B9834A"], ["marron", "#5D3A24"], ["chocolat", "#5D3A24"], ["brown", "#5D3A24"],
  ["beige", "#EFE3D0"], ["sable", "#EADCC4"], ["sand", "#EADCC4"], ["creme", "#FBF5EA"], ["cream", "#FBF5EA"],
  ["ivoire", "#FBF7EE"], ["ivory", "#FBF7EE"], ["blanc", "#FFFFFF"], ["white", "#FFFFFF"],
  ["anthracite", "#2F3437"], ["gris", "#6B7280"], ["grey", "#6B7280"], ["gray", "#6B7280"],
  ["noir", "#141414"], ["black", "#141414"],
  ["doree", "#C39A4C"], ["dore", "#C39A4C"], ["golden", "#C39A4C"], ["gold", "#C39A4C"],
  ["argente", "#A7ADB4"], ["argent", "#A7ADB4"], ["silver", "#A7ADB4"], ["cuivre", "#B87333"], ["copper", "#B87333"],
];
const METALLIC = new Set(["#C39A4C", "#A7ADB4", "#B87333"]);
const INTENT = /\b(couleurs?|teintes?|palette|tons?|charte|colou?rs?|colou?r scheme)\b/;

function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export interface RequestedColors {
  primary?: string;
  accent?: string;
  background?: string;
}

export function extractColors(prompt: string): RequestedColors | null {
  const found: { at: number; hex: string }[] = [];
  for (const sentence of normalize(prompt).split(/[.\n!?;]+/)) {
    if (!INTENT.test(sentence)) continue;
    let text = ` ${sentence.replace(/[^a-z0-9 ]/g, " ")} `;
    for (const [name, hex] of NAMED) {
      let index = text.indexOf(` ${name} `);
      while (index !== -1) {
        found.push({ at: index + found.length * 1000, hex });
        // On efface le mot trouvé pour que « rose poudre » ne compte pas aussi comme « rose ».
        text = text.slice(0, index + 1) + " ".repeat(name.length) + text.slice(index + 1 + name.length);
        index = text.indexOf(` ${name} `);
      }
    }
  }
  if (found.length === 0) return null;
  const ordered = found.sort((a, b) => a.at - b.at).map((f) => f.hex);
  const result: RequestedColors = {};
  for (const hex of ordered) {
    if (METALLIC.has(hex)) result.accent ??= hex;
    else if (luminance(hex) > 0.6) result.background ??= hex;
    else if (!result.primary) result.primary = hex;
    else result.accent ??= hex;
  }
  return Object.keys(result).length ? result : null;
}
