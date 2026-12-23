// Versi ini harus sama dengan VERSI_CADANGAN_SW di js/config/constants.js
const VERSION = "agenda-arsip-v2.20.0";

// Nama cache dan path titipan share target juga ditulis di
// js/config/constants.js (SW klasik tidak dapat mengimpor konstanta modul).
const CACHE_SHARE_TARGET = "agenda-arsip-share-target";
const PATH_CACHE_SHARE_TARGET = "/__share-target-payload__";
const AKSI_SHARE_TARGET = "/?aksi=catatan-baru-share";

const APP_SHELL = [
  "/",
  "/index.html",
  "/manifest.webmanifest",
  "/css/style.css",
  "/js/boot-tema.js",
  "/js/jaring-sesi.js",
  "/js/util-html.js",
  "/js/main.js",
  "/js/services/firestoreService.js",
  "/js/services/firestoreRepository.js",
  "/js/services/pemakaianLokalFirestore.js",
  "/js/config/constants.js",
  "/js/config/firebase.js",
  "/js/pencarian-global.js",
  "/js/pencarian/kueri.js",
  "/js/pencarian/riwayat.js",
  "/js/pencarian/state.js",
  "/js/pencarian/data.js",
  "/js/pencarian/tampilan.js",
  "/js/pencarian/hasil.js",
  "/js/pencarian/dialog.js",
  "/js/pencarian/pilihan.js",
  "/js/pencarian/pintasan.js",
  "/js/pencarian/controller.js",
  "/js/bantuan-pintasan.js",
  "/js/lencana-aplikasi.js",
  "/js/share-target.js",
  "/js/pwa.js",
  "/js/keluar-otomatis.js",
  "/js/services/authService.js",
  "/js/services/kriptoService.js",
  "/js/util-tanggal.js",
  "/js/jam-acuan.js",
  "/js/lampiran-hari.js",
  "/js/hari-libur.js",
  "/js/tema.js",
  "/js/sidebar/menu-bagian.js",
  "/js/sidebar/gulir.js",
  "/js/sidebar/status-koneksi.js",
  "/js/sidebar/akun.js",
  "/js/sidebar/drawer.js",
  "/js/sidebar/tooltip.js",
  "/js/sidebar/navigasi.js",
  "/js/sidebar.js",
  "/js/shared/toast.js",
  "/js/shared/dikte-suara.js",
  "/js/shared/menu-aksi.js",
  "/js/filter-panel.js",
  "/js/timeline-harian.js",
  "/js/jadwal.js",
  "/js/jadwal/format.js",
  "/js/jadwal/state.js",
  "/js/jadwal/kerangka.js",
  "/js/jadwal/panel-tanggal.js",
  "/js/jadwal/kalender.js",
  "/js/jadwal/agenda.js",
  "/js/jadwal/detail.js",
  "/js/jadwal/controller.js",
  "/js/services/driveService.js",
  "/js/services/sheetsService.js",
  "/js/templat-dokumen.js",
  "/js/modules/sampah/format.js",
  "/js/modules/sampah/normalisasi.js",
  "/js/modules/sampah/inti.js",
  "/js/modules/sampah/hapus.js",
  "/js/modules/sampah/langganan.js",
  "/js/modules/sampah/state.js",
  "/js/modules/sampah/view.js",
  "/js/modules/sampah/controller.js",
  "/js/modules/sampah/index.js",
  "/js/modules/dashboard/state.js",
  "/js/modules/dashboard/view.js",
  "/js/modules/dashboard/controller.js",
  "/js/modules/dashboard/index.js",
  "/js/modules/pengaturan/libur.js",
  "/js/modules/pengaturan/cadangan.js",
  "/js/modules/pengaturan/state.js",
  "/js/modules/pengaturan/pemeriksa-kesehatan.js",
  "/js/modules/pengaturan/view.js",
  "/js/modules/pengaturan/controller.js",
  "/js/modules/pengaturan/index.js",
  "/js/modules/dokumen/inti.js",
  "/js/modules/dokumen/kueri.js",
  "/js/modules/dokumen/langganan.js",
  "/js/modules/dokumen/state.js",
  "/js/modules/dokumen/format.js",
  "/js/modules/dokumen/folder.js",
  "/js/modules/dokumen/unggah-kegiatan.js",
  "/js/modules/dokumen/view.js",
  "/js/modules/dokumen/controller.js",
  "/js/modules/dokumen/kegiatan-view.js",
  "/js/modules/dokumen/proyek-view.js",
  "/js/modules/dokumen/index.js",
  "/js/modules/kegiatan/inti.js",
  "/js/modules/kegiatan/kueri.js",
  "/js/modules/kegiatan/langganan.js",
  "/js/modules/kegiatan/otomatis.js",
  "/js/modules/kegiatan/preferensi-otomatis.js",
  "/js/modules/kegiatan/state.js",
  "/js/modules/kegiatan/format.js",
  "/js/modules/kegiatan/kartu.js",
  "/js/modules/kegiatan/view.js",
  "/js/modules/kegiatan/controller.js",
  "/js/modules/kegiatan/index.js",
  "/js/modules/proyek/state.js",
  "/js/modules/proyek/format.js",
  "/js/modules/proyek/otomatis.js",
  "/js/modules/proyek/kartu.js",
  "/js/modules/proyek/kalender.js",
  "/js/modules/proyek/view.js",
  "/js/modules/proyek/controller.js",
  "/js/modules/proyek/index.js",
  "/js/modules/catatan/inti.js",
  "/js/modules/catatan/mutasi.js",
  "/js/modules/catatan/kueri.js",
  "/js/modules/catatan/langganan.js",
  "/js/modules/catatan/state.js",
  "/js/modules/catatan/format.js",
  "/js/modules/catatan/view.js",
  "/js/modules/catatan/controller.js",
  "/js/modules/catatan/index.js",
  "/js/modules/laporan/inti.js",
  "/js/modules/laporan/sumber.js",
  "/js/modules/laporan/penyusun.js",
  "/js/modules/laporan/penyusun-jenis.js",
  "/js/modules/laporan/penyusun-rekap.js",
  "/js/modules/laporan/opsi-kategori.js",
  "/js/modules/laporan/riwayat.js",
  "/js/modules/laporan/state.js",
  "/js/modules/laporan/format.js",
  "/js/modules/laporan/view.js",
  "/js/modules/laporan/controller.js",
  "/js/modules/laporan/index.js",
  "/js/modules/foto/state.js",
  "/js/modules/foto/kompresi.js",
  "/js/modules/foto/view.js",
  "/js/modules/foto/controller.js",
  "/js/modules/foto/index.js",
  "/js/modules/lokasi/state.js",
  "/js/modules/lokasi/view.js",
  "/js/modules/lokasi/controller.js",
  "/js/modules/lokasi/index.js",
  "/js/modules/brankas/inti.js",
  "/js/modules/brankas/view.js",
  "/js/modules/brankas/controller.js",
  "/js/modules/brankas/index.js",
  "/js/modules/rahasia/inti.js",
  "/js/modules/rahasia/view.js",
  "/js/modules/rahasia/controller.js",
  "/js/modules/rahasia/index.js",
  "/js/modules/kategori/inti.js",
  "/js/modules/kategori/langganan.js",
  "/js/modules/kategori/mutasi.js",
  "/js/modules/kategori/format.js",
  "/js/modules/kategori/state.js",
  "/js/modules/kategori/view.js",
  "/js/modules/kategori/controller.js",
  "/js/modules/kategori/index.js",
  "/icons/ikon.svg",
  "/icons/favicon.svg",
  "/icons/favicon-32.png",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/icon-maskable-512.png",
  "/icons/apple-touch-icon.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(VERSION)
      .then((cache) =>
        cache.addAll(
          APP_SHELL.map((url) => new Request(url, { cache: "reload" })),
        ),
      ),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== VERSION && key !== CACHE_SHARE_TARGET)
            .map((oldKey) => caches.delete(oldKey)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

// Menitipkan isi bagikan dari aplikasi lain ke Cache API. Data ini hanya
// dibaca sekali oleh js/share-target.js lalu dihapus. Batas panjang menjaga
// cache tetap kecil meskipun aplikasi sumber mengirim teks sangat panjang.
async function simpanPayloadShareTarget(request) {
  try {
    const cache = await caches.open(CACHE_SHARE_TARGET);
    const kunci = new Request(
      new URL(PATH_CACHE_SHARE_TARGET, self.location.origin).href,
    );
    // Buang titipan lama lebih dulu. Bila form baru gagal dibaca, form catatan
    // harus terbuka kosong, bukan memakai isi bagikan sebelumnya.
    await cache.delete(kunci);

    const data = await request.formData();
    const payload = {
      title: String(data.get("title") || "").slice(0, 160),
      text: String(data.get("text") || "").slice(0, 100000),
      url: String(data.get("url") || "").slice(0, 2000),
    };
    await cache.put(
      kunci,
      new Response(JSON.stringify(payload), {
        headers: { "Content-Type": "application/json" },
      }),
    );
  } catch (_err) {
    // Form tidak terbaca: tetap lanjutkan pengalihan ke form catatan kosong.
  }
}

self.addEventListener("fetch", (event) => {
  const { request } = event;

  // Web Share Target (v1.8.81): POST multipart ke /share-target. Tangani
  // sebelum aturan metode GET di bawah agar permintaan tidak diabaikan.
  if (request.method === "POST") {
    let urlPost;
    try {
      urlPost = new URL(request.url);
    } catch (_err) {
      return;
    }
    if (
      urlPost.origin === self.location.origin &&
      urlPost.pathname === "/share-target"
    ) {
      event.respondWith(
        (async () => {
          await simpanPayloadShareTarget(request);
          return Response.redirect(
            new URL(AKSI_SHARE_TARGET, self.location.origin).href,
            303,
          );
        })(),
      );
    }
    return;
  }

  if (request.method !== "GET") {
    return;
  }

  let url;
  try {
    url = new URL(request.url);
  } catch (_err) {
    return;
  }

  // JANGAN mencegat path Firebase Auth/Hosting helper, Google APIs, dan Google Accounts (GIS)
  if (
    url.pathname.startsWith("/__/") ||
    url.hostname === "googleapis.com" ||
    url.hostname.endsWith(".googleapis.com") ||
    url.hostname === "accounts.google.com" ||
    url.hostname.endsWith(".accounts.google.com")
  ) {
    return;
  }

  // Cache dulu (Cache-First) untuk SDK dari www.gstatic.com/firebasejs/
  if (
    url.hostname === "www.gstatic.com" &&
    url.pathname.startsWith("/firebasejs/")
  ) {
    event.respondWith(
      caches.open(VERSION).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) {
          return cached;
        }
        const networkResponse = await fetch(request);
        if (networkResponse && networkResponse.ok) {
          cache.put(request, networkResponse.clone());
        }
        return networkResponse;
      }),
    );
    return;
  }

  // Hanya tangani file milik aplikasi sendiri (same-origin) dengan strategi Jaringan Dulu lalu Cadangan Cache
  if (url.origin === self.location.origin) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(VERSION);
        try {
          const networkResponse = await fetch(request, { cache: "no-cache" });
          if (networkResponse && networkResponse.ok) {
            cache.put(request, networkResponse.clone());
          }
          return networkResponse;
        } catch (_err) {
          const cached = await cache.match(request, { ignoreSearch: true });
          if (cached) {
            return cached;
          }
          if (request.mode === "navigate") {
            const fallbackIndex = await cache.match("/index.html");
            if (fallbackIndex) {
              return fallbackIndex;
            }
          }
          throw _err;
        }
      })(),
    );
  }
});