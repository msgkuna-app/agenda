/**
 * Tampilan Hasil Pencarian Global (v2.8.3: dipisah dari pencarian-global.js)
 * Mengubah hasil cariGlobal menjadi daftar kelompok kegiatan/catatan/dokumen.
 */
import { BATAS_HASIL_PER_KELOMPOK } from "../config/constants.js";
import { escapeHtml, svgIkon, namaTampilLokasi } from "../util-html.js";
import { akhiriRentang } from "../util-tanggal.js";
import { sorotKata } from "./kueri.js";
import { renderStatusTidakAdaHasil, formatTanggalSingkat } from "./tampilan.js";
import { state, dataLengkapKedaluwarsa } from "./state.js";

const IKON_KEGIATAN = svgIkon(
  '<path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
  18,
);
const IKON_CATATAN = svgIkon(
  '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/>',
  18,
);
const IKON_DOKUMEN = svgIkon(
  '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/>',
  18,
);

function htmlItem(opsi, mulaiNomor) {
  const { itemId, kelompok, ikon, judulSorot, sub, cuplikanSorot } = opsi;
  return `
          <div
            id="global-search-opt-${mulaiNomor}"
            class="global-search-item"
            role="option"
            aria-selected="false"
            data-search-index="${mulaiNomor}"
            data-search-kelompok="${kelompok}"
            data-search-id="${escapeHtml(itemId)}"
            tabindex="-1"
          >
            <span class="global-search-item-icon" aria-hidden="true">${ikon}</span>
            <div class="global-search-item-content">
              <div class="global-search-item-title-row">
                <span class="global-search-item-title">${judulSorot}</span>
              </div>
              <div class="global-search-item-meta">
                <span>${escapeHtml(sub)}</span>
              </div>
              ${cuplikanSorot ? `<p class="global-search-item-snippet">${cuplikanSorot}</p>` : ""}
            </div>
          </div>
        `;
}

function htmlKelompok(label, kelompok, total, itemHtml) {
  return `
      <div class="global-search-group" role="group" aria-label="${label}">
        <div class="global-search-group-header">
          <span>${label}</span>
          <span class="global-search-group-count">${total}</span>
        </div>
        ${itemHtml}
        ${
          total > BATAS_HASIL_PER_KELOMPOK
            ? `<button type="button" class="global-search-see-all-btn" data-search-see-all="${kelompok}">Lihat semua ${total} ${label.toLowerCase()} &rarr;</button>`
            : ""
        }
      </div>
    `;
}

function htmlBannerStatus() {
  if (state.sedangMemuatDataLengkap) {
    return `<div style="padding:10px; font-size:12px; color:var(--color-primary); text-align:center;">
        Mencari di semua data...
       </div>`;
  }
  if (state.dataLengkapSemua) {
    if (dataLengkapKedaluwarsa()) {
      // v2.9.1: data penuh yang terlalu lama tidak dimuat ulang otomatis agar
      // kuota baca Firestore tetap terkendali; pemilik memutuskan sendiri.
      return `<div style="padding:8px 12px; font-size:12px; color:var(--color-text-muted); text-align:center;">
          Data pencarian penuh sudah lama dimuat dan mungkin sudah basi.
          <button type="button" class="btn-secondary" id="btn-search-all-server" style="font-size:12px; padding:4px 10px; margin-left:6px;">
            Muat ulang
          </button>
         </div>`;
    }
    return `<div style="padding:8px 12px; font-size:12px; color:var(--color-text-muted); text-align:center;">
          ✓ Menampilkan pencarian dari seluruh data server
         </div>`;
  }
  return `<div style="margin-top:12px; padding:6px; text-align:center;">
          <button type="button" class="btn-secondary" id="btn-search-all-server" style="font-size:12px; padding:6px 12px;">
            Cari juga di riwayat server yang belum dimuat
          </button>
         </div>`;
}

export function renderHasil(hasil, kataKueri) {
  const wadah = document.getElementById("global-search-results");
  const infoTotal = document.getElementById("global-search-count-total");
  const input = document.getElementById("global-search-input");
  if (!wadah) return;

  const totalSemua =
    hasil.kegiatan.total + hasil.catatan.total + hasil.dokumen.total;

  if (infoTotal) {
    infoTotal.textContent = `${totalSemua} hasil`;
  }
  if (input) {
    input.setAttribute("aria-expanded", totalSemua > 0 ? "true" : "false");
  }

  if (totalSemua === 0) {
    renderStatusTidakAdaHasil(state.kueriAktif);
    return;
  }

  const potonganHtml = [];
  let nomorOpsi = 0;

  // 1. Kelompok Kegiatan
  if (hasil.kegiatan.total > 0) {
    const itemHtml = hasil.kegiatan.items
      .map((entry) => {
        const item = entry.item;
        const tglStr = formatTanggalSingkat(item.tanggal);
        const akhirStr = akhiriRentang(item.tanggal, item.tanggalSelesai);
        const tglLabel =
          akhirStr && akhirStr !== item.tanggal
            ? `${tglStr} – ${formatTanggalSingkat(akhirStr)}`
            : tglStr;
        const sub = [tglLabel, item.status, namaTampilLokasi(item.lokasi)]
          .filter(Boolean)
          .join(" • ");

        return htmlItem(
          {
            itemId: item.id,
            kelompok: "kegiatan",
            ikon: IKON_KEGIATAN,
            judulSorot: sorotKata(escapeHtml(item.judul), kataKueri),
            sub,
            cuplikanSorot: sorotKata(escapeHtml(entry.cuplikan), kataKueri),
          },
          nomorOpsi++,
        );
      })
      .join("");

    potonganHtml.push(
      htmlKelompok("Kegiatan", "kegiatan", hasil.kegiatan.total, itemHtml),
    );
  }

  // 2. Kelompok Catatan
  if (hasil.catatan.total > 0) {
    const itemHtml = hasil.catatan.items
      .map((entry) => {
        const item = entry.item;
        const jenisLabel = item.jenis === "gdoc" ? "Google Docs" : "Catatan Singkat";
        const sub = [formatTanggalSingkat(item.tanggal), jenisLabel, item.kategori]
          .filter(Boolean)
          .join(" • ");

        return htmlItem(
          {
            itemId: item.id,
            kelompok: "catatan",
            ikon: IKON_CATATAN,
            judulSorot: sorotKata(escapeHtml(item.judul), kataKueri),
            sub,
            cuplikanSorot: sorotKata(escapeHtml(entry.cuplikan), kataKueri),
          },
          nomorOpsi++,
        );
      })
      .join("");

    potonganHtml.push(
      htmlKelompok("Catatan", "catatan", hasil.catatan.total, itemHtml),
    );
  }

  // 3. Kelompok Dokumen
  if (hasil.dokumen.total > 0) {
    const itemHtml = hasil.dokumen.items
      .map((entry) => {
        const item = entry.item;
        const namaUtama = item.namaTampilan || item.namaFile || "Dokumen";
        const sub = [
          formatTanggalSingkat(item.tanggalUnggah || item.createdAt),
          item.namaFile !== namaUtama ? item.namaFile : "",
        ]
          .filter(Boolean)
          .join(" • ");

        return htmlItem(
          {
            itemId: item.id,
            kelompok: "dokumen",
            ikon: IKON_DOKUMEN,
            judulSorot: sorotKata(escapeHtml(namaUtama), kataKueri),
            sub,
            cuplikanSorot: sorotKata(escapeHtml(entry.cuplikan), kataKueri),
          },
          nomorOpsi++,
        );
      })
      .join("");

    potonganHtml.push(
      htmlKelompok("Dokumen", "dokumen", hasil.dokumen.total, itemHtml),
    );
  }

  wadah.innerHTML = potonganHtml.join("") + htmlBannerStatus();

  state.daftarElemenPilihan = Array.from(wadah.querySelectorAll(".global-search-item"));
  state.indeksPilihanAktif = -1;
}
