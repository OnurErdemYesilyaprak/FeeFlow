const pool = require("../config/db");
const { createTransporter } = require("../config/mail");

async function findDueReminders() {
  const [rows] = await pool.execute(
    `SELECT s.*, u.email, u.name AS user_name, COALESCE(p.name, s.custom_name) AS subscription_name
     FROM subscriptions s
     JOIN users u ON u.id = s.user_id
     LEFT JOIN providers p ON p.id = s.provider_id
     WHERE s.status = 'active'
       AND DATE_SUB(s.next_payment_date, INTERVAL s.reminder_days_before DAY) <= CURDATE()
       AND NOT EXISTS (
         SELECT 1 FROM reminders r
         WHERE r.subscription_id = s.id
           AND r.reminder_date = CURDATE()
           AND r.channel = 'email'
       )`
  );

  return rows;
}

async function sendReminderEmail(transporter, reminder) {
  if (!transporter) {
    return { skipped: true };
  }

  return transporter.sendMail({
    from: process.env.MAIL_FROM || "FeeFlow <noreply@feeflow.local>",
    to: reminder.email,
    subject: `${reminder.subscription_name} odemen yaklasiyor`,
    text: `Merhaba ${reminder.user_name}, ${reminder.subscription_name} icin ${reminder.price} ${reminder.currency} odemen ${reminder.next_payment_date} tarihinde.`
  });
}

async function runReminderJob() {
  const transporter = createTransporter();
  const reminders = await findDueReminders();

  for (const reminder of reminders) {
    await sendReminderEmail(transporter, reminder);
    await pool.execute(
      `INSERT INTO reminders (subscription_id, user_id, channel, reminder_date, status)
       VALUES (:subscriptionId, :userId, 'email', CURDATE(), :status)`,
      {
        subscriptionId: reminder.id,
        userId: reminder.user_id,
        status: transporter ? "sent" : "skipped"
      }
    );
  }

  return reminders.length;
}

module.exports = { runReminderJob };
