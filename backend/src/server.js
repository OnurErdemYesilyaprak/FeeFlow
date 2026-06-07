require("dotenv").config();
const app = require("./app");
const { startReminderJob } = require("./jobs/reminderJob");

const port = Number(process.env.PORT || 5000);

app.listen(port, () => {
  console.log(`FeeFlow API http://localhost:${port} adresinde calisiyor.`);
  startReminderJob();
});
