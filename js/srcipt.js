// Ambil elemen Kompas (diambil di awal agar bisa diakses semua fungsi)
const arrow = document.getElementById("arrow");
const arahDerajat = document.getElementById("arah-derajat");

// Variabel Global untuk menyimpan lokasi & zona waktu
let userLatitude = null;
let userLongitude = null;
let cityTimezone = "Asia/Jakarta"; // Default Timezone untuk Jakarta

// Koordinat Ka'bah (Mekkah)
const KAABAH_LAT = 21.4225;
const KAABAH_LON = 39.8262;

// Inisialisasi jadwal (akan diisi saat loadJadwalSholat berhasil)
let jadwal = {};

/* ==========================================================
    API & UTILITIES
    ========================================================== */

/**
 * Mendapatkan Zona Waktu dari koordinat.
 */
async function getTimezone(lat, lon) {
  try {
    // Menggunakan API Timezone dari Google Time Zone API (perlu API key, tapi saya pakai yang sederhana dulu)
    // Atau menggunakan BigDataCloud yang sudah dipakai untuk reverse geocoding
    const response = await fetch(
      `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=id`
    );
    const data = await response.json();
    return data.timeZone.name || "Asia/Jakarta"; // Default ke Jakarta jika gagal
  } catch (error) {
    console.error("Gagal mengambil timezone:", error);
    return "Asia/Jakarta";
  }
}

/**
 * Mendapatkan Tanggal Hijriah dari API.
 */
async function getHijriahDate() {
  try {
    const response = await fetch("https://api.aladhan.com/v1/gregorianToHijri");
    const data = await response.json();
    if (data && data.data) {
      const hijri = data.data.hijri;
      return `${hijri.day} ${hijri.month.en} ${hijri.year} H`;
    }
    return "-- Hijriah --";
  } catch (error) {
    console.error("Gagal mengambil tanggal Hijriah:", error);
    return "-- Hijriah --";
  }
}

/**
 * Mendapatkan jadwal sholat dari API.
 */
async function getPrayerTimes(lat, lon) {
  const today = new Date();
  const year = today.getFullYear();
  const month = today.getMonth() + 1;
  const date = today.getDate();

  const API_URL = `https://api.aladhan.com/v1/calendar/${year}/${month}?latitude=${lat}&longitude=${lon}&method=11`;

  try {
    const response = await fetch(API_URL);
    const data = await response.json();

    if (data.code === 200 && data.data && data.data.length > 0) {
      const dailyData = data.data.find((d) => d.date.gregorian.day == date);

      if (dailyData) {
        const times = dailyData.timings;
        return {
          Subuh: times.Fajr.split(" ")[0],
          Dzuhur: times.Dhuhr.split(" ")[0],
          Ashar: times.Asr.split(" ")[0],
          Maghrib: times.Maghrib.split(" ")[0],
          Isya: times.Isha.split(" ")[0],
        };
      }
    }
    return null;
  } catch (error) {
    console.error("Gagal mengambil data jadwal sholat:", error);
    return null;
  }
}

/**
 * Fungsi utama untuk memuat dan menampilkan jadwal sholat.
 */
async function loadJadwalSholat(cityName, lat, lon) {
  const lokasiElement = document.getElementById("lokasi"); // Tampilkan loading state

  document.getElementById("subuh").textContent = "--:--";
  document.getElementById("dzuhur").textContent = "--:--";
  document.getElementById("ashar").textContent = "--:--";
  document.getElementById("maghrib").textContent = "--:--";
  document.getElementById("isya").textContent = "--:--";
  document.getElementById("live-clock").textContent = "Memuat...";
  document.getElementById("tanggal-hari-ini").textContent = "Memuat...";
  document.getElementById("tanggal-hijriah").textContent = "-- Hijriah --";
  lokasiElement.textContent = `Memuat jadwal untuk ${cityName}...`;

  // 1. Ambil Zona Waktu dan Tanggal Hijriah (Asynchronous)
  const [newTimezone, hijriahDate] = await Promise.all([
    getTimezone(lat, lon),
    getHijriahDate(),
  ]);

  // Update variabel global
  cityTimezone = newTimezone;
  document.getElementById("tanggal-hijriah").textContent = hijriahDate; // 2. Ambil data jadwal dari API

  const newJadwal = await getPrayerTimes(lat, lon);

  if (newJadwal) {
    // Update variabel global jadwal dan elemen HTML
    jadwal = newJadwal;

    document.getElementById("subuh").textContent = jadwal.Subuh;
    document.getElementById("dzuhur").textContent = jadwal.Dzuhur;
    document.getElementById("ashar").textContent = jadwal.Ashar;
    document.getElementById("maghrib").textContent = jadwal.Maghrib;
    document.getElementById("isya").textContent = jadwal.Isya; // Update variabel global lokasi

    userLatitude = parseFloat(lat);
    userLongitude = parseFloat(lon);
    lokasiElement.textContent = cityName;

    // Mulai/Perbarui jam dan countdown
    updateClockAndDate();
    hitungCountdown();
  } else {
    lokasiElement.textContent = `Gagal memuat jadwal untuk ${cityName}. Coba lagi!`;
  }
}

/* ==========================================================
    📍 DETEKSI LOKASI OTOMATIS (BigDataCloud API)
    ========================================================== */
async function detectLocation() {
  // ... (Fungsi detectLocation tidak berubah, hanya memanggil loadJadwalSholat) ...
  const detectButton = document.getElementById("detect-location-button");
  const originalText = detectButton.textContent;
  detectButton.textContent = "Mendeteksi...";
  detectButton.disabled = true;

  if (!navigator.geolocation) {
    document.getElementById("lokasi").textContent =
      "Geolokasi tidak didukung browser ini.";
    detectButton.textContent = originalText;
    detectButton.disabled = false;
    return;
  }

  navigator.geolocation.getCurrentPosition(
    async (position) => {
      const { latitude, longitude } = position.coords;

      let cityName = `Lokasi Saat Ini (${latitude.toFixed(
        2
      )}, ${longitude.toFixed(2)})`; // Default
      try {
        // Reverse Geocoding untuk mendapatkan nama kota
        const response = await fetch(
          `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=id`
        );
        const data = await response.json();
        cityName =
          data.city ||
          data.locality ||
          data.principalSubdivision ||
          "Lokasi Saat Ini";
      } catch {
        // Biarkan cityName tetap default jika gagal
      } // 🔑 Panggil fungsi utama untuk memuat jadwal

      loadJadwalSholat(cityName, latitude, longitude);

      detectButton.textContent = originalText;
      detectButton.disabled = false;
    },
    () => {
      document.getElementById("lokasi").textContent = "Izin lokasi ditolak";
      detectButton.textContent = originalText;
      detectButton.disabled = false;
    }
  );
}

/* ==========================================================
    🔍 PENCARIAN KOTA (OpenStreetMap Nominatim)
    ========================================================== */
const searchInput = document.getElementById("search-input");
const searchButton = document.getElementById("search-button");
const searchResults = document.getElementById("search-results");

searchButton.addEventListener("click", async () => {
  // ... (Fungsi pencarian tidak berubah, hanya memanggil loadJadwalSholat) ...
  const query = searchInput.value.trim();

  searchResults.innerHTML =
    '<div class="search-item disabled">Mencari...</div>';
  searchResults.style.display = "block";
  searchButton.disabled = true;

  if (query.length < 3) {
    searchResults.innerHTML = `<div class="search-item disabled">Masukkan minimal 3 karakter kota.</div>`;
    searchButton.disabled = false;
    return;
  }

  try {
    const response = await fetch(
      `https://nominatim.openstreetmap.org/search?city=${query}&countrycodes=id&format=json&addressdetails=1&limit=5&featuretype=city`
    );
    const results = await response.json();

    if (results.length === 0) {
      searchResults.innerHTML = `<div class="search-item disabled">Kota tidak ditemukan di Indonesia.</div>`;
    } else {
      searchResults.innerHTML = results
        .map((r) => {
          const cityDisplayName =
            r.address.city || r.address.town || r.display_name.split(",")[0];
          return `
 <div class="search-item" data-lat="${r.lat}" data-lon="${
            r.lon
          }" data-city="${cityDisplayName}">
 ${cityDisplayName} (${r.address.state || "Indonesia"})
 </div>
 `;
        })
        .join("");
    }

    searchResults.style.display = "block";

    document.querySelectorAll(".search-item").forEach((item) => {
      item.addEventListener("click", () => {
        const cityName = item.dataset.city;
        const lat = item.dataset.lat;
        const lon = item.dataset.lon;

        loadJadwalSholat(cityName, lat, lon);

        searchInput.value = cityName;
        searchResults.innerHTML = "";
        searchResults.style.display = "none";
      });
    });
  } catch (error) {
    console.error("Gagal mencari kota:", error);
    searchResults.innerHTML = `<div class="search-item disabled">Terjadi kesalahan saat pencarian.</div>`;
  } finally {
    searchButton.disabled = false;
  }
});

// Tutup dropdown jika klik di luar area pencarian
document.addEventListener("click", (e) => {
  if (
    searchResults &&
    !searchResults.contains(e.target) &&
    e.target !== searchInput &&
    e.target !== searchButton
  ) {
    searchResults.style.display = "none";
  }
});

/* ==========================================================
    ⏰ COUNTDOWN & WAKTU SHOLAT AKTIF
    ========================================================== */

// Daftar waktu sholat
const prayerNames = ["Subuh", "Dzuhur", "Ashar", "Maghrib", "Isya"];

// ✅ Fungsi baru untuk menandai Sholat yang sedang aktif
function updateActivePrayer() {
  if (Object.keys(jadwal).length === 0) return;

  // Hapus kelas aktif dari semua card
  document.querySelectorAll(".card").forEach((card) => {
    card.classList.remove("active-prayer");
  });

  const now = new Date(
    new Date().toLocaleString("en-US", { timeZone: cityTimezone })
  );
  const nowTime = now.getHours() * 60 + now.getMinutes();
  const activeDurationMinutes = 15; // Sholat dianggap aktif selama 15 menit

  for (const name of prayerNames) {
    if (!jadwal[name] || jadwal[name] === "--:--") continue;

    const [h, m] = jadwal[name].split(":").map(Number);
    const prayerStartTime = h * 60 + m;
    const prayerEndTime = prayerStartTime + activeDurationMinutes;

    // Cek jika waktu sekarang ada di antara waktu mulai sholat dan waktu berakhir
    if (nowTime >= prayerStartTime && nowTime < prayerEndTime) {
      const card = document.querySelector(`.card[data-prayer="${name}"]`);
      if (card) {
        card.classList.add("active-prayer");
      }
      return; // Hanya satu sholat yang bisa aktif pada satu waktu
    }
  }
}

function hitungCountdown() {
  // Dipanggil setiap detik
  if (Object.keys(jadwal).length === 0) return;

  // Gunakan waktu kota yang dicari
  const now = new Date(
    new Date().toLocaleString("en-US", { timeZone: cityTimezone })
  );

  // Update indikator sholat aktif
  updateActivePrayer();

  const waktu = prayerNames
    .map((name) => ({ nama: name, jam: jadwal[name] }))
    .filter((w) => w.jam && w.jam !== "--:--");

  if (waktu.length === 0) return;

  let next =
    waktu.find((w) => {
      const [h, m] = w.jam.split(":").map(Number);
      const waktuSholat = new Date(now); // Clone current city time
      waktuSholat.setHours(h, m, 0, 0);
      return waktuSholat > now;
    }) || waktu[0];

  const nextPrayerNameEl = document.getElementById("next-prayer-name");
  if (nextPrayerNameEl) nextPrayerNameEl.textContent = next.nama;

  const [jam, menit] = next.jam.split(":").map(Number);
  const target = new Date(now); // Clone current city time
  target.setHours(jam, menit, 0, 0);

  if (target < now) target.setDate(target.getDate() + 1);

  const selisih = target - now;
  const s = Math.floor((selisih / 1000) % 60);
  const m = Math.floor((selisih / 1000 / 60) % 60);
  const h = Math.floor((selisih / 1000 / 3600) % 24);

  const countdownEl = document.getElementById("countdown-timer");
  if (countdownEl) {
    countdownEl.textContent = `${String(h).padStart(2, "0")}:${String(
      m
    ).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }
}
setInterval(hitungCountdown, 1000); // Countdown dan update Active Prayer
// hitungCountdown akan dipanggil setelah jadwal dimuat

/* ==========================================================
    🧭 KOMPAS ARAH KIBLAT
    ========================================================== */
// ... (Fungsi Kiblat tidak diubah) ...
function hitungArahKiblat(lat, lon) {
  const rad = Math.PI / 180;
  const dLon = (KAABAH_LON - lon) * rad;
  const y = Math.sin(dLon);
  const x =
    Math.cos(lat * rad) * Math.tan(KAABAH_LAT * rad) -
    Math.sin(lat * rad) * Math.cos(dLon);
  return (Math.atan2(y, x) / rad + 360) % 360;
}

function mulaiKompas(lat, lon) {
  const kiblat = hitungArahKiblat(lat, lon);

  if (!arrow || !arahDerajat) return;

  arahDerajat.textContent = `Arah Kiblat: ${kiblat.toFixed(
    1
  )}°. Kalibrasi kompas...`;

  window.removeEventListener("deviceorientation", handleDeviceOrientation);
  window.addEventListener("deviceorientation", handleDeviceOrientation);

  function handleDeviceOrientation(event) {
    let heading;

    if (event.webkitCompassHeading) {
      heading = event.webkitCompassHeading; // iOS
    } else if (event.alpha != null) {
      heading = 360 - event.alpha; // Android (membalik alpha untuk heading utara)
    }

    if (heading != null) {
      const arah = (kiblat - heading + 360) % 360;
      arrow.style.transform = `rotate(${arah}deg)`;
      arahDerajat.textContent = `Arah Kiblat: ${kiblat.toFixed(
        1
      )}° | Putar ke: ${arah.toFixed(1)}°`;
    } else {
      arahDerajat.textContent =
        "Sensor kompas tidak tersedia di perangkat ini. Coba di ponsel yang mendukung sensor orientation.";
    }
  }
}

function mintaIzinDanMulai() {
  if (!arahDerajat) return;

  if (userLatitude === null || userLongitude === null) {
    arahDerajat.textContent =
      "Mendapatkan lokasi dulu... Tekan tombol 'Gunakan Lokasi Saat Ini' atau cari kota.";
    return;
  }

  arahDerajat.textContent = "Meminta izin sensor orientasi...";

  if (typeof DeviceOrientationEvent.requestPermission === "function") {
    DeviceOrientationEvent.requestPermission()
      .then((res) => {
        if (res === "granted") {
          mulaiKompas(userLatitude, userLongitude);
        } else {
          arahDerajat.textContent = "Izin sensor ditolak.";
        }
      })
      .catch((e) => {
        arahDerajat.textContent =
          "Gagal meminta izin sensor. (Error: " + e.message + ")";
      });
  } else {
    mulaiKompas(userLatitude, userLongitude);
  }
}

/* ==========================================================
    📅 LIVE CLOCK & TANGGAL (Diubah untuk Timezone)
    ========================================================== */
function updateClockAndDate() {
  const now = new Date();

  // 🔑 Menggunakan Intl.DateTimeFormat untuk mendapatkan waktu dan tanggal sesuai Timezone kota yang dicari
  const optionsClock = {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    timeZone: cityTimezone,
    hour12: false, // memastikan format 24 jam
  };

  const optionsDate = {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: cityTimezone,
  };

  const clockElement = document.getElementById("live-clock");
  if (clockElement) {
    // Ambil waktu, ganti titik/spasi dengan titik dua (tergantung OS/browser)
    clockElement.textContent = now
      .toLocaleTimeString("id-ID", optionsClock)
      .replace(/\./g, ":");
  }

  const dateElement = document.getElementById("tanggal-hari-ini");
  if (dateElement) {
    dateElement.textContent = now.toLocaleDateString("id-ID", optionsDate);
  }
}
setInterval(updateClockAndDate, 1000); // Perbarui setiap detik
// updateClockAndDate akan dipanggil setelah jadwal dimuat

/* ==========================================================
    🎨 BACKGROUND OTOMATIS BERDASARKAN WAKTU
    ========================================================== */
// 💡 Fungsi ini tetap menggunakan waktu lokal perangkat untuk mengubah background.
function ubahBackground() {
  const hour = new Date().getHours();
  let bg;

  if (hour >= 5 && hour < 10)
    bg = "linear-gradient(to bottom, #e0f7fa, #fff)"; // pagi
  else if (hour >= 10 && hour < 15)
    bg = "linear-gradient(to bottom, #b3e5fc, #fff)"; // siang
  else if (hour >= 15 && hour < 18)
    bg = "linear-gradient(to bottom, #ffe0b2, #fff)"; // sore
  else bg = "linear-gradient(to bottom, #1a237e, #000)"; // malam

  document.body.style.background = bg;
}
setInterval(ubahBackground, 60000);
ubahBackground();

/* ==========================================================
    🚀 INI JALAN SAAT HALAMAN SELESAI DIMUAT (DOMContentLoaded)
    ========================================================== */
document.addEventListener("DOMContentLoaded", () => {
  // 1. Logika untuk Menu Toggle
  const toggle = document.getElementById("menu-toggle");
  const navMenu = document.getElementById("nav-menu");

  if (toggle && navMenu) {
    toggle.addEventListener("click", () => {
      navMenu.classList.toggle("active");
      toggle.textContent = navMenu.classList.contains("active") ? "✖" : "☰";
    });
  } // 2. Event Listener untuk Kompas (dipanggil oleh tombol)

  const startCompassButton = document.getElementById("mulai-kompas-button");
  if (startCompassButton) {
    startCompassButton.addEventListener("click", mintaIzinDanMulai);
  } // 3. Event Listener untuk Deteksi Lokasi Otomatis

  const detectButton = document.getElementById("detect-location-button");
  if (detectButton) detectButton.addEventListener("click", detectLocation); // Inisialisasi awal (Default: Jakarta)

  loadJadwalSholat("Jakarta", -6.2088, 106.8456);
});

/* ========================================================== */
