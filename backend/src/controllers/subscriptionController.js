const pool = require("../config/db");
const { addBillingInterval, toMysqlDate } = require("../utils/billing");
const { convertAmount } = require("../services/exchangeRateService");

async function listSubscriptions(req, res) {
  const [subscriptions] = await pool.execute(
    `SELECT s.*, p.name AS provider_name, p.brand_color, pp.name AS plan_name
     FROM subscriptions s
     LEFT JOIN providers p ON p.id = s.provider_id
     LEFT JOIN provider_plans pp ON pp.id = s.plan_id
     WHERE s.user_id = :userId
     ORDER BY s.next_payment_date ASC`,
    { userId: req.user.id }
  );

  return res.json({ subscriptions });
}

async function getSummary(req, res) {
  const [settingsRows] = await pool.execute(
    "SELECT preferred_currency FROM user_settings WHERE user_id = :userId LIMIT 1",
    { userId: req.user.id }
  );
  const preferredCurrency = settingsRows[0]?.preferred_currency || "TRY";
  const [subscriptions] = await pool.execute(
    `SELECT s.*, COALESCE(s.category, p.category, 'Diger') AS resolved_category
     FROM subscriptions s
     LEFT JOIN providers p ON p.id = s.provider_id
     WHERE s.user_id = :userId AND s.status = 'active'`,
    { userId: req.user.id }
  );

  let monthlyTotal = 0;
  let yearlyTotal = 0;
  let currentMonthTotal = 0;
  const categoryMap = new Map();
  const now = new Date();
  const currentMonth = now.getMonth();
  const currentYear = now.getFullYear();

  for (const subscription of subscriptions) {
    const monthlyNative =
      subscription.billing_cycle === "weekly"
        ? Number(subscription.price) * 4
        : subscription.billing_cycle === "yearly"
          ? Number(subscription.price) / 12
          : Number(subscription.price);
    const yearlyNative =
      subscription.billing_cycle === "weekly"
        ? Number(subscription.price) * 52
        : subscription.billing_cycle === "yearly"
          ? Number(subscription.price)
          : Number(subscription.price) * 12;
    const monthlyConverted = await convertAmount(monthlyNative, subscription.currency, preferredCurrency);
    const yearlyConverted = await convertAmount(yearlyNative, subscription.currency, preferredCurrency);
    const paymentDate = new Date(subscription.next_payment_date);

    monthlyTotal += monthlyConverted;
    yearlyTotal += yearlyConverted;

    if (paymentDate.getMonth() === currentMonth && paymentDate.getFullYear() === currentYear) {
      currentMonthTotal += await convertAmount(subscription.price, subscription.currency, preferredCurrency);
    }

    const category = subscription.resolved_category || "Diger";
    categoryMap.set(category, (categoryMap.get(category) || 0) + monthlyConverted);
  }

  const [upcoming] = await pool.execute(
    `SELECT s.*, p.name AS provider_name, p.brand_color, pp.name AS plan_name
     FROM subscriptions s
     LEFT JOIN providers p ON p.id = s.provider_id
     LEFT JOIN provider_plans pp ON pp.id = s.plan_id
     WHERE s.user_id = :userId
       AND s.status = 'active'
       AND s.next_payment_date BETWEEN CURDATE() AND DATE_ADD(CURDATE(), INTERVAL 7 DAY)
     ORDER BY s.next_payment_date ASC`,
    { userId: req.user.id }
  );

  return res.json({
    summary: {
      active_count: subscriptions.length,
      monthly_total: monthlyTotal,
      yearly_total: yearlyTotal,
      current_month_total: currentMonthTotal,
      preferred_currency: preferredCurrency
    },
    category_distribution: Array.from(categoryMap.entries()).map(([name, value]) => ({ name, value })),
    upcoming
  });
}

async function createSubscription(req, res) {
  const {
    provider_id,
    plan_id,
    custom_name,
    start_date,
    price,
    currency,
    billing_cycle,
    next_payment_date,
    reminder_days_before,
    category,
    notes
  } = req.body;

  const [result] = await pool.execute(
    `INSERT INTO subscriptions
      (user_id, provider_id, plan_id, custom_name, start_date, price, currency, billing_cycle, next_payment_date, reminder_days_before, category, notes)
     VALUES
      (:userId, :providerId, :planId, :customName, :startDate, :price, :currency, :billingCycle, :nextPaymentDate, :reminderDaysBefore, :category, :notes)`,
    {
      userId: req.user.id,
      providerId: provider_id || null,
      planId: plan_id || null,
      customName: custom_name || null,
      startDate: start_date || next_payment_date,
      price,
      currency: currency || "TRY",
      billingCycle: billing_cycle || "monthly",
      nextPaymentDate: next_payment_date,
      reminderDaysBefore: reminder_days_before ?? 3,
      category: category || null,
      notes: notes || null
    }
  );

  return res.status(201).json({ id: result.insertId });
}

async function updateSubscription(req, res) {
  const { id } = req.params;
  const {
    provider_id,
    plan_id,
    custom_name,
    start_date,
    price,
    currency,
    billing_cycle,
    next_payment_date,
    reminder_days_before,
    status,
    category,
    notes
  } = req.body;

  const [result] = await pool.execute(
    `UPDATE subscriptions
     SET provider_id = :providerId,
         plan_id = :planId,
         custom_name = :customName,
         start_date = :startDate,
         price = :price,
         currency = :currency,
         billing_cycle = :billingCycle,
         next_payment_date = :nextPaymentDate,
         reminder_days_before = :reminderDaysBefore,
         status = :status,
         category = :category,
         notes = :notes
     WHERE id = :id AND user_id = :userId`,
    {
      id,
      userId: req.user.id,
      providerId: provider_id || null,
      planId: plan_id || null,
      customName: custom_name || null,
      startDate: start_date || next_payment_date,
      price,
      currency: currency || "TRY",
      billingCycle: billing_cycle || "monthly",
      nextPaymentDate: next_payment_date,
      reminderDaysBefore: reminder_days_before ?? 3,
      status: status || "active",
      category: category || null,
      notes: notes || null
    }
  );

  if (!result.affectedRows) {
    return res.status(404).json({ message: "Abonelik bulunamadi." });
  }

  return res.json({ message: "Abonelik guncellendi." });
}

async function deleteSubscription(req, res) {
  const [result] = await pool.execute(
    "DELETE FROM subscriptions WHERE id = :id AND user_id = :userId",
    { id: req.params.id, userId: req.user.id }
  );

  if (!result.affectedRows) {
    return res.status(404).json({ message: "Abonelik bulunamadi." });
  }

  return res.status(204).send();
}

async function markAsPaid(req, res) {
  try {
    const [resultSets] = await pool.query("CALL sp_mark_subscription_paid(?, ?)", [req.params.id, req.user.id]);
    const procedureResult = resultSets?.[0]?.[0];
    return res.json({ next_payment_date: procedureResult?.next_payment_date });
  } catch (error) {
    if (error.sqlState === "45000") {
      return res.status(404).json({ message: error.message });
    }

    const [rows] = await pool.execute(
      "SELECT * FROM subscriptions WHERE id = :id AND user_id = :userId",
      { id: req.params.id, userId: req.user.id }
    );
    const subscription = rows[0];

    if (!subscription) {
      return res.status(404).json({ message: "Abonelik bulunamadi." });
    }

    const nextPaymentDate = toMysqlDate(addBillingInterval(subscription.next_payment_date, subscription.billing_cycle));
    const connection = await pool.getConnection();

    try {
      await connection.beginTransaction();
      await connection.execute(
        `INSERT INTO payments (subscription_id, user_id, amount, currency, paid_at)
         VALUES (:subscriptionId, :userId, :amount, :currency, CURDATE())`,
        {
          subscriptionId: subscription.id,
          userId: req.user.id,
          amount: subscription.price,
          currency: subscription.currency
        }
      );
      await connection.execute(
        "UPDATE subscriptions SET next_payment_date = :nextPaymentDate WHERE id = :id",
        { nextPaymentDate, id: subscription.id }
      );
      await connection.commit();
      return res.json({ next_payment_date: nextPaymentDate });
    } catch (fallbackError) {
      await connection.rollback();
      throw fallbackError;
    } finally {
      connection.release();
    }
  }
}

module.exports = {
  listSubscriptions,
  getSummary,
  createSubscription,
  updateSubscription,
  deleteSubscription,
  markAsPaid
};
