export const userPillToneCount = 6;

const userPillTonePalettes = {
  light: [
    { bg: "#e8f3ef", fg: "#22554c" },
    { bg: "#fff2d4", fg: "#8a5a00" },
    { bg: "#dbeafe", fg: "#1d4ed8" },
    { bg: "#fde8ea", fg: "#b42339" },
    { bg: "#efe8f8", fg: "#6d28d9" },
    { bg: "#ffe8d6", fg: "#c2410c" }
  ],
  dark: [
    { bg: "#1e3a34", fg: "#74b9a9" },
    { bg: "#3d3420", fg: "#f0c96e" },
    { bg: "#1e334a", fg: "#8ec5f5" },
    { bg: "#3a2228", fg: "#f0a8b0" },
    { bg: "#2a2240", fg: "#c9b0f0" },
    { bg: "#3d2a1f", fg: "#fdba74" }
  ]
} as const;

export function buildUserToneMap(userIds: readonly string[]) {
  const uniqueSorted = Array.from(new Set(userIds)).sort();

  return new Map(uniqueSorted.map((userId, index) => [userId, index % userPillToneCount]));
}

export function getUserPillTone(userId: string, toneMap: Map<string, number>) {
  return toneMap.get(userId) ?? 0;
}

export function getUserPillToneStyle(tone: number, theme: "light" | "dark" = "light") {
  const palette = userPillTonePalettes[theme];
  return palette[tone % userPillToneCount] ?? palette[0];
}
