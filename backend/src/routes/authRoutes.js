const express = require("express");
const { body } = require("express-validator");
const { register, login, me, googleCallback } = require("../controllers/authController");
const { requireAuth } = require("../middleware/auth");
const { validate } = require("../middleware/validate");

const router = express.Router();
let passport = null;

try {
  passport = require("passport");
} catch (error) {
  passport = null;
}

function requireGoogleConfig(req, res, next) {
  if (!passport) {
    return res.status(503).json({ message: "Google girisi icin passport paketleri yuklu degil. Backend klasorunde npm install calistirin." });
  }

  if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
    return res.status(503).json({ message: "Google girisi icin GOOGLE_CLIENT_ID ve GOOGLE_CLIENT_SECRET gerekli." });
  }

  return next();
}

function googleAuthenticate(req, res, next) {
  return passport.authenticate("google", {
    scope: ["profile", "email"],
    session: false
  })(req, res, next);
}

function googleGmailAuthenticate(req, res, next) {
  return passport.authenticate("google", {
    scope: ["profile", "email", "https://www.googleapis.com/auth/gmail.readonly"],
    accessType: "offline",
    prompt: "consent",
    state: "gmail",
    session: false
  })(req, res, next);
}

function googleCallbackAuthenticate(req, res, next) {
  return passport.authenticate("google", {
    failureRedirect: "/?auth_error=google",
    session: false
  })(req, res, next);
}

router.post(
  "/register",
  [
    body("name").trim().isLength({ min: 2 }),
    body("email").isEmail().normalizeEmail(),
    body("password").isLength({ min: 6 })
  ],
  validate,
  register
);

router.post(
  "/login",
  [body("email").isEmail().normalizeEmail(), body("password").notEmpty()],
  validate,
  login
);

router.get("/me", requireAuth, me);

router.get(
  "/google",
  requireGoogleConfig,
  googleAuthenticate
);

router.get(
  "/google/gmail",
  requireGoogleConfig,
  googleGmailAuthenticate
);

router.get(
  "/google/callback",
  requireGoogleConfig,
  googleCallbackAuthenticate,
  googleCallback
);

module.exports = router;
