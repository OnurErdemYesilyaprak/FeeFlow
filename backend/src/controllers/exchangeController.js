const { getRates } = require("../services/exchangeRateService");

async function getExchangeRates(req, res) {
  const base = (req.query.base || "TRY").toUpperCase();
  const rates = await getRates(base);

  return res.json({ rates });
}

module.exports = { getExchangeRates };
