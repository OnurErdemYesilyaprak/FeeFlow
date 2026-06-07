const express = require("express");
const { listPayments } = require("../controllers/paymentController");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();

router.get("/", requireAuth, listPayments);

module.exports = router;
