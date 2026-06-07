const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const pool = require("../config/db");

function signToken(user) {
  return jwt.sign(
    { id: user.id, email: user.email, name: user.name },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || "7d" }
  );
}

async function register(req, res) {
  const { name, email, password } = req.body;
  const passwordHash = await bcrypt.hash(password, 12);

  try {
    const [result] = await pool.execute(
      "INSERT INTO users (name, email, password_hash) VALUES (:name, :email, :passwordHash)",
      { name, email, passwordHash }
    );

    const user = { id: result.insertId, name, email };
    return res.status(201).json({ token: signToken(user), user });
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ message: "Bu e-posta zaten kayitli." });
    }

    throw error;
  }
}

async function login(req, res) {
  const { email, password } = req.body;
  const [rows] = await pool.execute("SELECT * FROM users WHERE email = :email LIMIT 1", { email });
  const user = rows[0];

  if (!user || !(await bcrypt.compare(password, user.password_hash))) {
    return res.status(401).json({ message: "E-posta veya sifre hatali." });
  }

  return res.json({
    token: signToken(user),
    user: { id: user.id, name: user.name, email: user.email }
  });
}

async function me(req, res) {
  return res.json({ user: req.user });
}

function googleCallback(req, res) {
  const token = signToken(req.user);
  return res.redirect(`/?token=${encodeURIComponent(token)}`);
}

module.exports = { register, login, me, googleCallback, signToken };
