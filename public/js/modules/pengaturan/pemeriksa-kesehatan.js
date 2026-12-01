/**
 * Pemeriksa kesehatan data untuk halaman Pengaturan (v1.8.79).
 *
 * Pemeriksaan memakai data yang sudah dimuat di memori. Kaitan kegiatan yang
 * tidak ditemukan di data termuat diverifikasi ke server dengan jumlah
 * pembacaan terbatas, supaya kegiatan yang hanya berada di luar jendela
 * paginasi tidak salah dilaporkan sebagai yatim. Perbaikan otomatis hanya
 * untuk catatan/dokumen yang aman dilepas kaitan kegiatannya.
 */
import { KOLEKSI } from "../../config/constants.js";
import { ambilSatu, perbaruiItem } from "../../services/firestoreRepository.js";
import { parseTanggal, tanggalDalamRentang } from "../../util-tanggal.js";
import {
  getDaftarKegiatan,
  isKegiatanSudahDimuat,
  manajerKategoriKegiatan,
} from "../kegiatan/index.js";
import {
  getDaftarDokumen,
  isDokumenSudahDimuat,
  manajerKategoriDokumen,
} from "../dokumen/index.js";
import { getDaftarCatatan, isCatatanSudahDimuat } from "../catatan/index.js";
import { getDaftarFoto, isFotoSudahDimuat } from "../foto/index.js";

const MAKS_VERIFIKASI_INDUK = 40;
const KONKURENSI_VERIFIKASI = 4;
const MAKS_PANJANG_LABEL = 70;

function potongTeks(teks, maks = MAKS_PANJANG_LABEL) {
  const bersih = String(teks || "").replace(/\s+/g, " ").trim();
  return bersih.length > maks ? `${bersih.slice(0, maks).trim()}…` : bersih;
}

function labelKegiatan(item) {
  return potongTeks(item?.judul) || "Kegiatan tanpa judul";
}

function labelCatatan(item) {
  return potongTeks(item?.judul) || potongTeks(item?.isi) || "Catatan tanpa judul";
}

function labelDokumen(item) {
  return potongTeks(item?.namaTampilan) || potongTeks(item?.namaFile) || "Dokumen tanpa nama";
}

function labelFoto(item) {
  return potongTeks(item?.namaFile) || "Foto tanpa nama";
}

function normalisasiJudul(teks) {
  return String(teks || "")
    .toLocaleLowerCase("id-ID")
    .replace(/\s+/g, " ")
    .trim();
}

function tambahTemuan(findings, data) {
  const id = String(data?.id || "").trim();
  if (!id) return;
  findings.push({
    id,
    jenis: data.jenis,
    tingkat: data.tingkat || "warning",
    judul: data.judul || "Temuan",
    pesan: data.pesan || "",
    perbaikan: data.perbaikan || null,
  });
}

function periksaKegiatan(item, himpunanKategori, findings) {
  const id = String(item?.id || "").trim();
  if (!id) return;
  const label = labelKegiatan(item);
  const tanggal = String(item?.tanggal || "").trim();
  const tanggalSelesai = String(item?.tanggalSelesai || "").trim();
  const tanggalValid = Boolean(parseTanggal(tanggal));

  if (!tanggalValid) {
    tambahTemuan(findings, {
      id: `kegiatan:${id}:tanggal`,
      jenis: "kegiatan",
      judul: "Tanggal kegiatan tidak valid",
      pesan: `Kegiatan “${label}” tidak memiliki tanggal ${tanggal ? "yang sah" : "sama sekali"}. Perbaiki tanggal melalui form Ubah.`,
    });
  }

  if (tanggalSelesai && !parseTanggal(tanggalSelesai)) {
    tambahTemuan(findings, {
      id: `kegiatan:${id}:tanggal-selesai`,
      jenis: "kegiatan",
      judul: "Tanggal selesai tidak valid",
      pesan: `Kegiatan “${label}” memiliki tanggal selesai “${tanggalSelesai}” yang tidak sah.`,
    });
  } else if (tanggalValid && tanggalSelesai && tanggalSelesai < tanggal) {
    tambahTemuan(findings, {
      id: `kegiatan:${id}:rentang-terbalik`,
      jenis: "kegiatan",
      judul: "Tanggal selesai lebih awal",
      pesan: `Kegiatan “${label}” berakhir pada ${tanggalSelesai}, sebelum tanggal mulainya ${tanggal}.`,
    });
  }

  const kategoriId = String(item?.kategoriId || "").trim();
  if (kategoriId && himpunanKategori && !himpunanKategori.has(kategoriId)) {
    tambahTemuan(findings, {
      id: `kegiatan:${id}:kategori`,
      jenis: "kegiatan",
      judul: "Kategori kegiatan tidak dikenal",
      pesan: `Kegiatan “${label}” memakai kategori “${kategoriId}” yang tidak ada di daftar kategori.`,
    });
  }
}

function periksaDuplikatKegiatan(daftarKegiatan, findings) {
  const grup = new Map();
  daftarKegiatan.forEach((item) => {
    const judul = normalisasiJudul(item?.judul);
    const tanggal = String(item?.tanggal || "").trim();
    if (!judul || !parseTanggal(tanggal)) return;
    const kunci = `${judul}\u0000${tanggal}`;
    const data = grup.get(kunci) || { judul, tanggal, items: [] };
    data.items.push(item);
    grup.set(kunci, data);
  });

  grup.forEach(({ judul, tanggal, items }) => {
    if (items.length < 2) return;
    tambahTemuan(findings, {
      id: `kegiatan-ganda:${items.map((item) => item.id).sort().join("-")}`,
      jenis: "kegiatan",
      judul: "Judul kegiatan ganda",
      pesan: `Judul “${judul}” pada tanggal ${tanggal} muncul ${items.length} kali. Periksa apakah ada duplikat yang tidak disengaja.`,
    });
  });
}

function periksaKategoriDokumen(item, himpunanKategori, findings) {
  const id = String(item?.id || "").trim();
  const kategoriId = String(item?.kategoriId || "").trim();
  if (!id || !kategoriId || !himpunanKategori || himpunanKategori.has(kategoriId)) return;
  tambahTemuan(findings, {
    id: `dokumen:${id}:kategori`,
    jenis: "dokumen",
    judul: "Kategori dokumen tidak dikenal",
    pesan: `Dokumen “${labelDokumen(item)}” memakai kategori “${kategoriId}” yang tidak ada di daftar kategori dokumen.`,
  });
}

function buatDaftarLampiran(daftarCatatan, daftarDokumen, daftarFoto) {
  return [
    ...daftarCatatan.map((item) => ({
      jenis: "catatan",
      item,
      koleksi: KOLEKSI.CATATAN,
      bisaLepas: true,
      label: labelCatatan,
    })),
    ...daftarDokumen.map((item) => ({
      jenis: "dokumen",
      item,
      koleksi: KOLEKSI.DOKUMEN,
      bisaLepas: true,
      label: labelDokumen,
    })),
    ...daftarFoto.map((item) => ({
      jenis: "foto",
      item,
      koleksi: KOLEKSI.FOTO,
      bisaLepas: false,
      label: labelFoto,
    })),
  ];
}

function periksaLampiran(lampiran, petaKegiatan, hasilVerifikasi, findings) {
  const item = lampiran.item;
  const id = String(item?.id || "").trim();
  if (!id) return;
  const label = lampiran.label(item);
  const kegiatanId = String(item?.kegiatanId || "").trim();

  if (!kegiatanId) {
    if (lampiran.jenis === "foto") {
      tambahTemuan(findings, {
        id: `foto:${id}:tanpa-kegiatan`,
        jenis: "foto",
        judul: "Foto tanpa kaitan kegiatan",
        pesan: `Foto “${label}” tidak memiliki kegiatanId. Aturan Firestore mewajibkan foto memiliki kegiatan; pindahkan foto ini ke Tempat Sampah.`,
        tingkat: "danger",
      });
    }
    return;
  }

  let induk = petaKegiatan.get(kegiatanId) || null;
  if (!induk) {
    const hasil = hasilVerifikasi.get(kegiatanId);
    if (!hasil || hasil.status === "galat") return;
    induk = hasil.item;
  }

  if (!induk) {
    const pesanKhusus =
      lampiran.jenis === "foto"
        ? `Aturan Firestore mewajibkan foto memiliki kegiatan. Pindahkan foto “${label}” ke Tempat Sampah atau pulihkan kegiatan induknya.`
        : `Kaitan kegiatan pada ${lampiran.jenis} “${label}” dapat dilepas tanpa menghapus isinya.`;
    tambahTemuan(findings, {
      id: `${lampiran.jenis}:${id}:kegiatan-yatim`,
      jenis: lampiran.jenis,
      judul: "Kaitan kegiatan tidak ditemukan",
      pesan: `${lampiran.jenis === "foto" ? "Foto" : "Data"} “${label}” menunjuk kegiatan ${kegiatanId} yang tidak ditemukan. ${pesanKhusus}`,
      tingkat: "danger",
      perbaikan: lampiran.bisaLepas
        ? {
            aksi: "lepas-kaitan-kegiatan",
            koleksi: lampiran.koleksi,
            id,
            kegiatanId,
          }
        : null,
    });
    return;
  }

  if (induk.dihapusAt) {
    tambahTemuan(findings, {
      id: `${lampiran.jenis}:${id}:induk-sampah`,
      jenis: lampiran.jenis,
      judul: "Kegiatan induk ada di Tempat Sampah",
      pesan: `“${label}” masih terhubung ke kegiatan “${labelKegiatan(induk)}” yang berada di Tempat Sampah. Pulihkan kegiatannya atau pindahkan lampiran ke Tempat Sampah.`,
    });
    return;
  }

  const tanggalLampiran = String(item?.tanggal || "").trim();
  if (!tanggalLampiran) return;
  if (!parseTanggal(tanggalLampiran)) {
    tambahTemuan(findings, {
      id: `${lampiran.jenis}:${id}:tanggal`,
      jenis: lampiran.jenis,
      judul: "Tanggal lampiran tidak valid",
      pesan: `“${label}” memiliki tanggal “${tanggalLampiran}” yang tidak sah.`,
    });
    return;
  }

  if (parseTanggal(induk.tanggal) && !tanggalDalamRentang(induk, tanggalLampiran)) {
    tambahTemuan(findings, {
      id: `${lampiran.jenis}:${id}:tanggal-luar-rentang`,
      jenis: lampiran.jenis,
      judul: "Tanggal lampiran di luar rentang kegiatan",
      pesan: `“${label}” bertanggal ${tanggalLampiran}, sedangkan kegiatan “${labelKegiatan(induk)}” berlangsung ${String(induk.tanggal || "").trim()} sampai ${String(induk.tanggalSelesai || induk.tanggal || "").trim()}.`,
    });
  }
}

async function petakanDenganBatas(daftar, batas, fn) {
  let indeks = 0;
  const pekerja = async () => {
    while (indeks < daftar.length) {
      const posisi = indeks;
      indeks += 1;
      await fn(daftar[posisi]);
    }
  };
  const jumlahPekerja = Math.min(Math.max(1, batas), daftar.length);
  await Promise.all(Array.from({ length: jumlahPekerja }, pekerja));
}

async function verifikasiIndukKegiatan(daftarLampiran, petaKegiatan) {
  const idUnik = Array.from(
    new Set(
      daftarLampiran
        .map((lampiran) => String(lampiran.item?.kegiatanId || "").trim())
        .filter(Boolean)
    )
  ).filter((id) => !petaKegiatan.has(id));

  const akanDiverifikasi = navigator.onLine ? idUnik.slice(0, MAKS_VERIFIKASI_INDUK) : [];
  const hasilVerifikasi = new Map();
  if (akanDiverifikasi.length > 0) {
    await petakanDenganBatas(akanDiverifikasi, KONKURENSI_VERIFIKASI, async (id) => {
      try {
        const item = await ambilSatu(KOLEKSI.KEGIATAN, id);
        hasilVerifikasi.set(id, { status: "ok", item });
      } catch (_err) {
        hasilVerifikasi.set(id, { status: "galat" });
      }
    });
  }

  return {
    idUnik,
    akanDiverifikasi,
    hasilVerifikasi,
    dilewati: navigator.onLine ? idUnik.length - akanDiverifikasi.length : idUnik.length,
  };
}

function susunCatatanPemeriksaan(hasilVerifikasi) {
  const catatan = [];
  const galat = Array.from(hasilVerifikasi.hasilVerifikasi.values()).filter(
    (hasil) => hasil.status === "galat"
  ).length;

  if (!navigator.onLine && hasilVerifikasi.idUnik.length > 0) {
    catatan.push(
      `Perangkat sedang luring; ${hasilVerifikasi.idUnik.length} kaitan kegiatan tidak diverifikasi ke server.`
    );
  } else if (hasilVerifikasi.dilewati > 0) {
    catatan.push(
      `Verifikasi kaitan kegiatan dibatasi agar tidak menghabiskan kuota; ${hasilVerifikasi.dilewati} kaitan belum diverifikasi.`
    );
  }
  if (galat > 0) {
    catatan.push(`${galat} kaitan kegiatan gagal diverifikasi. Coba periksa lagi saat koneksi stabil.`);
  }
  return { catatan, galat };
}

/**
 * Memeriksa kesehatan data yang sudah dimuat.
 * @returns {Promise<{ findings: object[], ringkasan: object, catatan: string[] }>}
 */
export async function periksaKesehatanData() {
  const daftarKegiatan = getDaftarKegiatan();
  const daftarCatatan = getDaftarCatatan();
  const daftarDokumen = getDaftarDokumen();
  const daftarFoto = getDaftarFoto();
  const findings = [];
  const catatan = [];

  if (!isKegiatanSudahDimuat()) catatan.push("Data kegiatan belum dimuat; pemeriksaan kegiatan dilewati.");
  if (!isCatatanSudahDimuat()) catatan.push("Data catatan belum dimuat; pemeriksaan catatan dilewati.");
  if (!isDokumenSudahDimuat()) catatan.push("Data dokumen belum dimuat; pemeriksaan dokumen dilewati.");
  if (!isFotoSudahDimuat()) catatan.push("Data foto belum dimuat; pemeriksaan foto dilewati.");

  const daftarKategoriKegiatan = manajerKategoriKegiatan.getDaftarKategori();
  const daftarKategoriDokumen = manajerKategoriDokumen.getDaftarKategori();
  const himpunanKategoriKegiatan = daftarKategoriKegiatan.length
    ? new Set(daftarKategoriKegiatan.map((kategori) => String(kategori.id)))
    : null;
  const himpunanKategoriDokumen = daftarKategoriDokumen.length
    ? new Set(daftarKategoriDokumen.map((kategori) => String(kategori.id)))
    : null;

  if (!himpunanKategoriKegiatan && daftarKegiatan.some((item) => String(item.kategoriId || "").trim())) {
    catatan.push("Daftar kategori kegiatan belum dimuat; pemeriksaan kategori kegiatan dilewati.");
  }
  if (!himpunanKategoriDokumen && daftarDokumen.some((item) => String(item.kategoriId || "").trim())) {
    catatan.push("Daftar kategori dokumen belum dimuat; pemeriksaan kategori dokumen dilewati.");
  }

  daftarKegiatan.forEach((item) => periksaKegiatan(item, himpunanKategoriKegiatan, findings));
  periksaDuplikatKegiatan(daftarKegiatan, findings);
  daftarDokumen.forEach((item) => periksaKategoriDokumen(item, himpunanKategoriDokumen, findings));

  const petaKegiatan = new Map(
    daftarKegiatan.map((item) => [String(item.id || "").trim(), item]).filter(([id]) => id)
  );
  const daftarLampiran = buatDaftarLampiran(daftarCatatan, daftarDokumen, daftarFoto);
  const hasilVerifikasi = await verifikasiIndukKegiatan(daftarLampiran, petaKegiatan);
  daftarLampiran.forEach((lampiran) =>
    periksaLampiran(lampiran, petaKegiatan, hasilVerifikasi.hasilVerifikasi, findings)
  );

  const { catatan: catatanTambahan, galat } = susunCatatanPemeriksaan(hasilVerifikasi);
  catatan.push(...catatanTambahan);

  return {
    findings,
    ringkasan: {
      kegiatan: daftarKegiatan.length,
      catatan: daftarCatatan.length,
      dokumen: daftarDokumen.length,
      foto: daftarFoto.length,
      indukDiverifikasi: hasilVerifikasi.akanDiverifikasi.length,
      indukDilewati: hasilVerifikasi.dilewati,
      indukGalat: galat,
    },
    catatan,
  };
}

/**
 * Melepas kaitan kegiatan yang yatim pada catatan atau dokumen.
 * Tidak dipakai untuk foto karena aturan Firestore mewajibkan foto ber-kegiatanId.
 */
export async function lepasKaitanKegiatan(temuan) {
  const perbaikan = temuan?.perbaikan;
  if (!perbaikan || perbaikan.aksi !== "lepas-kaitan-kegiatan") {
    throw new Error("Temuan ini tidak memiliki perbaikan yang didukung.");
  }
  if (perbaikan.koleksi !== KOLEKSI.CATATAN && perbaikan.koleksi !== KOLEKSI.DOKUMEN) {
    throw new Error("Kaitan kegiatan hanya dapat dilepas dari catatan atau dokumen.");
  }
  const id = String(perbaikan.id || "").trim();
  if (!id) throw new Error("ID data yang akan diperbaiki tidak valid.");
  const kegiatanId = String(perbaikan.kegiatanId || "").trim();
  if (!kegiatanId) throw new Error("Kaitan kegiatan pada temuan ini tidak valid.");

  // Verifikasi ulang tepat sebelum menulis. Data bisa berubah di tab atau
  // perangkat lain setelah pemeriksaan; jangan menghapus kaitan yang sudah
  // diperbaiki atau kaitan baru yang berbeda dari temuan.
  const [itemSekarang, indukSekarang] = await Promise.all([
    ambilSatu(perbaikan.koleksi, id),
    ambilSatu(KOLEKSI.KEGIATAN, kegiatanId),
  ]);
  if (!itemSekarang) {
    throw new Error(
      "Data sudah tidak ditemukan. Tekan Periksa Data untuk memperbarui daftar temuan."
    );
  }
  const kegiatanSekarang = String(itemSekarang.kegiatanId || "").trim();
  if (!kegiatanSekarang) return true;
  if (kegiatanSekarang !== kegiatanId) {
    throw new Error(
      "Kaitan kegiatan sudah berubah sejak pemeriksaan. Tekan Periksa Data untuk memperbarui daftar temuan."
    );
  }
  if (indukSekarang) {
    throw new Error(
      "Kegiatan induk sekarang ditemukan. Kaitan tidak dilepas; tekan Periksa Data untuk memperbarui daftar temuan."
    );
  }

  await perbaruiItem(perbaikan.koleksi, id, {
    kegiatanId: "",
    updatedAt: new Date().toISOString(),
  });
  return true;
}