const cache = new Map();
const cacheTtlMs = 1000 * 60 * 60 * 6;

async function getRates(baseCurrency) {
  const base = (baseCurrency || "TRY").toUpperCase();
  const cached = cache.get(base);

  if (cached && Date.now() - cached.cachedAt < cacheTtlMs) {
    return cached.value;
  }

  if (!process.env.EXCHANGE_RATE_API_KEY) {
    const fallback = { base, rates: { [base]: 1 }, source: "local" };
    cache.set(base, { cachedAt: Date.now(), value: fallback });
    return fallback;
  }

  const url = `https://v6.exchangerate-api.com/v6/${process.env.EXCHANGE_RATE_API_KEY}/latest/${base}`;
  const response = await fetch(url);
  const data = await response.json();

  if (!response.ok || data.result !== "success") {
    throw new Error("Doviz kuru bilgisi alinamadi.");
  }

  const result = {
    base,
    rates: data.conversion_rates,
    source: "ExchangeRate-API",
    updated_at: data.time_last_update_utc
  };
  cache.set(base, { cachedAt: Date.now(), value: result });
  return result;
}

async function convertAmount(amount, fromCurrency, toCurrency) {
  const from = (fromCurrency || "TRY").toUpperCase();
  const to = (toCurrency || "TRY").toUpperCase();

  if (from === to) {
    return Number(amount || 0);
  }

  const rateData = await getRates(from);
  const rate = rateData.rates[to];

  if (!rate) {
    return Number(amount || 0);
  }

  return Number(amount || 0) * rate;
}

module.exports = { getRates, convertAmount };
