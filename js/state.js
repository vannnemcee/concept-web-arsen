import { DEFAULT_SETTINGS } from "./firebase-config.js";

/** State bersama (pengaturan toko terbaru dari Firestore). */
export const state = {
  settings: structuredClone(DEFAULT_SETTINGS),
};
