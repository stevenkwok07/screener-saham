// Scan saham IDX dan kirim sinyal baru ke Telegram. Dijalankan GitHub Actions tiap 15 menit di jam bursa.
const fs = require('fs');
const path = require('path');
const Ind = require('../app/src/main/assets/indicators.js');
const TICKERS = require('../app/src/main/assets/tickers.js');

const TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const CHAT = process.env.TELEGRAM_CHAT_ID;
const TF = process.env.TIMEFRAME || '1d';
// Syarat yang dipakai (pisahkan koma). Pilihan: priceAboveEma, emaAboveSmooth, stUp, macdAboveSignal, macdAboveZero
const KEYS = (process.env.CONDITIONS || 'priceAboveEma,emaAboveSmooth,stUp,macdAboveSignal').split(',').map(s => s.trim()).filter(Boolean);
const STATE_FILE = path.join(__dirname, 'state.json');
const DRY = process.argv.includes('--dry');

const fmt = (v, d = 0) => v == null ? '-' : v.toLocaleString('id-ID', { minimumFractionDigits: d, maximumFractionDigits: d });
const todayWIB = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);

async function getBars(t, fetchImpl = fetch) {
  const range = TF === '1wk' ? '5y' : '1y';
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${t}.JK?range=${range}&interval=${TF}`;
  for (let attempt = 0; attempt < 3; attempt++) {
    const r = await fetchImpl(url, { headers: { 'User-Agent': 'Mozilla/5.0 SahamScreenerBot/1.0' } });
    if (r.status === 429) { await new Promise(s => setTimeout(s, 2000 * (attempt + 1))); continue; }
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const res = (await r.json()).chart.result[0];
    const q = res.indicators.quote[0], b = { t: [], h: [], l: [], c: [] };
    res.timestamp.forEach((ts, i) => {
      if (q.close[i] == null || q.high[i] == null || q.low[i] == null) return;
      b.t.push(ts * 1000); b.h.push(q.high[i]); b.l.push(q.low[i]); b.c.push(q.close[i]);
    });
    return b;
  }
  throw new Error('rate limited');
}

function analyse(t, bars) {
  const ind = Ind.compute(bars), i = bars.c.length - 1;
  const ck = Ind.checks(bars, ind, i);
  if (!ck) return null;
  const age = Ind.signalAge(bars, ind, KEYS);
  const chg = i > 0 ? (bars.c[i] / bars.c[i - 1] - 1) * 100 : 0;
  return { t, age, pass: KEYS.every(k => ck[k]), price: bars.c[i], chg,
    ema: ind.ema[i], smooth: ind.smooth[i], st: ind.st[i], macd: ind.macd[i], signal: ind.signal[i] };
}

function message(rows) {
  const lines = rows.map(r =>
    `🟢 <b>${r.t}</b>  ${fmt(r.price)} (${r.chg >= 0 ? '+' : ''}${fmt(r.chg, 2)}%)\n` +
    `EMA20 ${fmt(r.ema, 1)} · Smooth ${fmt(r.smooth, 1)}\n` +
    `Supertrend ↑ ${fmt(r.st, 1)}\n` +
    `MACD ${fmt(r.macd, 2)} · Signal ${fmt(r.signal, 2)}\n` +
    `<a href="https://www.tradingview.com/chart/?symbol=IDX%3A${r.t}">Lihat chart</a>`);
  return `📈 <b>Sinyal baru (${TF === '1wk' ? 'Mingguan' : 'Harian'})</b>\n\n` + lines.join('\n\n');
}

async function sendTelegram(text) {
  if (DRY || !TOKEN || !CHAT) { console.log('--- pesan Telegram (belum dikirim: token/chat id belum diisi) ---\n' + text); return false; }
  const r = await fetch(`https://api.telegram.org/bot${TOKEN}/sendMessage`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: CHAT, text, parse_mode: 'HTML', disable_web_page_preview: true }),
  });
  if (!r.ok) throw new Error('Telegram: ' + r.status + ' ' + await r.text());
  return true;
}

// Cetak chat id dari pesan yang masuk ke bot (buat isi TELEGRAM_CHAT_ID).
async function findChat() {
  const r = await fetch(`https://api.telegram.org/bot${TOKEN}/getUpdates`);
  const j = await r.json();
  if (!j.ok) throw new Error('Telegram: ' + JSON.stringify(j));
  const chats = {};
  for (const u of j.result) {
    const c = (u.message || u.channel_post || u.my_chat_member || {}).chat;
    if (c) chats[c.id] = c.type;
  }
  const ids = Object.keys(chats);
  console.log(ids.length ? ids.map(id => `CHAT_ID ${id} (${chats[id]})`).join('\n')
    : 'Belum ada pesan ke bot. Kirim pesan apa saja ke bot kamu di Telegram, lalu jalankan lagi.');
}

async function main() {
  if (process.argv.includes('--find-chat')) return findChat();
  if (process.argv.includes('--test')) { await sendTelegram('✅ Bot screener saham aktif. Syarat: ' + KEYS.join(', ')); return; }
  const today = todayWIB();
  let state = { date: today, sent: {} };
  try { const s = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')); if (s.date === today) state = s; } catch {}

  const fresh = [], failed = [];
  let idx = 0;
  async function worker() {
    while (idx < TICKERS.length) {
      const t = TICKERS[idx++];
      try {
        const r = analyse(t, await getBars(t));
        // "Baru": semua syarat terpenuhi di candle terakhir tapi belum di candle sebelumnya.
        if (r && r.pass && r.age === 0 && !state.sent[t]) fresh.push(r);
      } catch (e) { failed.push(t + ': ' + e.message); }
    }
  }
  await Promise.all(Array.from({ length: 4 }, worker));
  console.log(`Scan ${TICKERS.length} saham, ${fresh.length} sinyal baru, ${failed.length} gagal`);
  if (failed.length) console.log('Gagal:', failed.join('; '));

  if (fresh.length) {
    fresh.sort((a, b) => a.t.localeCompare(b.t));
    for (let i = 0; i < fresh.length; i += 10) {
      const batch = fresh.slice(i, i + 10);
      // Tandai "sudah dikirim" hanya kalau pesannya benar-benar terkirim.
      if (await sendTelegram(message(batch))) batch.forEach(r => state.sent[r.t] = true);
    }
  }
  if (!DRY) fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2) + '\n');
  if (failed.length === TICKERS.length) process.exit(1);
}

if (require.main === module) main().catch(e => { console.error(e); process.exit(1); });
module.exports = { analyse, message, getBars };
