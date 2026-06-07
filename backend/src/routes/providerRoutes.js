const express = require("express");
const { listProviders, listProviderPlans } = require("../controllers/providerController");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();

router.get("/", requireAuth, listProviders);
router.get("/:id/plans", requireAuth, listProviderPlans);

module.exports = router;
