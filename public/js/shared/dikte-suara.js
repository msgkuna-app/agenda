/**
 * Dikte Suara ke Isian Teks (v2.14.0 — RENCANA butir 36)
 * Membungkus Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`) agar
 * isian teks panjang dapat diisi dengan bicara. Tanpa backend dan tanpa layanan
 * berbayar: pengenalan suara dilakukan peramban, lalu hasil akhirnya disisipkan ke
 * `<textarea>` pada posisi kursor. Isian tetap disimpan lewat tombol Simpan biasa.
 *
 * Aturan: berkas ini hanya mengurus mikrofon dan penyisipan teks. Tidak memasang
 * pendengar klik sendiri dan tidak menyentuh penyimpanan data aplikasi.
 */

/** Bahasa pengenalan suara; aplikasi berbahasa Indonesia. */
const BAHASA_DIKTE = "id-ID";

/** Jeda sebelum mencoba menyalakan ulang sesi yang berhenti sendiri (ms). */
const JEDA_MULAI_ULANG_MS = 400;

/** Batas percobaan mulai ulang berturut-turut agar tidak berputar tanpa henti. */
const MAKS_MULAI_ULANG = 40;

/**
 * @returns {boolean} apakah peramban ini mendukung dikte suara.
 */
export function dikteDidukung() {
  if (typeof window === "undefined") return false;
  return Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
}

/** Pesan Indonesia untuk kode galat Web Speech API. */
function pesanGalatDikte(kode) {
  switch (kode) {
    case "not-allowed":
    case "service-not-allowed":
      return "Izin mikrofon ditolak. Izinkan akses mikrofon di pengaturan peramban, lalu coba lagi.";
    case "audio-capture":
      return "Mikrofon tidak ditemukan. Periksa perangkat atau izin mikrofon peramban.";
    case "no-speech":
      return "Tidak ada suara terdeteksi. Dekatkan mikrofon dan bicara lebih jelas.";
    case "network":
      return "Pengenalan suara memerlukan sambungan internet. Periksa jaringan lalu coba lagi.";
    case "language-not-supported":
      return "Bahasa Indonesia belum didukung peramban ini untuk dikte suara.";
    default:
      return "Dikte suara berhenti karena kendala peramban. Coba nyalakan lagi.";
  }
}

/**
 * Menyisipkan teks pada posisi kursor di dalam `<textarea>`, dengan spasi pemisah
 * bila karakter sebelumnya bukan spasi/awal baris. Fokus dan kursor dikembalikan
 * ke ujung teks yang baru disisipkan.
 */
function sisipkanKeTextarea(textarea, teks) {
  const potongan = String(teks || "").replace(/\s+/g, " ").trim();
  if (!potongan) return;

  const awal = typeof textarea.selectionStart === "number" ? textarea.selectionStart : textarea.value.length;
  const akhir = typeof textarea.selectionEnd === "number" ? textarea.selectionEnd : textarea.value.length;
  const sebelum = textarea.value.slice(0, awal);
  const sesudah = textarea.value.slice(akhir);
  const perluSpasiDepan = sebelum.length > 0 && !/\s$/.test(sebelum);
  const perluSpasiBelakang = sesudah.length > 0 && !/^\s/.test(sesudah);

  const baru = `${sebelum}${perluSpasiDepan ? " " : ""}${potongan}${perluSpasiBelakang ? " " : ""}${sesudah}`;
  // Hormati `maxlength` isian: penyisipan lewat skrip tidak dibatasi peramban,
  // jadi teks dipotong di sini agar penyimpanan tidak ditolak aturan Firestore.
  const batas = textarea.maxLength;
  const nilaiAkhir = batas > 0 && baru.length > batas ? baru.slice(0, batas) : baru;
  textarea.value = nilaiAkhir;

  const posisi = Math.min(sebelum.length + (perluSpasiDepan ? 1 : 0) + potongan.length, nilaiAkhir.length);
  try {
    textarea.setSelectionRange(posisi, posisi);
  } catch (_e) {
    // Abaikan peramban yang menolak setSelectionRange
  }
  textarea.dispatchEvent(new Event("input", { bubbles: true }));
}

/**
 * Membuat pengendali dikte suara untuk satu isian teks.
 *
 * @param {object} opsi
 * @param {HTMLTextAreaElement} opsi.teksarea - isian tujuan hasil dikte.
 * @param {(aktif: boolean) => void} [opsi.saatBerubah] - dipanggil saat sesi nyala/mati.
 * @param {(pesan: string, tipe: "info"|"galat") => void} [opsi.saatStatus] - pesan status.
 * @returns {{ didukung: boolean, aktif: () => boolean, mulai: () => boolean, hentikan: () => void, alihkan: () => void, lepas: () => void }}
 */
export function buatDikteSuara({ teksarea, saatBerubah, saatStatus } = {}) {
  const Perekam = typeof window === "undefined" ? null : window.SpeechRecognition || window.webkitSpeechRecognition;
  const didukung = Boolean(Perekam && teksarea);

  let recognition = null;
  let aktif = false;
  let mulaiUlang = 0;
  let timerMulaiUlang = null;
  let galatIzin = false;

  const laporStatus = (pesan, tipe = "info") => {
    if (typeof saatStatus === "function") saatStatus(pesan, tipe);
  };

  const beritahu = (nyala) => {
    if (typeof saatBerubah === "function") saatBerubah(nyala);
  };

  function batalkanTimer() {
    if (timerMulaiUlang !== null) {
      clearTimeout(timerMulaiUlang);
      timerMulaiUlang = null;
    }
  }

  function buatPerekam() {
    const r = new Perekam();
    r.lang = BAHASA_DIKTE;
    r.continuous = true;
    r.interimResults = true;
    r.maxAlternatives = 1;

    r.onresult = (event) => {
      let sementara = "";
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const hasil = event.results[i];
        const teks = hasil[0] ? hasil[0].transcript : "";
        if (hasil.isFinal) {
          sisipkanKeTextarea(teksarea, teks);
          mulaiUlang = 0;
        } else {
          sementara += teks;
        }
      }
      if (sementara.trim()) {
        laporStatus(`Mendengar: ${sementara.trim()}`);
      }
    };

    r.onerror = (event) => {
      const kode = event && event.error ? event.error : "";
      if (kode === "aborted") return;
      if (kode === "not-allowed" || kode === "service-not-allowed") {
        galatIzin = true;
        aktif = false;
        beritahu(false);
      }
      if (kode === "no-speech") {
        // Bukan galat sungguhan: sesi akan dinyalakan ulang oleh onend.
        laporStatus("Belum ada suara. Silakan bicara...");
        return;
      }
      laporStatus(pesanGalatDikte(kode), "galat");
    };

    r.onend = () => {
      if (!aktif) return;
      // Peramban menghentikan sesi sendiri setelah jeda; nyalakan ulang selama
      // pengguna masih menginginkan dikte. Galat izin tidak dicoba ulang.
      if (galatIzin || mulaiUlang >= MAKS_MULAI_ULANG) {
        aktif = false;
        beritahu(false);
        laporStatus(
          galatIzin
            ? pesanGalatDikte("not-allowed")
            : "Dikte suara berhenti setelah terlalu lama tanpa hasil. Nyalakan lagi bila perlu.",
          galatIzin ? "galat" : "info"
        );
        return;
      }
      mulaiUlang += 1;
      batalkanTimer();
      timerMulaiUlang = setTimeout(() => {
        timerMulaiUlang = null;
        if (!aktif) return;
        try {
          recognition.start();
        } catch (_e) {
          aktif = false;
          beritahu(false);
          laporStatus(pesanGalatDikte(""), "galat");
        }
      }, JEDA_MULAI_ULANG_MS);
    };

    return r;
  }

  function mulai() {
    if (!didukung) {
      laporStatus("Peramban ini belum mendukung dikte suara. Isian tetap dapat diketik.", "galat");
      return false;
    }
    if (aktif) return true;
    galatIzin = false;
    mulaiUlang = 0;
    if (!recognition) recognition = buatPerekam();
    try {
      recognition.start();
    } catch (_e) {
      // start() melempar bila sesi sebelumnya belum benar-benar berhenti.
      laporStatus("Mikrofon sedang sibuk. Tunggu sebentar lalu coba lagi.", "galat");
      return false;
    }
    aktif = true;
    beritahu(true);
    laporStatus("Mendengarkan... bicara untuk mengisi catatan.");
    return true;
  }

  function hentikan() {
    batalkanTimer();
    const sebelumnya = aktif;
    aktif = false;
    if (recognition) {
      try {
        recognition.stop();
      } catch (_e) {
        // Abaikan: sesi memang sudah berhenti.
      }
    }
    if (sebelumnya) {
      beritahu(false);
      laporStatus("Dikte suara dimatikan.");
    }
  }

  function alihkan() {
    if (aktif) {
      hentikan();
      return;
    }
    mulai();
  }

  /** Menghentikan sesi tanpa memanggil callback status (dipakai saat modal ditutup). */
  function lepas() {
    batalkanTimer();
    aktif = false;
    if (recognition) {
      try {
        recognition.abort();
      } catch (_e) {
        // Abaikan
      }
      recognition.onresult = null;
      recognition.onerror = null;
      recognition.onend = null;
      recognition = null;
    }
  }

  return {
    didukung,
    aktif: () => aktif,
    mulai,
    hentikan,
    alihkan,
    lepas
  };
}
