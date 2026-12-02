# Dokumentasi Sistem Telemetri & Feedback — SoalGenius

Dokumen ini menjelaskan **alasan & tujuan**, **ekstraksi identitas instansi Kop Surat**, **alur kerja di Web, PWA, dan Native (APK/Desktop)**, **arsitektur keamanan 2 lapis**, **peta kecocokan variabel**, serta **panduan pengaturan langkah demi langkah** untuk sistem telemetri anonim dan formulir masukan pengguna (*Bugs*, *Saran*, dan *Pesan*) pada aplikasi **SoalGenius**.

> **Catatan:** Panduan ini ditujukan bagi **pemilik/pengelola hosting & rilis aplikasi**. Pengguna akhir tidak perlu mengatur apa pun. Seluruh nilai rahasia (*secret* & URL webhook) disimpan di panel Cloudflare / Google Apps Script atau environment server, **tidak pernah** dimasukkan ke dalam kode klien (`App.tsx`, `views/`, `lib/`).

---

## 1. Alasan & Tujuan Adanya Telemetri

Karena **SoalGenius** berjalan secara *100% offline-first* (naskah ujian, bank soal, kunci jawaban, dan pengaturan tersimpan di perangkat pengguna via IndexedDB tanpa akun/login server), pengembang membutuhkan visibilitas dasar yang adil mengenai pemakaian aktif, peta pemanfaatan sekolah/madrasah, serta kanal laporan langsung:

1. **Mengukur Pemakaian & Frekuensi Buka Aplikasi (`Masa Aktif` & `Total Pings`)**
   Setiap kali aplikasi dibuka (`action: "ping"`), perangkat mengirim 1 ping sehingga dapat mengirim lebih dari 1 kali dalam sehari sebagai bukti keaktifan sesi nyata (`total_pings`), sementara akumulasi jumlah hari aktif unik (`active_days`) tetap dihitung 1 hari sekali per tanggal kalender (`YYYY-MM-DD`).
2. **Identitas Lembaga dari Kop Surat (Opsional & Otomatis)**
   Selain ID acak perangkat (`device_id`), aplikasi membaca susunan baris Kop Surat (`examHeaderLines`) dengan aturan khusus:
   - **`institution_name`:** Hanya mengambil **1 nama lembaga** dan **memprioritaskan nama satuan pendidikan** (mis. `SD/MI/SMP/MTs/SMA/SMK/MA/Madrasah/Pesantren/Universitas`) dibandingkan baris Yayasan, Dinas Pendidikan, atau Pemerintah Daerah. Baris kop bawaan demo (*Kota Contoh / Harapan Bangsa*) otomatis diabaikan agar data tetap bersih.
   - **`institution_address`:** Alamat sekolah/madrasah dari baris Kop Surat jika tersedia.
   - **`institution_contact`:** Nomor telepon/HP/WA/fax, email, atau website sekolah dari baris Kop Surat jika tersedia.
3. **Mengetahui Ragam Perangkat & Platform (`device_type`)**
   Fungsi deteksi di `lib/telemetryService.ts` sudah siap mengenali seluruh runtime Web maupun Native:
   - **Web Browser** (`... · Browser`)
   - **PWA Terpasang** (`... · PWA`)
   - **Android APK** (`... · Android App (APK)` via Capacitor runtime global)
   - **iOS App** (`... · iOS App` via Capacitor runtime global)
   - **Desktop Electron** (`... · Desktop (Electron)`)
   - **Desktop Tauri** (`... · Desktop (Tauri)`)
4. **Formulir Laporan Bug, Saran & Pesan di Pusat Bantuan**
   Tersedia langsung di menu **Pusat Bantuan & Dokumentasi → Kirim Pesan** (`views/help/FeedbackTab.tsx`) dengan **3 pilihan kategori** (**`Bugs`**, **`Saran`**, **`Pesan`**), subjek opsional, kontak balik opsional, preview transparansi metadata Kop & perangkat, serta tombol jalur alternatif (`Email`, `WhatsApp`, `GitHub Issues`) bila pengguna mengirim saat offline atau endpoint belum dikonfigurasi.

### Prinsip Privasi & Transparansi (*Privacy-by-Design*)
- **Terbuka untuk Diaudit (*Open Source*):** SoalGenius berlisensi **GNU GPL v3**. Pengguna maupun tim IT sekolah dapat membedah langsung kode sumber (`lib/telemetryService.ts`, `functions/api/register.js`) atau memeriksa tab *Network* browser untuk memverifikasi secara mandiri data apa saja yang dikirim.
- **Tanpa Isi Soal & Data Siswa:** Telemetri **tidak pernah** mengirim isi butir soal, naskah ujian, kunci jawaban, nilai siswa, gambar soal, maupun lokasi GPS.
- **ID Perangkat Acak:** Identitas perangkat memakai UUID acak lokal (`soalgenius_device_id` via `crypto.randomUUID()`).
- **100% Non-Blocking:** Bila perangkat offline, berada di preview/localhost, atau endpoint belum terpasang, semua fitur pembuat soal tetap berjalan normal tanpa gangguan.

---

## 2. Alur Kerja Telemetri & Feedback (Web, PWA, & Native)

### A. Kapan Aplikasi Mengirim Ping?
Dikelola di `App.tsx` menggunakan `sendAppOpenPing()` dan `registerNativeTelemetryLifecycle()` dari `lib/telemetryService.ts`:
1. **Setiap kali aplikasi dibuka** (jeda 2,5 detik setelah aplikasi siap digunakan / `!isMigrating`), tanpa batasan maksimal 1× per hari sehingga membuka aplikasi berulang kali dalam sehari tercatat ke kolom `total_pings`.
2. **Saat koneksi internet kembali aktif (`online`)** jika sesi buka kali ini belum sempat mengirim ping (atau setelah jeda 5 menit).
3. **Saat tab/PWA atau aplikasi native (`visibilitychange` / Capacitor `appStateChange`) dibuka kembali dari latar belakang** setelah jeda minimal 5 menit dari ping terakhir (menghindari duplikasi saat berpindah tab sekilas, namun tetap mencatat bila aplikasi dibuka kembali nanti).
4. **Saat baris Kop Surat diperbarui** di Pengaturan (hanya jika identitas lembaga Kop berubah), atau setelah selesai mengirim pesan feedback bila sesi ini belum ping.

Dengan skema ini, `total_pings` merekam jumlah pembukaan sesi aplikasi yang valid (bisa lebih dari 1× per hari), sedangkan `active_days` di Google Sheets tetap mencatat jumlah hari kalender unik (`prevDate !== pingDate`).

### B. Penentuan Endpoint (`getTelemetryEndpoint()`)
Urutan prioritas di `lib/telemetryService.ts`:
1. `localStorage.getItem('soalgenius_cf_endpoint')` *(override sementara untuk debugging)*
2. `import.meta.env.VITE_TELEMETRY_ENDPOINT` atau `import.meta.env.VITE_TELEMETRY_WORKER_URL`
3. Fallback otomatis:
   - **Web / PWA (Cloudflare Pages atau Express Node):** `'/api/register'` (same-origin)
   - **Native (Capacitor APK / Electron / Tauri):** mengembalikan `null` bila `VITE_TELEMETRY_ENDPOINT` kosong agar tidak salah menembak `localhost` / `file://` (menghasilkan kode error `telemetry_endpoint_not_configured`).

> **Catatan PWA (`public/sw.js`):** Service Worker SoalGenius sudah melewati seluruh path `/api/*` sehingga request ke `/api/register` tidak pernah tertimpa cache HTML `index.html`.

---

## 3. Peta Variabel & Pasangannya Antar Layanan

| Tempat Pengaturan | Nama Variabel | Tipe | Isi / Nilai | Keterangan |
| :--- | :--- | :--- | :--- | :--- |
| **GAS** (*Script Properties*) | `GAS_SHARED_SECRET` | Text | String acak rahasia #1 | Harus sama persis dengan `GAS_SHARED_SECRET` di **Worker** |
| **Cloudflare Worker** | `GAS_WEBHOOK_URL` | **Secret** | URL `/exec` Web App GAS | Alamat deployment Web App GAS |
| **Cloudflare Worker** | `GAS_SHARED_SECRET` | **Secret** | String acak rahasia #1 | Sama persis dengan di **GAS** |
| **Cloudflare Worker** | `WORKER_SHARED_SECRET` | **Secret** | String acak rahasia #2 | Sama persis dengan `TELEMETRY_WORKER_SECRET` di **Pages/Server** |
| **Cloudflare Worker** | `REQUIRE_WORKER_SECRET` | **Text** | `true` *(Mode A)* / `false` *(Mode B)* | Disarankan `true` agar Worker tidak diakses langsung publik |
| **Cloudflare Worker** | `ALLOWED_ORIGINS` | **Text** | Domain aplikasi | Dipakai pada Mode B untuk validasi CORS |
| **Cloudflare Pages / Node** | `TELEMETRY_WORKER_URL` | **Secret/Env** | URL Worker (`https://...workers.dev`) | Endpoint Worker proxy Anda |
| **Cloudflare Pages / Node** | `TELEMETRY_WORKER_SECRET` | **Secret/Env** | String acak rahasia #2 | Sama persis dengan `WORKER_SHARED_SECRET` di **Worker** |
| **Cloudflare Pages / Node** | `TELEMETRY_ALLOWED_ORIGIN` | **Text** | Domain mirror tambahan *(opsional)* | Origin native sudah diizinkan otomatis |
| **Build Native / CI** | `VITE_TELEMETRY_ENDPOINT` | **Build Env** | `https://domain-anda.com/api/register` | Wajib untuk build APK / Electron / Tauri (Mode A) |

---

## 4. Skema Kolom Google Sheets

### Tab `Users` (`action: "ping"`)
| Kolom | Header | Keterangan |
| :---: | :--- | :--- |
| **A** | `first_seen` | Timestamp ISO pertama kali perangkat tercatat |
| **B** | `last_ping` | Timestamp ISO ping terakhir |
| **C** | `last_ping_date` | Tanggal lokal terakhir (`YYYY-MM-DD`, teks `@`) |
| **D** | `device_id` | UUID unik perangkat (`soalgenius_device_id`) |
| **E** | `device_type` | Model/OS & platform runtime |
| **F** | `active_days` | Akumulasi hari unik penggunaan (`+1` hanya saat tanggal berbeda) |
| **G** | `total_pings` | Total seluruh ping tercatat |
| **H** | `app_version` | Versi build format `YYYYMMDD` |
| **I** | `institution_name` | Nama satuan pendidikan dari Kop Surat (prioritas sekolah/madrasah) |
| **J** | `institution_address` | Alamat instansi dari Kop Surat |
| **K** | `institution_contact` | Kontak telepon/email/web dari Kop Surat |

### Tab `Feedback` (`action: "feedback"`) — *Otomatis dibuat oleh script*
| Kolom | Header | Keterangan |
| :---: | :--- | :--- |
| **A** | `timestamp` | Timestamp ISO saat pesan dikirim |
| **B** | `device_id` | UUID unik perangkat pengirim |
| **C** | `device_type` | Model/OS & platform perangkat pengirim |
| **D** | `kategori` | `Bugs`, `Saran`, atau `Pesan` |
| **E** | `pesan` | `[Subjek] Isi pesan` |
| **F** | `kontak` | Kontak balik opsional pengirim |
| **G** | `app_version` | Versi build `YYYYMMDD` |
| **H** | `institution_name` | Nama lembaga pendidikan dari Kop Surat |
| **I** | `institution_address` | Alamat lembaga dari Kop Surat |
| **J** | `institution_contact` | Kontak lembaga dari Kop Surat |
| **K** | `status` | Diisi otomatis `'Baru'` |

---

## 5. Kode Google Apps Script (`Code.gs`)

Buat Spreadsheet baru di [Google Sheets](https://sheets.google.com), beri nama tab pertama **`Users`**, buka **Extensions → Apps Script**, lalu tempel kode berikut:

```javascript
function ensureHeaders_(sheet, headers) {
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(headers);
    sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold');
    sheet.setFrozenRows(1);
    return;
  }
  var firstRow = sheet.getRange(1, 1, 1, headers.length).getValues()[0];
  var hasHeader =
    String(firstRow[0]).trim() === headers[0] &&
    String(firstRow[1]).trim() === headers[1];
  if (!hasHeader) {
    sheet.insertRowBefore(1);
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }
}

function safeText_(val) {
  var s = String(val == null ? '' : val);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

function formatDateCell_(val) {
  if (val instanceof Date) {
    return Utilities.formatDate(val, 'Asia/Jakarta', 'yyyy-MM-dd');
  }
  return String(val || '').trim().slice(0, 10);
}

function jsonOut_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);

  try {
    var data = JSON.parse((e && e.postData && e.postData.contents) || '{}');

    var expectedSecret = String(PropertiesService.getScriptProperties().getProperty('GAS_SHARED_SECRET') || '').trim();
    if (expectedSecret && String(data.secret || '').trim() !== expectedSecret) {
      return jsonOut_({ status: 'error', message: 'unauthorized' });
    }

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var nowIso = new Date().toISOString();
    var todayWib = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyy-MM-dd');
    var action = String(data.action || 'ping').toLowerCase();
    var deviceId = String(data.device_id || '').trim();
    var deviceType = String(data.device_type || 'Perangkat Tidak Dikenal').trim();
    var appVersion = String(data.app_version || '').trim();
    var instName = String(data.institution_name || '').trim();
    var instAddr = String(data.institution_address || '').trim();
    var instContact = String(data.institution_contact || '').trim();

    if (action === 'feedback') {
      var fbSheet = ss.getSheetByName('Feedback') || ss.insertSheet('Feedback');
      var fbHeaders = [
        'timestamp',
        'device_id',
        'device_type',
        'kategori',
        'pesan',
        'kontak',
        'app_version',
        'institution_name',
        'institution_address',
        'institution_contact',
        'status'
      ];
      ensureHeaders_(fbSheet, fbHeaders);

      var category = String(data.category || 'Pesan').trim();
      var message = String(data.message || '').trim();
      var contact = String(data.contact || '').trim();
      if (!message) {
        return jsonOut_({ status: 'error', message: 'empty_message' });
      }

      fbSheet.appendRow([
        nowIso,
        safeText_(deviceId),
        safeText_(deviceType),
        safeText_(category),
        safeText_(message),
        safeText_(contact),
        safeText_(appVersion),
        safeText_(instName),
        safeText_(instAddr),
        safeText_(instContact),
        'Baru'
      ]);
      return jsonOut_({ status: 'success', action: 'feedback' });
    }

    var userSheet = ss.getSheetByName('Users') || ss.getSheetByName('users') || ss.insertSheet('Users');
    var userHeaders = [
      'first_seen',
      'last_ping',
      'last_ping_date',
      'device_id',
      'device_type',
      'active_days',
      'total_pings',
      'app_version',
      'institution_name',
      'institution_address',
      'institution_contact'
    ];
    ensureHeaders_(userSheet, userHeaders);

    var pingDate = /^\d{4}-\d{2}-\d{2}$/.test(String(data.local_date || ''))
      ? String(data.local_date)
      : todayWib;

    var values = userSheet.getDataRange().getValues();
    var rowIndex = -1;
    for (var i = 1; i < values.length; i++) {
      if (String(values[i][3] || '').trim() === deviceId && deviceId !== '') {
        rowIndex = i + 1;
        break;
      }
    }

    if (rowIndex > 0) {
      var prevDate = formatDateCell_(values[rowIndex - 1][2]);
      var prevDays = Number(values[rowIndex - 1][5] || 0) || 0;
      var prevPings = Number(values[rowIndex - 1][6] || 0) || 0;
      var nextDays = prevDate !== pingDate ? prevDays + 1 : Math.max(1, prevDays);
      var nextPings = prevPings + 1;

      userSheet.getRange(rowIndex, 2).setValue(nowIso);
      userSheet.getRange(rowIndex, 3).setNumberFormat('@').setValue(pingDate);
      if (deviceType && deviceType !== 'Perangkat Tidak Dikenal') {
        userSheet.getRange(rowIndex, 5).setValue(safeText_(deviceType));
      }
      userSheet.getRange(rowIndex, 6).setValue(nextDays);
      userSheet.getRange(rowIndex, 7).setValue(nextPings);
      if (appVersion) {
        userSheet.getRange(rowIndex, 8).setValue(safeText_(appVersion));
      }
      if (instName) {
        userSheet.getRange(rowIndex, 9).setValue(safeText_(instName));
      }
      if (instAddr) {
        userSheet.getRange(rowIndex, 10).setValue(safeText_(instAddr));
      }
      if (instContact) {
        userSheet.getRange(rowIndex, 11).setValue(safeText_(instContact));
      }

      return jsonOut_({ status: 'success', action: 'ping', active_days: nextDays });
    }

    userSheet.appendRow([
      nowIso,
      nowIso,
      pingDate,
      safeText_(deviceId),
      safeText_(deviceType),
      1,
      1,
      safeText_(appVersion),
      safeText_(instName),
      safeText_(instAddr),
      safeText_(instContact)
    ]);
    userSheet.getRange(userSheet.getLastRow(), 3).setNumberFormat('@');

    return jsonOut_({ status: 'success', action: 'ping', active_days: 1 });
  } catch (err) {
    return jsonOut_({ status: 'error', message: err.toString() });
  } finally {
    lock.releaseLock();
  }
}
```

Atur **`GAS_SHARED_SECRET`** di **Project Settings → Script Properties**, lalu **Deploy → Web app** (*Execute as: Me*, *Who has access: Anyone*), salin URL berakhiran `/exec`.

---

## 6. Deployment Cloudflare Worker, Pages & Native

1. **Worker (`workers/telemetry-worker.js`):** Deploy ke Cloudflare Workers (`soalgenius-telemetry-proxy`), isi Secret `GAS_WEBHOOK_URL`, `GAS_SHARED_SECRET`, `WORKER_SHARED_SECRET`, serta Text `REQUIRE_WORKER_SECRET=true`.
2. **Pages (`functions/api/register.js`):** Isi Environment Variable terenkripsi `TELEMETRY_WORKER_URL` dan `TELEMETRY_WORKER_SECRET`, lalu lakukan *Retry deployment*. (Jika memakai Node/Express `server.ts`, isi variabel yang sama di environment server.)
3. **Persiapan Build Native (Capacitor APK / Electron / Tauri):**
   Kode runtime (`lib/telemetryService.ts` + `functions/api/register.js`) sudah siap menangani build native kapan pun wrapper ditambahkan:
   ```bash
   VITE_TELEMETRY_ENDPOINT="https://domain-pages-anda.com/api/register" npm run build
   ```
4. **Verifikasi Diagnostik:** Buka `https://domain-anda.com/api/register?deep=1` di browser untuk memastikan `"ok": true` dan `"via": "worker"`. Untuk uji cepat lokal di DevTools Console, jalankan:
   ```javascript
   localStorage.setItem('soalgenius_cf_endpoint', 'https://domain-pages-anda.com/api/register');
   ```
