/**
 * Kalender Bulanan (v2.8.3: dipisah dari jadwal.js)
 * Membangun sel bulan (awal pekan Senin), mengelompokkan kegiatan per tanggal,
 * lalu merender grid kalender. Panel tanggal terpilih ada di panel-tanggal.js.
 */
import { SATU_HARI_MS } from "../config/constants.js";
import { hariIni, parseTanggal, akhiriRentang, jumlahHariRentang, geserTanggal, bangunDaftarSelBulan, rentangBersinggungan } from "../util-tanggal.js";
import { escapeHtml, NAMA_BULAN } from "../util-html.js";
import { manajerKategoriKegiatan } from "../modules/kegiatan/index.js";
import { apakahRahasiaTerbuka } from "../modules/rahasia/index.js";
import { infoHari, adaDataTahun } from "../hari-libur.js";
import { formatTanggalLengkapIndonesia, urutkanKegiatanKronologis } from "./format.js";
import { renderPanelTanggalTerpilih } from "./panel-tanggal.js";
import { state } from "./state.js";

/**
 * Mengelompokkan kegiatan per tanggal HANYA untuk hari-hari yang tampil pada
 * grid bulan aktif (v2.20.0). Kegiatan berturutan didaftarkan pada setiap hari
 * grid yang dicakupnya, dengan `hariKe` dihitung dari tanggal mulai sehingga
 * kegiatan berdurasi panjang (ratusan hari) tetap tampil utuh: hari pertama di
 * luar grid tidak memotong rentang, dan hari terakhirnya tetap ditandai.
 *
 * Sebelum v2.20.0 penguraian dibatasi `MAKS_HARI_RENTANG` (120 hari) dan
 * dimulai selalu dari tanggal mulai, sehingga kegiatan lebih dari 120 hari
 * hanya tampil separuh. Kini biaya kerja sebanding jumlah sel grid (maks. 42),
 * bukan panjang kegiatan.
 *
 * @param {Array<object>} daftarKegiatan
 * @param {number} tahun
 * @param {number} bulanIndex 0-11
 * @returns {Map<string, Array<object>>}
 */
export function kelompokkanKegiatanPerTanggal(daftarKegiatan, tahun, bulanIndex) {
  const peta = new Map();
  const daftarSel = bangunDaftarSelBulan(tahun, bulanIndex);
  if (daftarSel.length === 0) return peta;

  const gridAwal = daftarSel[0].tanggalStr;
  const gridAkhir = daftarSel[daftarSel.length - 1].tanggalStr;

  urutkanKegiatanKronologis(daftarKegiatan).forEach((item) => {
    if (!item.tanggal || !parseTanggal(item.tanggal)) return;
    if (!rentangBersinggungan(item, gridAwal, gridAkhir)) return;

    const totalHari = jumlahHariRentang(item);
    const mulaiObj = parseTanggal(item.tanggal);
    const tanggalAkhir = akhiriRentang(item.tanggal, item.tanggalSelesai);
    // Mulai dan berhenti pada batas grid: hari sebelum/sesudah grid tidak
    // perlu diurai, tetapi nomor harinya tetap dihitung dari tanggal mulai.
    let kursor = item.tanggal < gridAwal ? gridAwal : item.tanggal;
    const batasAkhir = tanggalAkhir > gridAkhir ? gridAkhir : tanggalAkhir;
    let hariKe = Math.round((parseTanggal(kursor).getTime() - mulaiObj.getTime()) / SATU_HARI_MS) + 1;

    while (kursor && kursor <= batasAkhir) {
      if (!peta.has(kursor)) peta.set(kursor, []);
      peta.get(kursor).push({
        ...item,
        tanggalHari: kursor,
        hariKe,
        totalHari,
        adalahHariPertama: hariKe === 1
      });
      kursor = geserTanggal(kursor, 1);
      hariKe += 1;
    }
  });
  return peta;
}

export function renderKalenderBulanan(petaPerTanggal) {
  const judulBulanEl = document.getElementById("jadwal-judul-bulan");
  const gridEl = document.getElementById("jadwal-calendar-grid");
  const noticeEl = document.getElementById("jadwal-nodata-notice");
  if (!gridEl) return;

  const tahunKalender = state.tahun;
  const bulanKalender = state.bulan;

  // Catatan bila tahun tidak tercakup data libur bawaan/tambahan
  if (noticeEl) {
    if (!adaDataTahun(tahunKalender)) {
      noticeEl.innerHTML = `<div class="calendar-nodata-notice" role="status">
        <span>Data hari libur tahun ${tahunKalender} belum tersedia. Hari Minggu tetap ditandai merah.</span>
        <button type="button" class="btn-link-filter" data-action="ke-pengaturan-libur">Kelola hari libur &rarr;</button>
      </div>`;
      noticeEl.hidden = false;
    } else {
      noticeEl.innerHTML = "";
      noticeEl.hidden = true;
    }
  }

  const strHariIni = hariIni();
  if (!state.tanggalTerpilih || !parseTanggal(state.tanggalTerpilih)) state.tanggalTerpilih = strHariIni;
  if (judulBulanEl) judulBulanEl.textContent = `${NAMA_BULAN[bulanKalender]} ${tahunKalender}`;

  const daftarSel = bangunDaftarSelBulan(tahunKalender, bulanKalender);
  const barisHtml = [];

  for (let awal = 0; awal < daftarSel.length; awal += 7) {
    const selHtml = daftarSel.slice(awal, awal + 7).map((sel) => {
      const kegiatanHari = petaPerTanggal.get(sel.tanggalStr) || [];
      const total = kegiatanHari.length;
      const adalahHariIni = sel.tanggalStr === strHariIni;
      const adalahTerpilih = sel.tanggalStr === state.tanggalTerpilih;
      const infoH = infoHari(sel.tanggalStr);

      // Penanda warna kategori per hari: maks 3 titik, sisanya "+N". Bila tanpa kegiatan namun hari libur, beri titik merah di HP
      const maksTitik = 3;
      const titikHtml = kegiatanHari.slice(0, maksTitik).map((k) => {
        const infoKat = manajerKategoriKegiatan.cariInfoKategori(k.kategoriId);
        return `<span class="cal-dot cat-dot-${escapeHtml(infoKat.warna)}" aria-hidden="true"></span>`;
      }).join("");
      const sisaTitik = total > maksTitik ? total - maksTitik : 0;
      const penandaKategoriHtml = total > 0
        ? `<span class="cal-dots-row" aria-hidden="true">${titikHtml}${sisaTitik > 0 ? `<span class="cal-dot-more">+${sisaTitik}</span>` : ""}</span>`
        : infoH.libur.length > 0
          ? `<span class="cal-dots-row" aria-hidden="true"><span class="cal-dot cal-dot-${infoH.libur[0].jenis === "cuti" ? "cuti" : "libur"}" aria-hidden="true"></span></span>`
          : `<span class="cal-dots-row cal-dots-empty" aria-hidden="true"></span>`;

      // Nama hari libur / cuti / hari besar kecil (satu baris, ellipsis) di dalam sel pada layar lebar
      let holidayLabelHtml = "";
      if (infoH.libur.length > 0) {
        const liburPertama = infoH.libur[0];
        const clsJenis = liburPertama.jenis === "cuti" ? " cal-holiday-cuti" : "";
        holidayLabelHtml = `<span class="cal-holiday-label${clsJenis}" title="${escapeHtml(liburPertama.nama)}">${escapeHtml(liburPertama.nama)}</span>`;
      } else if (infoH.hariBesar.length > 0) {
        const hbPertama = infoH.hariBesar[0];
        holidayLabelHtml = `<span class="cal-holiday-label cal-holiday-neutral" title="${escapeHtml(hbPertama.nama)}">${escapeHtml(hbPertama.nama)}</span>`;
      }

      // Nama kegiatan singkat dalam sel untuk tablet & desktop (>=600px)
      const maksChipDesktop = 3;
      const daftarChipHtml = total > 0
        ? `<div class="cal-cell-events">${kegiatanHari.slice(0, maksChipDesktop).map((k) => {
            const infoKat = manajerKategoriKegiatan.cariInfoKategori(k.kategoriId);
            const terkunci = k.rahasia === true && !apakahRahasiaTerbuka();
            if (terkunci) {
              const kelasLanjutanR = k.adalahHariPertama ? "" : " is-lanjutan";
              return `<button type="button" class="cal-event-chip is-rahasia${kelasLanjutanR}" data-action="buka-detail-kegiatan" data-id="${escapeHtml(k.id)}" data-tanggal="${escapeHtml(sel.tanggalStr)}" title="Kegiatan rahasia (terkunci)"><span class="cal-event-chip-text">Rahasia</span></button>`;
            }
            const labelSingkat = k.adalahHariPertama && k.waktuMulai ? `${k.waktuMulai} ${k.judul}` : k.judul;
            const kelasLanjutan = k.adalahHariPertama ? "" : " is-lanjutan";
            const labelAriaLanjutan = k.adalahHariPertama ? "" : ` (lanjutan, hari ke-${k.hariKe} dari ${k.totalHari})`;
            return `<button type="button" class="cal-event-chip${k.status === "Selesai" ? " is-completed" : ""}${k.status === "Dibatalkan" ? " is-cancelled" : ""}${kelasLanjutan}" data-action="buka-detail-kegiatan" data-id="${escapeHtml(k.id)}" data-tanggal="${escapeHtml(sel.tanggalStr)}" title="${escapeHtml(labelSingkat)} (${escapeHtml(infoKat.nama)} • ${escapeHtml(k.status)}${escapeHtml(labelAriaLanjutan)})"><span class="cat-dot cat-dot-${escapeHtml(infoKat.warna)}" aria-hidden="true"></span><span class="cal-event-chip-text">${escapeHtml(labelSingkat)}</span></button>`;
          }).join("")}${total > maksChipDesktop ? `<button type="button" class="cal-more-chip" data-action="pilih-tanggal" data-tanggal="${escapeHtml(sel.tanggalStr)}">+${total - maksChipDesktop} kegiatan lainnya</button>` : ""}</div>`
        : "";

      // Strip rentang: penanda visual kegiatan berturutan. Strip menyentuh tepi
      // kiri-kanan sel sehingga hari berurutan membentuk satu garis bersambung;
      // ujung dibulatkan pada hari pertama dan hari terakhir kegiatan.
      const kegiatanRentang = kegiatanHari.filter((k) => k.totalHari > 1);
      const stripHtml = kegiatanRentang.length > 0
        ? `<span class="cal-range-strips" aria-hidden="true">${kegiatanRentang.slice(0, 2).map((k) => {
            const infoKatStrip = manajerKategoriKegiatan.cariInfoKategori(k.kategoriId);
            const kelasUjung = [
              "cal-range-strip",
              `cat-dot-${infoKatStrip.warna}`,
              k.hariKe === 1 ? "is-awal" : "",
              k.hariKe === k.totalHari ? "is-akhir" : ""
            ].filter(Boolean).join(" ");
            return `<span class="${kelasUjung}"></span>`;
          }).join("")}</span>`
        : "";

      let labelAksesibel = `${formatTanggalLengkapIndonesia(sel.tanggalStr)}`;
      if (infoH.keterangan) {
        labelAksesibel += `, ${infoH.keterangan}`;
      }
      if (adalahHariIni) {
        labelAksesibel += ", Hari ini";
      }
      labelAksesibel += `, ${total} kegiatan`;

      const kelasSel = [
        "cal-day-cell",
        sel.dalamBulan ? "" : "is-outside-month",
        adalahHariIni ? "is-today" : "",
        adalahTerpilih ? "is-selected" : "",
        infoH.merah ? "is-libur" : ""
      ].filter(Boolean).join(" ");

      return `<div class="${kelasSel}" role="gridcell" data-tanggal="${escapeHtml(sel.tanggalStr)}">
        ${stripHtml}
        <button type="button" class="cal-day-select-btn" data-action="pilih-tanggal" data-tanggal="${escapeHtml(sel.tanggalStr)}" aria-pressed="${adalahTerpilih ? "true" : "false"}" aria-label="${escapeHtml(labelAksesibel)}" ${infoH.keterangan ? `title="${escapeHtml(infoH.keterangan)}"` : ""}>
          <span class="cal-day-top"><span class="cal-day-number">${sel.hariAngka}</span>${adalahHariIni ? `<span class="cal-today-tag">Hari ini</span>` : ""}</span>
          ${penandaKategoriHtml}
        </button>
        ${holidayLabelHtml}
        ${daftarChipHtml}
      </div>`;
    }).join("");

    barisHtml.push(`<div class="cal-week-row" role="row">${selHtml}</div>`);
  }

  gridEl.innerHTML = barisHtml.join("");
  renderPanelTanggalTerpilih(petaPerTanggal);
}
