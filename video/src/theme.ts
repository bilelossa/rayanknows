import { loadFont as loadSerif } from "@remotion/google-fonts/EBGaramond";
import { loadFont as loadSans } from "@remotion/google-fonts/Inter";

export const serif = loadSerif("normal", { weights: ["400", "500"], subsets: ["latin"] }).fontFamily;
export const sans = loadSans("normal", { weights: ["400", "500", "600", "800", "900"], subsets: ["latin"] }).fontFamily;

export const C = {
  ink: "#111111",
  cream: "#faf7f2",
  paper: "#ffffff",
  accent: "#ff5a1f",
  accentDeep: "#e2400a",
  muted: "#6b6b6b",
  line: "#e7e7e7",
  chat: "#efeae2",
  me: "#d9fdd3",
  teal: "#20b8a6",
  blue: "#4f8ff7",
  purple: "#dccbff",
  purpleInk: "#3b1f7a",
  peach: "#ffd3b5",
  peachInk: "#6b2c00",
  mint: "#bff0de",
  mintInk: "#0f3d32",
  butter: "#fde8a8",
  butterInk: "#4a3a00",
  navy: "#141a33",
};

/** 120 BPM at 30 fps: one beat = 15 frames */
export const BEAT = 15;
export const FPS = 30;
export const DURATION = 600;
/** Music cues (frames) */
export const DROP1 = 120;
export const DROP2 = 360;
export const FINAL = 540;
