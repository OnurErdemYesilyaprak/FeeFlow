const passport = require("passport");
const GoogleStrategy = require("passport-google-oauth20").Strategy;
const pool = require("./db");

function configurePassport() {
  if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
    return passport;
  }

  passport.use(
    new GoogleStrategy(
      {
        clientID: process.env.GOOGLE_CLIENT_ID,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET,
        callbackURL: process.env.GOOGLE_CALLBACK_URL || "http://localhost:5000/api/auth/google/callback",
        passReqToCallback: true
      },
      async (req, accessToken, refreshToken, profile, done) => {
        try {
          const email = profile.emails?.[0]?.value;

          if (!email) {
            return done(null, false, { message: "Google hesabi e-posta bilgisi vermedi." });
          }

          const name = profile.displayName || email.split("@")[0];
          const googleId = profile.id;
          const isGmailConnect = req.query.state === "gmail";
          const [existingUsers] = await pool.execute("SELECT * FROM users WHERE email = :email LIMIT 1", { email });
          let user = existingUsers[0];

          if (user) {
            if (isGmailConnect) {
              await pool.execute(
                `UPDATE users
                 SET google_id = :googleId,
                     auth_provider = 'google',
                     google_access_token = :accessToken,
                     google_refresh_token = COALESCE(:refreshToken, google_refresh_token)
                 WHERE id = :id`,
                { googleId, accessToken, refreshToken: refreshToken || null, id: user.id }
              );
            } else {
              await pool.execute(
                "UPDATE users SET google_id = :googleId, auth_provider = 'google' WHERE id = :id",
                { googleId, id: user.id }
              );
            }
          } else {
            const [result] = await pool.execute(
              `INSERT INTO users
                (name, email, password_hash, google_id, auth_provider, google_access_token, google_refresh_token)
               VALUES
                (:name, :email, '', :googleId, 'google', :accessToken, :refreshToken)`,
              {
                name,
                email,
                googleId,
                accessToken: isGmailConnect ? accessToken : null,
                refreshToken: isGmailConnect ? refreshToken || null : null
              }
            );
            user = { id: result.insertId, name, email };
          }

          return done(null, {
            id: user.id,
            name: user.name || name,
            email: user.email || email
          });
        } catch (error) {
          return done(error);
        }
      }
    )
  );

  return passport;
}

module.exports = { configurePassport };
