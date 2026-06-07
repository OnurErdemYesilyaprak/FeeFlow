const express = require("express");
const { scanGmail, acceptSuggestion, dismissSuggestion } = require("../controllers/integrationController");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();

router.use(requireAuth);
router.get("/gmail/subscription-scan", scanGmail);
router.post("/gmail/suggestions/:id/accept", acceptSuggestion);
router.post("/gmail/suggestions/:id/dismiss", dismissSuggestion);

module.exports = router;
