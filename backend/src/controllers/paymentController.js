const pool = require("../config/db");

async function listPayments(req, res) {
  const [payments] = await pool.execute(
    `SELECT pay.*, COALESCE(p.name, s.custom_name) AS subscription_name
     FROM payments pay
     JOIN subscriptions s ON s.id = pay.subscription_id
     LEFT JOIN providers p ON p.id = s.provider_id
     WHERE pay.user_id = :userId
     ORDER BY pay.paid_at DESC, pay.created_at DESC`,
    { userId: req.user.id }
  );

  return res.json({ payments });
}

module.exports = { listPayments };
