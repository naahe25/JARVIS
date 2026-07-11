// ── Symbol map: JARVIS ticker → TradingView identifier ───────────────────────
// The TRADING screen's live chart is a free TradingView embed (no API key, no
// login). Each internal symbol maps to a TradingView "EXCHANGE:TICKER". XAUUSD
// is the primary instrument (Boss trades gold first); OANDA feeds give clean,
// login-free spot data for FX + metals + indices, BINANCE for crypto.
export const TV_SYMBOL: Record<string, string> = {
  XAUUSD: 'OANDA:XAUUSD',   // gold — primary
  XAGUSD: 'OANDA:XAGUSD',   // silver
  EURUSD: 'OANDA:EURUSD',
  GBPUSD: 'OANDA:GBPUSD',
  GBPJPY: 'OANDA:GBPJPY',
  USDJPY: 'OANDA:USDJPY',
  AUDUSD: 'OANDA:AUDUSD',
  USDCAD: 'OANDA:USDCAD',
  BTCUSD: 'BINANCE:BTCUSDT',
  ETHUSD: 'BINANCE:ETHUSDT',
  US30: 'OANDA:US30USD',    // Dow
  NAS100: 'OANDA:NAS100USD',
  SPX500: 'OANDA:SPX500USD',
}

// The symbols offered in the TRADING switcher, gold first.
export const TRADE_SYMBOLS = Object.keys(TV_SYMBOL)

/** Resolve an internal symbol to its TradingView id (falls back to OANDA:<sym>). */
export function tvSymbol(sym: string): string {
  return TV_SYMBOL[sym] ?? `OANDA:${sym}`
}

// JARVIS timeframe label → TradingView interval code.
export const TV_INTERVAL: Record<string, string> = {
  MN: 'M', W: 'W', D: 'D', H4: '240', H1: '60', M15: '15', M5: '5',
}
