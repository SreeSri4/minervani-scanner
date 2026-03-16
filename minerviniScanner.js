import yahooFinance from 'yahoo-finance2'; // v2 API[web:18]

function sma(values, length) {
  if (values.length < length) return null;
  const slice = values.slice(-length);
  const sum = slice.reduce((a, b) => a + b, 0);
  return sum / length;
}

function passesTrendTemplate(stock) {
  const { close, sma10, sma20, sma200, low52w, avg20dVolume } = stock;

  if (!sma10 || !sma20 || !sma200) return false;

  const cond1 = close > sma10 && close > sma20 && close > sma200;
  const cond2 = sma10 > sma20 && sma20 > sma200;
  const cond3 = close >= 1.3 * low52w;         // ≥ 30% above 52W low
  const cond4 = avg20dVolume >= 400000;       // liquidity floor[web:10]

  return cond1 && cond2 && cond3 && cond4;
}

function isActionableNow(stock) {
  const { candles } = stock;
  if (!candles || candles.length < 20) return false;

  const recent = candles.slice(-5);
  const prior = candles.slice(-10, -5);

  const range = arr => {
    const highs = arr.map(b => b.high);
    const lows = arr.map(b => b.low);
    return Math.max(...highs) - Math.min(...lows);
  };

  const recentRange = range(recent);
  const priorRange = range(prior);

  const hasContraction = recentRange < priorRange * 0.7; // VCP style[web:10]

  const pivot = Math.max(...recent.map(b => b.high));
  const last = recent[recent.length - 1];
  const isNearPivot = last.close > 0.99 * pivot && last.close < 1.03 * pivot;

  const avgVolRecent =
    recent.reduce((sum, b) => sum + b.volume, 0) / recent.length;
  const volExpansion = last.volume > 1.2 * avgVolRecent;

  return hasContraction && isNearPivot && volExpansion;
}

export async function analyzeSymbol(symbol) {
  // 1 year daily candles
  const result = await yahooFinance.chart(symbol, {
    interval: '1d',
    range: '1y'
  });[web:18]

  const candles = result.quotes.map(q => ({
    date: q.date,
    open: q.open,
    high: q.high,
    low: q.low,
    close: q.close,
    volume: q.volume
  }));

  if (!candles.length) return null;

  const closes = candles.map(c => c.close);
  const vols = candles.map(c => c.volume);

  const close = closes[closes.length - 1];

  const sma10 = sma(closes, 10);
  const sma20 = sma(closes, 20);
  const sma200 = sma(closes, 200);

  const last20Vol = vols.slice(-20);
  const avg20dVolume =
    last20Vol.reduce((a, b) => a + b, 0) / last20Vol.length;

  const high52w = Math.max(...closes);
  const low52w = Math.min(...closes);

  const base = {
    symbol,
    close,
    sma10,
    sma20,
    sma200,
    avg20dVolume,
    high52w,
    low52w,
    candles
  };

  if (!passesTrendTemplate(base)) return null;
  if (!isActionableNow(base)) return null;

  const recent = candles.slice(-5);
  const pivot = Math.max(...recent.map(b => b.high));
  const last = recent[recent.length - 1];

  const entryMin = 0.99 * pivot;
  const entryMax = 1.02 * pivot;
  const stop = Math.min(...recent.map(b => b.low)); // conservative

  return {
    symbol,
    close,
    sma10,
    sma20,
    sma200,
    avg20dVolume,
    high52w,
    low52w,
    entryZone: { min: entryMin, max: entryMax },
    stopLoss: stop,
    reason:
      'Meets Minervini-style trend template, shows recent volatility contraction and breakout near pivot with volume expansion.'
  };
}
