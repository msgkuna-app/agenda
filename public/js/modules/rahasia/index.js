/**
 * Pintu publik Modul Rahasia (v2.3.0)
 * Dipakai main.js (inisialisasi, langganan, reset sesi) dan modul lain
 * (gating tampilan, penandaan item rahasia, minta pembukaan).
 */
export {
  initRahasia,
  subscribeRahasia,
  lepasRahasia,
  mintaBukaRahasia,
  mintaSetelSandiRahasia,
  apakahRahasiaTerbuka,
  sandiRahasiaAda,
  kunciRahasia,
  onPerubahanRahasiaSesi,
} from "./controller.js";
