# Screener Saham IDX + Bot Telegram

Isinya dua bagian, dan dua-duanya pakai rumus yang sama (`app/src/main/assets/indicators.js`):

1. **APK Android**: scan manual, chart, dan watchlist.
2. **Bot Telegram otomatis**: GitHub Actions scan tiap 15 menit di jam bursa
   (Senin–Jumat 09:00–16:45 WIB), lalu kirim ke Telegram tiap ada saham yang **baru** memenuhi semua syarat.

## Syarat (default)

| Indikator | Setting | Syarat lolos |
|---|---|---|
| EMA | length 20, smoothing EMA length 9 | Close > EMA20 dan EMA20 > garis smoothing |
| Supertrend | ATR length 2, factor 1 | Uptrend (hijau) |
| MACD | fast 10, slow 20, signal 7, oscillator & signal EMA | MACD > Signal |

Data dari Yahoo Finance (gratis, delay ±15 menit). Sinyal dihitung di candle terakhir yang masih berjalan.

## Setup bot Telegram (sekali saja, ±5 menit)

1. Di Telegram, chat **@BotFather** → `/newbot` → ikuti langkahnya → salin **token**-nya.
2. Chat bot barumu, kirim pesan apa saja (misal `halo`).
3. Buka `https://api.telegram.org/bot<TOKEN>/getUpdates` di browser, cari `"chat":{"id": ...}` → itu **chat id**.
   (Kalau mau dikirim ke grup: masukkan bot ke grup, kirim pesan di grup, id-nya diawali `-`.)
4. Di GitHub repo ini: **Settings → Secrets and variables → Actions → New repository secret**:
   - `TELEGRAM_BOT_TOKEN` = token dari BotFather
   - `TELEGRAM_CHAT_ID` = chat id
5. Tes: tab **Actions** → **Scan saham -> Telegram** → **Run workflow** → centang *Kirim pesan tes saja* → Run.
   Kalau masuk pesan "✅ Bot screener saham aktif", berarti beres.

Pengaturan opsional (tab **Variables**, di halaman yang sama):
- `TIMEFRAME` = `1d` (harian, default) atau `1wk` (mingguan)
- `CONDITIONS` = daftar syarat dipisah koma, default
  `priceAboveEma,emaAboveSmooth,stUp,macdAboveSignal` (tambah `macdAboveZero` kalau mau MACD > 0 juga)

Daftar saham yang di-scan ada di `app/src/main/assets/tickers.js`.

## Download APK

Tiap ada perubahan di folder `app/`, GitHub otomatis build APK. Ambil di tab **Releases** →
`ScreenerSaham.apk`, buka di HP, izinkan "install dari sumber tidak dikenal".
Build manual: tab **Actions** → **Build APK** → **Run workflow**.

## Biaya

Gratis. GitHub Actions gratis untuk repo publik. Untuk repo privat ada jatah 2.000 menit/bulan,
dan bot ini pakai sekitar 600 menit/bulan.
Catatan: GitHub mematikan jadwal otomatis kalau repo tidak ada aktivitas selama 60 hari.
Kalau itu terjadi, aktifkan lagi di tab Actions.
