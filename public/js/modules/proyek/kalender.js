/**
 * Kalender Bulanan Proyek (v2.20.0)
 * Membangun grid kalender bulanan halaman Proyek. Rentang tiap proyek
 * digabungkan dari tanggal proyek sendiri dan seluruh timeline kegiatannya
 * (format.js), lalu hanya hari-hari yang tampil di grid yang diurai — sama
 * seperti kalender Jadwal sejak v2.20.0, sehingga proyek berdurasi panjang
 * tetap tampil utuh. Susunan sel diambil dari bangunDaftarSelBulan() agar
 * grid kedua halaman tidak pernah berbeda (pelajaran #8).
 *
 * Fungsi di sini membaca data dari state modul proyek/kegiatan; bulan aktif
 * dan tanggal terpilih datang sebagai argumen dari view.js, yang memilikinya.
 * Tanpa event listener.
 */
import { escapeHtml, NAMA_BULAN } from "../../util-html.js";
import {
  bangunDaftarSelBulan,
  hariIni,
  parseTanggal,
  geserTanggal,
  jumlahHariRentang,
  rentangBersinggungan,
} from "../../util-tanggal.js";
import { KOLOM_HARI_SENIN, formatTanggalLengkapIndonesia } from "../../jadwal/format.js";
import { formatRentangTanggal, kelasBadgeStatus } from "../kegiatan/format.js";
import { getDaftarKegiatan } from "../kegiatan/state.js";
import { getDaftarProyek, isProyekSudahDimuat } from "./state.js";
import { susunTimelineProyek, hitungRentangProyek, hariKeProyek } from "./format.js";

// Warna penanda proyek mengikuti statusnya, memakai kelas titik kategori yang
// sudah ada agar strip dan titik di kalender konsisten dengan seluruh aplikasi.
const KELAS_DOT_STATUS = Object.freeze({
  Rencana: "cat-dot-abu",
  Berjalan: "cat-dot-biru",
  Selesai: "cat-dot-hijau",
  Dibatalkan: "cat-dot-merah",
});

function kelasDotStatus(status) {
  return KELAS_DOT_STATUS[status] || KELAS_DOT_STATUS.Rencana;
}

/** Baris kepala kolom hari (Senin–Minggu) untuk papan kalender proyek. */
export function htmlHeaderHariKalenderProyek() {
  return KOLOM_HARI_SENIN.map(
    (h) =>
      `<div class="cal-weekday-cell${h.pendek === "Min" ? " cal-weekday-min" : ""}" role="columnheader" aria-label="${escapeHtml(h.penuh)}"><span class="cal-dow-full">${escapeHtml(h.penuh)}</span><span class="cal-dow-short" aria-hidden="true">${escapeHtml(h.pendek)}</span></div>`
  ).join("");
}

/**
 * Rentang satu proyek: gabungan tanggal proyek dan seluruh timeline
 * kegiatannya. Proyek tanpa tanggal mulai yang sah tidak tampil di kalender.
 * @param {object} proyek
 * @param {Array<object>} semuaKegiatan
 * @returns {object|null} { id, judul, status, mulai, selesai, totalHari, jumlahKegiatan }
 */
export function susunRentangProyek(proyek, semuaKegiatan) {
  const timeline = susunTimelineProyek(
    (Array.isArray(semuaKegiatan) ? semuaKegiatan : []).filter((k) => k.proyekId === proyek.id)
  );
  const ringkasan = hitungRentangProyek(proyek, timeline);
  if (!parseTanggal(ringkasan.mulai)) return null;
  const selesai = ringkasan.selesai || ringkasan.mulai;
  return {
    id: proyek.id,
    judul: proyek.judul,
    status: proyek.status,
    mulai: ringkasan.mulai,
    selesai,
    totalHari: jumlahHariRentang({ tanggal: ringkasan.mulai, tanggalSelesai: selesai }),
    jumlahKegiatan: ringkasan.jumlahKegiatan,
  };
}

/**
 * Mendaftarkan setiap rentang proyek pada hari-hari grid bulan aktif yang
 * dicakupnya, dengan `hariKe` dihitung dari tanggal mulai proyek.
 * @returns {{ peta: Map<string, Array<object>>, jumlahDiBulan: number }}
 */
function kelompokkanRentangProyek(daftarRentang, tahun, bulanIndex) {
  const peta = new Map();
  const daftarSel = bangunDaftarSelBulan(tahun, bulanIndex);
  if (daftarSel.length === 0) return { peta, jumlahDiBulan: 0 };

  const gridAwal = daftarSel[0].tanggalStr;
  const gridAkhir = daftarSel[daftarSel.length - 1].tanggalStr;
  const selBulan = daftarSel.filter((sel) => sel.dalamBulan);
  const bulanAwal = selBulan.length > 0 ? selBulan[0].tanggalStr : gridAwal;
  const bulanAkhir = selBulan.length > 0 ? selBulan[selBulan.length - 1].tanggalStr : gridAkhir;

  let jumlahDiBulan = 0;
  daftarRentang.forEach((rentang) => {
    const rentangItem = { tanggal: rentang.mulai, tanggalSelesai: rentang.selesai };
    if (rentangBersinggungan(rentangItem, bulanAwal, bulanAkhir)) jumlahDiBulan += 1;
    if (!rentangBersinggungan(rentangItem, gridAwal, gridAkhir)) return;

    let kursor = rentang.mulai < gridAwal ? gridAwal : rentang.mulai;
    const batasAkhir = rentang.selesai > gridAkhir ? gridAkhir : rentang.selesai;
    let hariKe = Math.max(1, hariKeProyek(kursor, rentang.mulai));
    while (kursor && kursor <= batasAkhir) {
      if (!peta.has(kursor)) peta.set(kursor, []);
      peta.get(kursor).push({
        ...rentang,
        tanggalHari: kursor,
        hariKe,
        adalahHariPertama: hariKe === 1,
      });
      kursor = geserTanggal(kursor, 1);
      hariKe += 1;
    }
  });
  return { peta, jumlahDiBulan };
}

/** Panel daftar proyek yang berlangsung pada tanggal terpilih. */
function renderPanelTanggalProyek(peta, tanggalTerpilih) {
  const panelEl = document.getElementById("proyek-selected-date-panel");
  if (!panelEl) return;

  const daftarHari = peta.get(tanggalTerpilih) || [];
  const strHariIni = hariIni();
  const labelHariIni = tanggalTerpilih === strHariIni ? "Hari ini • " : "";
  const judulTanggal = `${labelHariIni}${formatTanggalLengkapIndonesia(tanggalTerpilih)}`;

  const daftarHtml = daftarHari.length
    ? `<div class="proyek-kalender-list">${daftarHari
        .map((rentang) => {
          const kelasStatus =
            rentang.status === "Selesai" ? " is-completed" : rentang.status === "Dibatalkan" ? " is-cancelled" : "";
          return `<button type="button" class="proyek-kalender-item${kelasStatus}" data-action="buka-proyek-kalender" data-id="${escapeHtml(rentang.id)}">
            <span class="proyek-kalender-item-top">
              <span class="${kelasBadgeStatus(rentang.status)}">${escapeHtml(rentang.status)}</span>
              <span class="proyek-timeline-hari">Hari ke-${rentang.hariKe} dari ${rentang.totalHari}</span>
            </span>
            <span class="proyek-kalender-item-judul">${escapeHtml(rentang.judul)}</span>
            <span class="proyek-kalender-item-meta">${escapeHtml(formatRentangTanggal({ tanggal: rentang.mulai, tanggalSelesai: rentang.selesai }))} • ${rentang.jumlahKegiatan} kegiatan</span>
          </button>`;
        })
        .join("")}</div>`
    : `<div class="empty-stage-card empty-stage-compact"><p class="empty-stage-desc">Tidak ada proyek yang berlangsung pada <strong>${escapeHtml(formatTanggalLengkapIndonesia(tanggalTerpilih))}</strong>. Pilih tanggal lain pada kalender.</p></div>`;

  panelEl.innerHTML = `<div class="selected-date-header">
    <div class="selected-date-heading-wrap">
      <h3 id="proyek-selected-date-heading" class="selected-date-title">${escapeHtml(judulTanggal)}</h3>
      <p class="selected-date-subtitle">${daftarHari.length > 0 ? `${daftarHari.length} proyek berlangsung pada tanggal ini` : "Belum ada proyek pada tanggal ini"}</p>
    </div>
  </div>
  ${daftarHtml}`;
}

/**
 * Merender papan kalender dan panel tanggal terpilih halaman Proyek.
 * @param {{ tahun: number, bulan: number, tanggalTerpilih: string }} opsi
 */
export function renderKalenderProyek(opsi = {}) {
  const tahun = Number(opsi.tahun);
  const bulan = Number(opsi.bulan);
  const judulEl = document.getElementById("proyek-judul-bulan");
  const gridEl = document.getElementById("proyek-calendar-grid");
  const noticeEl = document.getElementById("proyek-calendar-nodata");
  const panelEl = document.getElementById("proyek-selected-date-panel");
  if (!gridEl || !Number.isInteger(tahun) || !Number.isInteger(bulan) || bulan < 0 || bulan > 11) return;

  const strHariIni = hariIni();
  const tanggalAktif = parseTanggal(opsi.tanggalTerpilih) ? opsi.tanggalTerpilih : strHariIni;

  if (!isProyekSudahDimuat()) {
    if (judulEl) judulEl.textContent = `${NAMA_BULAN[bulan]} ${tahun}`;
    if (noticeEl) {
      noticeEl.innerHTML = "";
      noticeEl.hidden = true;
    }
    gridEl.innerHTML = `<div class="skeleton-stack" role="status" aria-label="Memuat kalender proyek"><div class="skeleton-card"><div class="skeleton-line skeleton-w-40"></div><div class="skeleton-line skeleton-w-80"></div><div class="skeleton-line skeleton-w-60"></div></div></div>`;
    if (panelEl) panelEl.innerHTML = "";
    return;
  }

  const semuaKegiatan = getDaftarKegiatan();
  const daftarRentang = getDaftarProyek()
    .map((proyek) => susunRentangProyek(proyek, semuaKegiatan))
    .filter(Boolean);
  const { peta, jumlahDiBulan } = kelompokkanRentangProyek(daftarRentang, tahun, bulan);

  if (judulEl) judulEl.textContent = `${NAMA_BULAN[bulan]} ${tahun}`;
  if (noticeEl) {
    if (jumlahDiBulan === 0) {
      noticeEl.innerHTML = `<div class="proyek-kalender-notice" role="status"><span>Tidak ada proyek yang berlangsung pada ${escapeHtml(NAMA_BULAN[bulan])} ${tahun}.</span></div>`;
      noticeEl.hidden = false;
    } else {
      noticeEl.innerHTML = "";
      noticeEl.hidden = true;
    }
  }

  const daftarSel = bangunDaftarSelBulan(tahun, bulan);
  const barisHtml = [];

  for (let awal = 0; awal < daftarSel.length; awal += 7) {
    const selHtml = daftarSel
      .slice(awal, awal + 7)
      .map((sel) => {
        const proyekHari = peta.get(sel.tanggalStr) || [];
        const total = proyekHari.length;
        const adalahHariIni = sel.tanggalStr === strHariIni;
        const adalahTerpilih = sel.tanggalStr === tanggalAktif;

        const maksTitik = 3;
        const titikHtml = proyekHari
          .slice(0, maksTitik)
          .map((rentang) => `<span class="cal-dot ${kelasDotStatus(rentang.status)}" aria-hidden="true"></span>`)
          .join("");
        const penandaHtml =
          total > 0
            ? `<span class="cal-dots-row" aria-hidden="true">${titikHtml}${total > maksTitik ? `<span class="cal-dot-more">+${total - maksTitik}</span>` : ""}</span>`
            : `<span class="cal-dots-row cal-dots-empty" aria-hidden="true"></span>`;

        const maksChip = 3;
        const chipHtml =
          total > 0
            ? `<div class="cal-cell-events">${proyekHari
                .slice(0, maksChip)
                .map((rentang) => {
                  const kelasStatus =
                    rentang.status === "Selesai" ? " is-completed" : rentang.status === "Dibatalkan" ? " is-cancelled" : "";
                  const kelasLanjutan = rentang.adalahHariPertama ? "" : " is-lanjutan";
                  return `<button type="button" class="cal-event-chip${kelasStatus}${kelasLanjutan}" data-action="buka-proyek-kalender" data-id="${escapeHtml(rentang.id)}" title="${escapeHtml(rentang.judul)} (${escapeHtml(rentang.status)}, hari ke-${rentang.hariKe} dari ${rentang.totalHari})"><span class="cat-dot ${kelasDotStatus(rentang.status)}" aria-hidden="true"></span><span class="cal-event-chip-text">${escapeHtml(rentang.judul)}</span></button>`;
                })
                .join("")}${total > maksChip ? `<button type="button" class="cal-more-chip" data-action="pilih-tanggal-proyek" data-tanggal="${escapeHtml(sel.tanggalStr)}">+${total - maksChip} proyek lainnya</button>` : ""}</div>`
            : "";

        // Rentang proyek hampir selalu lebih dari satu hari; strip menyambung
        // antarsel dan ujungnya dibulatkan pada hari pertama/terakhir rentang.
        const rentangPanjang = proyekHari.filter((rentang) => rentang.totalHari > 1);
        const stripHtml =
          rentangPanjang.length > 0
            ? `<span class="cal-range-strips" aria-hidden="true">${rentangPanjang
                .slice(0, 3)
                .map(
                  (rentang) =>
                    `<span class="${["cal-range-strip", kelasDotStatus(rentang.status), rentang.hariKe === 1 ? "is-awal" : "", rentang.hariKe === rentang.totalHari ? "is-akhir" : ""].filter(Boolean).join(" ")}"></span>`
                )
                .join("")}</span>`
            : "";

        let labelAksesibel = formatTanggalLengkapIndonesia(sel.tanggalStr);
        if (adalahHariIni) labelAksesibel += ", Hari ini";
        labelAksesibel += `, ${total} proyek`;

        const kelasSel = [
          "cal-day-cell",
          sel.dalamBulan ? "" : "is-outside-month",
          adalahHariIni ? "is-today" : "",
          adalahTerpilih ? "is-selected" : "",
        ]
          .filter(Boolean)
          .join(" ");

        return `<div class="${kelasSel}" role="gridcell" data-tanggal="${escapeHtml(sel.tanggalStr)}">
        ${stripHtml}
        <button type="button" class="cal-day-select-btn" data-action="pilih-tanggal-proyek" data-tanggal="${escapeHtml(sel.tanggalStr)}" aria-pressed="${adalahTerpilih ? "true" : "false"}" aria-label="${escapeHtml(labelAksesibel)}">
          <span class="cal-day-top"><span class="cal-day-number">${sel.hariAngka}</span>${adalahHariIni ? `<span class="cal-today-tag">Hari ini</span>` : ""}</span>
          ${penandaHtml}
        </button>
        ${chipHtml}
      </div>`;
      })
      .join("");

    barisHtml.push(`<div class="cal-week-row" role="row">${selHtml}</div>`);
  }

  gridEl.innerHTML = barisHtml.join("");
  renderPanelTanggalProyek(peta, tanggalAktif);
}
