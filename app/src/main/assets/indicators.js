// Indicator math, matching TradingView's ta.* functions.
(function (root) {
  // ta.ema: seeded with the SMA of the first `n` values.
  function ema(src, n) {
    const out = new Array(src.length).fill(null);
    const a = 2 / (n + 1);
    let prev = null, sum = 0, cnt = 0;
    for (let i = 0; i < src.length; i++) {
      const v = src[i];
      if (v == null) continue;
      if (prev == null) {
        sum += v; cnt++;
        if (cnt === n) { prev = sum / n; out[i] = prev; }
      } else {
        prev = a * v + (1 - a) * prev; out[i] = prev;
      }
    }
    return out;
  }

  // ta.rma (Wilder), seeded with SMA.
  function rma(src, n) {
    const out = new Array(src.length).fill(null);
    let prev = null, sum = 0, cnt = 0;
    for (let i = 0; i < src.length; i++) {
      const v = src[i];
      if (v == null) continue;
      if (prev == null) {
        sum += v; cnt++;
        if (cnt === n) { prev = sum / n; out[i] = prev; }
      } else {
        prev = (v + (n - 1) * prev) / n; out[i] = prev;
      }
    }
    return out;
  }

  // ta.supertrend(factor, atrPeriod): dir -1 = uptrend (hijau), 1 = downtrend (merah).
  function supertrend(h, l, c, factor, len) {
    const tr = c.map((_, i) => i === 0 ? h[i] - l[i]
      : Math.max(h[i] - l[i], Math.abs(h[i] - c[i - 1]), Math.abs(l[i] - c[i - 1])));
    const atr = rma(tr, len);
    const st = new Array(c.length).fill(null), dir = new Array(c.length).fill(null);
    let pUp = null, pLo = null, pSt = null;
    for (let i = 0; i < c.length; i++) {
      if (atr[i] == null) continue;
      const src = (h[i] + l[i]) / 2;
      let up = src + factor * atr[i], lo = src - factor * atr[i];
      if (pLo != null) lo = (lo > pLo || c[i - 1] < pLo) ? lo : pLo;
      if (pUp != null) up = (up < pUp || c[i - 1] > pUp) ? up : pUp;
      let d;
      if (pSt == null) d = 1;
      else if (pSt === pUp) d = c[i] > up ? -1 : 1;
      else d = c[i] < lo ? 1 : -1;
      st[i] = d === -1 ? lo : up; dir[i] = d;
      pUp = up; pLo = lo; pSt = st[i];
    }
    return { st, dir };
  }

  function macd(c, fast, slow, sig) {
    const f = ema(c, fast), s = ema(c, slow);
    const line = c.map((_, i) => f[i] != null && s[i] != null ? f[i] - s[i] : null);
    const signal = ema(line, sig);
    const hist = line.map((v, i) => v != null && signal[i] != null ? v - signal[i] : null);
    return { line, signal, hist };
  }

  // Default settings requested by the user.
  const CFG = { emaLen: 20, smoothLen: 9, stLen: 2, stFactor: 1, macdFast: 10, macdSlow: 20, macdSig: 7 };

  function compute(bars, cfg = CFG) {
    const c = bars.c, h = bars.h, l = bars.l;
    const e = ema(c, cfg.emaLen);
    const sm = ema(e, cfg.smoothLen);
    const s = supertrend(h, l, c, cfg.stFactor, cfg.stLen);
    const m = macd(c, cfg.macdFast, cfg.macdSlow, cfg.macdSig);
    return { ema: e, smooth: sm, st: s.st, stDir: s.dir, macd: m.line, signal: m.signal, hist: m.hist };
  }

  // Which conditions hold on bar i. Returns null when data is not ready.
  function checks(bars, ind, i) {
    const vals = [ind.ema[i], ind.smooth[i], ind.stDir[i], ind.macd[i], ind.signal[i]];
    if (vals.some(v => v == null)) return null;
    return {
      priceAboveEma: bars.c[i] > ind.ema[i],
      emaAboveSmooth: ind.ema[i] > ind.smooth[i],
      stUp: ind.stDir[i] === -1,
      macdAboveSignal: ind.macd[i] > ind.signal[i],
      macdAboveZero: ind.macd[i] > 0,
    };
  }

  // Bars since all chosen conditions became true (0 = baru hari ini). -1 if not all true now.
  function signalAge(bars, ind, keys) {
    const last = bars.c.length - 1;
    let age = -1;
    for (let i = last; i >= 0; i--) {
      const ck = checks(bars, ind, i);
      if (!ck || !keys.every(k => ck[k])) break;
      age++;
    }
    return age;
  }

  root.Ind = { ema, rma, supertrend, macd, compute, checks, signalAge, CFG };
  if (typeof module !== 'undefined') module.exports = root.Ind;
})(typeof window !== 'undefined' ? window : globalThis);
