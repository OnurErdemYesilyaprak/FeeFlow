const express = require("express");
const { body } = require("express-validator");
const { getSettings, updateSettings } = require("../controllers/settingsController");
const { requireAuth } = require("../middleware/auth");
const { validate } = require("../middleware/validate");

const router = express.Router();

router.use(requireAuth);
router.get("/", getSettings);
router.put(
  "/",
  [
    body("preferred_currency").optional().isLength({ min: 3, max: 3 }),
    body("email_enabled").optional().isBoolean(),
    body("sms_enabled").optional().isBoolean(),
    body("push_enabled").optional().isBoolean()
  ],
  validate,
  updateSettings
);

module.exports = router;
