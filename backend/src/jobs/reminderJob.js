  const cron = require("node-cron");
const { runReminderJob } = require("../services/reminderService");

function startReminderJob() {
  cron.schedule("0 9 * * *", async () => {
    try {
      const count = await runReminderJob();
      console.log(`Reminder job completed. Processed: ${count}`);
    } catch (error) {
      console.error("Reminder job failed:", error);
    }
  });
}

module.exports = { startReminderJob };
