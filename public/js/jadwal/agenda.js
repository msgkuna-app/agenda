/**
 * Daftar Agenda 30 Hari (v2.8.3: dipisah dari jadwal.js)
 * Kegiatan berturutan didaftarkan pada setiap tanggal dalam rentang 30 hari,
 * sama seperti kalender bulanan, sehingga lampiran dan notulensi tiap hari benar.
 */
import { SATU_HARI_MS } from "../config/constants.js";
import { hariIni, tambahHari, parseTanggal, akhiriRentang, jumlahHariRentang, rentangBersinggungan } from "../util-tanggal.js";
import { escapeHtml, svgIkon } from "../util-html.js";
import { isKegiatanSudahDimuat, renderKartuKegiatan } from "../modules/kegiatan/index.js";
import { infoHari } from "../hari-libur.js";
import { formatTanggalLengkapIndonesia, formatTanggalRingkasIndonesia, urutkanKegiatanKronologis } from "./format.js";

export function renderDaftarAgenda30Hari(semuaKegiatan) {
  const region = document.getElementById("jadwal-agenda-region");
  if (!region) return;

  const strAwal = hariIni();
  const strBesok = tambahHari(1);
  const strAkhir = tambahHari(30);

  if (!isKegiatanSudahDimuat()) {
    region.innerHTML = `<div class="skeleton-stack" role="status" aria-label="Memuat agenda 30 hari ke depan"><div class="skeleton-card"><div class="skeleton-line skeleton-w-50"></div><div class="skeleton-line skeleton-w-80"></div></div></div>`;
    return;
  }

  const dalamRentang = urutkanKegiatanKronologis(
    semuaKegiatan.filter(
      (item) => rentangBersinggungan(item, strAwal, strAkhir)
    )
  );
  const keteranganRentang = `${formatTanggalRingkasIndonesia(strAwal)} – ${formatTanggalRingkasIndonesia(strAkhir)}`;

  if (dalamRentang.length === 0) {
    region.innerHTML = `<div class="agenda-range-banner"><span class="agenda-range-text">Rentang 30 hari ke depan: <strong>${escapeHtml(keteranganRentang)}</strong></span></div>
    <div class="empty-stage-card">
      <div class="empty-stage-icon" aria-hidden="true">${svgIkon('<rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>', 24)}</div>
      <p class="empty-stage-desc">Belum ada agenda. Gunakan tombol Tambah kegiatan di atas.</p>
    </div>`;
    return;
  }

  // Setiap kegiatan didaftarkan pada SETIAP tanggal yang dicakupnya di dalam rentang
  // 30 hari ini, sama seperti kalender bulanan. Tanpa ini kegiatan berturutan hanya
  // muncul pada hari pertamanya, dan kartunya tidak membawa tanggal hari sehingga
  // lampiran serta notulensi jatuh kembali ke hari pertama. Kegiatan yang sudah
  // dimulai sebelum hari ini otomatis muncul di grup hari ini dengan nomor hari
  // yang benar ("Hari ke-6 dari 9"), jadi bagian "sedang berlangsung" tidak perlu.
  const grupTanggal = new Map();
  dalamRentang.forEach((item) => {
    const objMulai = parseTanggal(item.tanggal);
    if (!objMulai) return;
    const akhirKegiatan = akhiriRentang(item.tanggal, item.tanggalSelesai);
    const totalHari = jumlahHariRentang(item);
    // Mulai dari hari ini bila kegiatan sudah berjalan sebelumnya; nomor hari
    // dihitung dari tanggal mulai kegiatan agar lencana "Hari ke-N" tetap benar.
    const kursorAwal = item.tanggal < strAwal ? strAwal : item.tanggal;
    const objKursorAwal = parseTanggal(kursorAwal);
    if (!objKursorAwal) return;
    let kursor = kursorAwal;
    let nomorHari = Math.round((objKursorAwal.getTime() - objMulai.getTime()) / SATU_HARI_MS) + 1;
    while (kursor && kursor <= akhirKegiatan && kursor <= strAkhir && nomorHari <= totalHari) {
      if (!grupTanggal.has(kursor)) grupTanggal.set(kursor, []);
      grupTanggal.get(kursor).push({
        ...item,
        tanggalHari: kursor,
        hariKe: nomorHari,
        totalHari,
        adalahHariPertama: nomorHari === 1
      });
      const objKursor = parseTanggal(kursor);
      if (!objKursor) break;
      kursor = tambahHari(1, objKursor);
      nomorHari += 1;
    }
  });
  const daftarTanggal = Array.from(grupTanggal.keys()).sort();
  const sedangOnline = navigator.onLine;

  const grupHtml = daftarTanggal.map((tgl) => {
    const daftarItem = grupTanggal.get(tgl) || [];
    const penandaRelatif = tgl === strAwal ? "Hari ini • " : tgl === strBesok ? "Besok • " : "";
    const infoGrup = infoHari(tgl);

    let labelLiburAgenda = "";
    if (infoGrup.libur.length > 0) {
      labelLiburAgenda = infoGrup.libur
        .map((l) => (l.jenis === "cuti" ? `Cuti bersama: ${l.nama}` : l.nama))
        .join(", ");
    } else if (infoGrup.minggu) {
      labelLiburAgenda = "Hari Minggu";
    }

    let labelHariBesarAgenda = "";
    if (infoGrup.hariBesar.length > 0) {
      labelHariBesarAgenda = infoGrup.hariBesar.map((h) => h.nama).join(", ");
    }

    return `<section class="agenda-day-group" aria-label="${escapeHtml(formatTanggalLengkapIndonesia(tgl))}">
      <div class="agenda-day-header">
        <div class="agenda-day-title-wrap">
          <h3 class="agenda-day-title${infoGrup.merah ? " text-libur" : ""}">
            ${escapeHtml(penandaRelatif)}${escapeHtml(formatTanggalLengkapIndonesia(tgl))}
            ${labelLiburAgenda ? ` • <span class="agenda-holiday-tag">${escapeHtml(labelLiburAgenda)}</span>` : ""}
            ${labelHariBesarAgenda ? ` • <span class="agenda-haribesar-tag">${escapeHtml(labelHariBesarAgenda)}</span>` : ""}
          </h3>
          <span class="agenda-day-count">${daftarItem.length} kegiatan</span>
        </div>
      </div>
      <div class="kegiatan-list-grid">${daftarItem.map((item) => renderKartuKegiatan(item, { konteks: "jadwal", sedangOnline })).join("")}</div>
    </section>`;
  }).join("");

  const totalTanggalAgenda = grupTanggal.size;
  region.innerHTML = `<div class="agenda-range-banner">
    <span class="agenda-range-text">Rentang 30 hari ke depan: <strong>${escapeHtml(keteranganRentang)}</strong></span>
    <span class="agenda-range-total">${dalamRentang.length} kegiatan dalam ${totalTanggalAgenda} tanggal</span>
  </div>
  <div class="agenda-groups-stack">${grupHtml}</div>`;
}
