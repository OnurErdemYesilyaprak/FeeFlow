const { validationResult } = require("express-validator");

function validate(req, res, next) {
  const errors = validationResult(req);

  if (errors.isEmpty()) {
    return next();
  }

  return res.status(422).json({
    message: "Gonderilen bilgiler dogrulanamadi.",
    errors: errors.array()
  });
}

module.exports = { validate };
