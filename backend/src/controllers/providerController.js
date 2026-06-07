const pool = require("../config/db");

async function listProviders(req, res) {
  const [providers] = await pool.execute(
    "SELECT id, name, category, website_url, brand_color FROM providers ORDER BY name ASC"
  );

  return res.json({ providers });
}

async function listProviderPlans(req, res) {
  const [plans] = await pool.execute(
    `SELECT id, provider_id, name, description, price, currency, billing_cycle
     FROM provider_plans
     WHERE provider_id = :providerId
     ORDER BY price ASC`,
    { providerId: req.params.id }
  );

  return res.json({ plans });
}

module.exports = { listProviders, listProviderPlans };
