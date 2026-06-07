const pool = require("../config/db");
const { scanGmailForSubscriptions } = require("../services/gmailScanService");

async function scanGmail(req, res) {
  try {
    const result = await scanGmailForSubscriptions(req.user.id);
    return res.json(result);
  } catch (error) {
    return res.status(error.status || 500).json({ message: error.message });
  }
}

async function acceptSuggestion(req, res) {
  const [rows] = await pool.execute(
    `SELECT *
     FROM subscription_import_suggestions
     WHERE id = :id AND user_id = :userId AND status = 'pending'
     LIMIT 1`,
    { id: req.params.id, userId: req.user.id }
  );
  const suggestion = rows[0];

  if (!suggestion) {
    return res.status(404).json({ message: "Oneri bulunamadi." });
  }

  const [result] = await pool.execute(
    `INSERT INTO subscriptions
      (user_id, provider_id, custom_name, start_date, price, currency, billing_cycle,
       next_payment_date, reminder_days_before, category, notes)
     VALUES
      (:userId, :providerId, :customName, :startDate, :price, :currency, :billingCycle,
       :nextPaymentDate, 3, :category, :notes)`,
    {
      userId: req.user.id,
      providerId: suggestion.provider_id || null,
      customName: suggestion.provider_id ? null : suggestion.detected_name,
      startDate: suggestion.detected_start_date || suggestion.detected_next_payment_date,
      price: suggestion.detected_price || 0,
      currency: suggestion.detected_currency || "TRY",
      billingCycle: suggestion.detected_billing_cycle || "monthly",
      nextPaymentDate: suggestion.detected_next_payment_date,
      category: suggestion.detected_category || null,
      notes: `Gmail taramasi ile olusturuldu. Guven skoru: ${suggestion.confidence_score}`
    }
  );

  await pool.execute(
    "UPDATE subscription_import_suggestions SET status = 'accepted' WHERE id = :id AND user_id = :userId",
    { id: suggestion.id, userId: req.user.id }
  );

  return res.status(201).json({ id: result.insertId });
}

async function dismissSuggestion(req, res) {
  await pool.execute(
    "UPDATE subscription_import_suggestions SET status = 'dismissed' WHERE id = :id AND user_id = :userId",
    { id: req.params.id, userId: req.user.id }
  );

  return res.json({ message: "Oneri gizlendi." });
}

module.exports = { scanGmail, acceptSuggestion, dismissSuggestion };
