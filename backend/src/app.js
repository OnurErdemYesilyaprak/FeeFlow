const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");
const fs = require("fs");
const path = require("path");

const authRoutes = require("./routes/authRoutes");
const providerRoutes = require("./routes/providerRoutes");
const subscriptionRoutes = require("./routes/subscriptionRoutes");
const paymentRoutes = require("./routes/paymentRoutes");
const settingsRoutes = require("./routes/settingsRoutes");
const exchangeRoutes = require("./routes/exchangeRoutes");
const integrationRoutes = require("./routes/integrationRoutes");

const app = express();
const frontendDistPath = path.join(__dirname, "../../frontend/dist");

app.use(helmet());
app.use(cors({ origin: process.env.FRONTEND_URL || "http://localhost:5173", credentials: true }));
app.use(express.json());
app.use(morgan("dev"));

try {
  const passport = require("passport");
  const { configurePassport } = require("./config/passport");
  configurePassport();
  app.use(passport.initialize());
} catch (error) {
  console.warn("Google OAuth paketleri yuklu degil. Calistirmak icin backend klasorunde npm install komutunu calistirin.");
}

app.get("/health", (req, res) => {
  res.json({ status: "ok", service: "FeeFlow API" });
});

app.use("/api/auth", authRoutes);
app.use("/api/providers", providerRoutes);
app.use("/api/subscriptions", subscriptionRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/settings", settingsRoutes);
app.use("/api/exchange", exchangeRoutes);
app.use("/api/integrations", integrationRoutes);

if (fs.existsSync(frontendDistPath)) {
  app.use(express.static(frontendDistPath));

  app.get("*", (req, res, next) => {
    if (req.path.startsWith("/api")) {
      return next();
    }

    return res.sendFile(path.join(frontendDistPath, "index.html"));
  });
}

app.use((req, res) => {
  res.status(404).json({ message: "Endpoint bulunamadi." });
});

app.use((error, req, res, next) => {
  console.error(error);
  res.status(500).json({ message: "Sunucu hatasi." });
});

module.exports = app;
