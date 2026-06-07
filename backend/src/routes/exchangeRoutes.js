const express = require("express");
const { getExchangeRates } = require("../controllers/exchangeController");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();

router.get("/rates", requireAuth, getExchangeRates);

module.exports = router;
