import type { Theme } from "./themes";

// Opaque equivalents of the site theme tokens for previews outside the browser.
export const ogPalettes: Record<Theme, { bg: string; surface: string; wash: string; line: string; light: string; muted: string; accent: string }> = {
    lime:   { bg: "#101218", surface: "#191e27", wash: "#27313c", line: "#414a57", light: "#f3f6fa", muted: "#bfc8d4", accent: "#c5f45c" },
    amber:  { bg: "#110e19", surface: "#21182b", wash: "#392a49", line: "#503c60", light: "#f8f3fb", muted: "#cdc1d7", accent: "#ffc270" },
    cobalt: { bg: "#090f24", surface: "#151e3c", wash: "#233b88", line: "#3d4a7b", light: "#f5f7ff", muted: "#c6d0ed", accent: "#d5e0ff" },
    mint:   { bg: "#091b1d", surface: "#13292b", wash: "#1a5357", line: "#325453", light: "#effbf8", muted: "#bed5d1", accent: "#7feacb" },
    wine:   { bg: "#190a10", surface: "#2d111a", wash: "#501b2b", line: "#713443", light: "#fff2f0", muted: "#dcc1be", accent: "#f29ea8" },
};
