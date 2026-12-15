/**
 * Kalender Bulanan (v2.8.3: dipisah dari jadwal.js)
 * Membangun sel bulan (awal pekan Senin), mengelompokkan kegiatan per tanggal,
 * lalu merender grid kalender. Panel tanggal terpilih ada di panel-tanggal.js.
 */
import { MAKS_HARI_RENTANG } from "../config/constants.js";
import { tanggalLokal, hariIni, tambahHari, parseTanggal, akhiriRentang, jumlahHariRentang } from "../util-tanggal.js";
import { escapeHtml, NAMA_BULAN } from "../util-html.js";
import { manajerKategoriKegiatan } from "../modules/kegiatan/index.js";
import { apakahRahasiaTerbuka } from "../modules/rahasia/index.js";
import { infoHari, adaDataTahun } from "../hari-libur.js";
import { formatTanggalLengkapIndonesia, urutkanKegiatanKronologis } from "./format.js";
import { renderPanelTanggalTerpilih } from "./panel-tanggal.js";
import { state } from "./state.js";

// Batas pengaman jumlah hari yang diurai dari satu kegiatan berturutan, agar
// salah isian (mis. tanggal selesai bertahun-tahun) tidak membebani kalender.
const MAKS_HARI_RENTANG_KALENDER = MAKS_HARI_RENTANG;

function bangunDaftarSelBulan(tahun, bulanIndex) {
  const tglAwalBulan = parseTanggal(tanggalLokal(new Date(tahun, bulanIndex, 1)));
  if (!tglAwalBulan) return [];

  const offsetSenin = (tglAwalBulan.getDay() + 6) % 7;
  const tahunBerikut = bulanIndex === 11 ? tahun + 1 : tahun;
  const bulanBerikut = bulanIndex === 11 ? 0 : bulanIndex + 1;
  const tglAwalBulanBerikut = parseTanggal(tanggalLokal(new Date(tahunBerikut, bulanBerikut, 1)));

  let jumlahHariBulanIni = 30;
  if (tglAwalBulanBerikut) {
    const tglAkhirBulanIni = parseTanggal(tambahHari(-1, tglAwalBulanBerikut));
    if (tglAkhirBulanIni) jumlahHariBulanIni = tglAkhirBulanIni.getDate();
  }

  const totalSel = Math.ceil((offsetSenin + jumlahHariBulanIni) / 7) * 7;
  const daftarSel = [];
  for (let i = 0; i < totalSel; i += 1) {
    const tanggalStr = tambahHari(i - offsetSenin, tglAwalBulan);
    const objSel = parseTanggal(tanggalStr);
    if (!objSel) continue;
    daftarSel.push({
      tanggalStr,
      hariAngka: objSel.getDate(),
      dalamBulan: objSel.getFullYear() === tahun && objSel.getMonth() === bulanIndex
    });
  }
  return daftarSel;
}

export function kelompokkanKegiatanPerTanggal(daftarKegiatan) {
  const peta = new Map();
  urutkanKegiatanKronologis(daftarKegiatan).forEach((item) => {
    if (!item.tanggal || !parseTanggal(item.tanggal)) return;
    // Kegiatan berturutan didaftarkan pada SETIAP tanggal yang dicakupnya,
    // sehingga kalender menampilkannya di seluruh hari rentang.
    const tanggalAkhir = akhiriRentang(item.tanggal, item.tanggalSelesai);
    let kursor = item.tanggal;
    let nomorHari = 1;
    while (kursor && kursor <= tanggalAkhir && nomorHari <= MAKS_HARI_RENTANG_KALENDER) {
      if (!peta.has(kursor)) peta.set(kursor, []);
      peta.get(kursor).push({
        ...item,
        tanggalHari: kursor,
        hariKe: nomorHari,
        totalHari: jumlahHariRentang(item),
        adalahHariPertama: nomorHari === 1
      });
      kursor = tambahHari(1, parseTanggal(kursor));
      nomorHari += 1;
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
