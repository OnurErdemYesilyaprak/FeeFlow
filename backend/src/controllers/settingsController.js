const pool = require("../config/db");

async function getSettings(req, res) {
  const [rows] = await pool.execute(
    `SELECT preferred_currency, email_enabled, sms_enabled, push_enabled
     FROM user_settings
     WHERE user_id = :userId
     LIMIT 1`,
    { userId: req.user.id }
  );

  if (rows[0]) {
    return res.json({ settings: rows[0] });
  }

  await pool.execute("INSERT INTO user_settings (user_id) VALUES (:userId)", { userId: req.user.id });
  return res.json({
    settings: {
      preferred_currency: "TRY",
      email_enabled: 1,
      sms_enabled: 0,
      push_enabled: 0
    }
  });
}

async function updateSettings(req, res) {
  const { preferred_currency, email_enabled, sms_enabled, push_enabled } = req.body;

  await pool.execute(
    `INSERT INTO user_settings
      (user_id, preferred_currency, email_enabled, sms_enabled, push_enabled)
     VALUES
      (:userId, :preferredCurrency, :emailEnabled, :smsEnabled, :pushEnabled)
     ON DUPLICATE KEY UPDATE
      preferred_currency = VALUES(preferred_currency),
      email_enabled = VALUES(email_enabled),
      sms_enabled = VALUES(sms_enabled),
      push_enabled = VALUES(push_enabled)`,
    {
      userId: req.user.id,
      preferredCurrency: (preferred_currency || "TRY").toUpperCase(),
      emailEnabled: Boolean(email_enabled),
      smsEnabled: Boolean(sms_enabled),
      pushEnabled: Boolean(push_enabled)
    }
  );

  return res.json({ message: "Ayarlar guncellendi." });
}

module.exports = { getSettings, updateSettings };
