const express = require("express");
const { body } = require("express-validator");
const {
  listSubscriptions,
  getSummary,
  createSubscription,
  updateSubscription,
  deleteSubscription,
  markAsPaid
} = require("../controllers/subscriptionController");
const { requireAuth } = require("../middleware/auth");
const { validate } = require("../middleware/validate");

const router = express.Router();

const subscriptionRules = [
  body("provider_id").optional({ nullable: true }).isInt(),
  body("plan_id").optional({ nullable: true }).isInt(),
  body("custom_name").optional({ nullable: true }).trim().isLength({ min: 2 }),
  body("start_date").optional().isISO8601().toDate(),
  body("price").isFloat({ min: 0 }),
  body("currency").optional().isLength({ min: 3, max: 3 }),
  body("billing_cycle").optional().isIn(["weekly", "monthly", "yearly"]),
  body("next_payment_date").isISO8601().toDate(),
  body("reminder_days_before").optional().isInt({ min: 0, max: 30 }),
  body("status").optional().isIn(["active", "paused", "cancelled"]),
  body("category").optional({ nullable: true }).trim(),
  body("notes").optional({ nullable: true }).trim()
];

router.use(requireAuth);
router.get("/", listSubscriptions);
router.get("/summary", getSummary);
router.post("/", subscriptionRules, validate, createSubscription);
router.put("/:id", subscriptionRules, validate, updateSubscription);
router.delete("/:id", deleteSubscription);
router.post("/:id/pay", markAsPaid);

module.exports = router;
