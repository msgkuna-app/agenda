// cek.mjs — jalankan: node cek.mjs
import { readFileSync, readdirSync, statSync, existsSync, writeFileSync, mkdtempSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";

const PUBLIK = "public";
let galat = 0;
const gagal = (m) => { galat++; console.error("✗ " + m); };
const lolos = (m) => console.log("✓ " + m);
const baca = (p) => readFileSync(p, "utf8");

function semuaJs(dir) {
  const hasil = [];
  for (const nama of readdirSync(dir)) {
    const jalur = join(dir, nama);
    if (statSync(jalur).isDirectory()) hasil.push(...semuaJs(jalur));
    else if (nama.endsWith(".js")) hasil.push(jalur);
  }
  return hasil;
}
const daftarJs = semuaJs(PUBLIK);

// 1. Versi sw.js harus sama dengan VERSI_CADANGAN_SW
const sw = baca(join(PUBLIK, "sw.js"));
const konst = baca(join(PUBLIK, "js/config/constants.js"));
const vSw = sw.match(/VERSION\s*=\s*["'`]([^"'`]+)["'`]/)?.[1];
const vKonst = konst.match(/VERSI_CADANGAN_SW\s*=\s*["'`]([^"'`]+)["'`]/)?.[1];
if (!vSw || !vKonst) gagal("Versi tidak ditemukan (periksa pola VERSION / VERSI_CADANGAN_SW)");
else if (vSw !== vKonst) gagal(`Versi berbeda: sw.js=${vSw} vs constants.js=${vKonst}`);
else lolos(`Versi sinkron: ${vSw}`);

// 2. Setiap entri APP_SHELL harus ada; berkas JS yang belum terdaftar -> peringatan
const blok = sw.match(/APP_SHELL\s*=\s*\[([\s\S]*?)\]/)?.[1] ?? "";
const entri = [...blok.matchAll(/["'`]([^"'`]+)["'`]/g)].map((m) => m[1]);
let shellOk = true;
for (const e of entri) {
  if (!/\.[a-z0-9]+$/i.test(e)) continue;
  const jalur = join(PUBLIK, e.replace(/^\.?\//, ""));
  if (!existsSync(jalur)) { gagal(`APP_SHELL menunjuk berkas yang tidak ada: ${e}`); shellOk = false; }
}
if (shellOk) lolos(`APP_SHELL: ${entri.length} entri, semua berkas ada`);
const terdaftar = new Set(entri.map((e) => e.replace(/^\.?\//, "")));
for (const f of daftarJs) {
  const rel = f.slice(PUBLIK.length + 1).replace(/\\/g, "/");
  if (rel !== "sw.js" && !terdaftar.has(rel)) console.warn(`⚠ Belum ada di APP_SHELL: ${rel}`);
}

// 3. Sintaks semua JS
let sintaksOk = true;
for (const f of daftarJs) {
  let r = spawnSync(process.execPath, ["--check", f], { encoding: "utf8" });
  if (r.status !== 0 && /import statement|export/.test(r.stderr)) {
    const tmp = join(mkdtempSync(join(tmpdir(), "cek-")), "x.mjs");
    writeFileSync(tmp, baca(f));
    r = spawnSync(process.execPath, ["--check", tmp], { encoding: "utf8" });
  }
  if (r.status !== 0) { gagal(`Sintaks: ${f}\n${r.stderr.split("\n").slice(0, 4).join("\n")}`); sintaksOk = false; }
}
if (sintaksOk) lolos(`Sintaks: ${daftarJs.length} berkas JS lolos`);

// 4. Impor relatif: berkas tujuan ada dan nama yang diimpor memang diekspor
const buangKomentar = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/[^\n]*/g, "");
const cacheEkspor = new Map();
function ekspor(jalur) {
  if (cacheEkspor.has(jalur)) return cacheEkspor.get(jalur);
  const s = baca(jalur);
  const nama = new Set();
  for (const m of s.matchAll(/export\s+(?:async\s+)?(?:function\*?|const|let|var|class)\s+([\w$]+)/g)) nama.add(m[1]);
  for (const m of s.matchAll(/export\s*\{([^}]*)\}/g))
    for (const p of buangKomentar(m[1]).split(",")) { const t = p.trim(); if (t) nama.add(t.split(/\s+as\s+/).pop().trim()); }
  const hasil = { nama, bintang: /export\s*\*\s*from/.test(s) };
  cacheEkspor.set(jalur, hasil);
  return hasil;
}
let imporOk = true;
for (const f of daftarJs) {
  const s = baca(f);
  for (const m of s.matchAll(/import\s*\{([^}]*)\}\s*from\s*["'](\.[^"']+)["']/g)) {
    const tujuan = resolve(dirname(f), m[2]);
    if (!existsSync(tujuan) || statSync(tujuan).isDirectory()) { gagal(`${f}: impor ke berkas yang tidak ada → ${m[2]}`); imporOk = false; continue; }
    const { nama, bintang } = ekspor(tujuan);
    if (bintang) continue;
    for (const p of m[1].split(",")) {
      const asli = p.trim().split(/\s+as\s+/)[0].trim();
      if (asli && !nama.has(asli)) { gagal(`${f}: "${asli}" tidak diekspor oleh ${m[2]}`); imporOk = false; }
    }
  }
}
if (imporOk) lolos("Impor relatif: semua berkas dan nama ditemukan");

console.log(galat ? `\n${galat} masalah — JANGAN deploy dulu.` : "\nSemua pemeriksaan lolos.");
process.exit(galat ? 1 : 0);