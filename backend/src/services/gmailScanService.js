const pool = require("../config/db");

const providerPatterns = [
  { name: "Netflix", category: "Streaming", patterns: ["netflix"] },
  { name: "Spotify", category: "Music", patterns: ["spotify"] },
  { name: "Amazon Prime", category: "Shopping", patterns: ["amazon prime", "prime video", "amazon"] },
  { name: "Disney Plus", category: "Streaming", patterns: ["disney+", "disney plus", "disneyplus"] },
  { name: "YouTube Premium", category: "Video", patterns: ["youtube premium", "google youtube", "youtube"] }
];

function decodeBase64Url(value = "") {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  return Buffer.from(normalized, "base64").toString("utf8");
}

function collectMessageText(payload) {
  if (!payload) {
    return "";
  }

  if (payload.body?.data) {
    return decodeBase64Url(payload.body.data);
  }

  if (!payload.parts?.length) {
    return "";
  }

  return payload.parts.map(collectMessageText).join("\n");
}

function stripHtml(value) {
  return value
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function detectProvider(text) {
  const normalized = text.toLowerCase();
  return providerPatterns.find((provider) => provider.patterns.some((pattern) => normalized.includes(pattern)));
}

function parseMoney(text) {
  const normalized = text.replace(/\s+/g, " ");
  const patterns = [
    /(?:₺|TL|TRY)\s*([0-9]+(?:[.,][0-9]{1,2})?)/i,
    /([0-9]+(?:[.,][0-9]{1,2})?)\s*(?:₺|TL|TRY)/i,
    /(?:\$|USD)\s*([0-9]+(?:[.,][0-9]{1,2})?)/i,
    /([0-9]+(?:[.,][0-9]{1,2})?)\s*(?:\$|USD)/i,
    /(?:€|EUR)\s*([0-9]+(?:[.,][0-9]{1,2})?)/i,
    /([0-9]+(?:[.,][0-9]{1,2})?)\s*(?:€|EUR)/i
  ];

  for (const pattern of patterns) {
    const match = normalized.match(pattern);

    if (match) {
      const currencySource = match[0].toUpperCase();
      const currency = currencySource.includes("USD") || currencySource.includes("$")
        ? "USD"
        : currencySource.includes("EUR") || currencySource.includes("€")
          ? "EUR"
          : "TRY";
      return {
        amount: Number(match[1].replace(".", "").replace(",", ".")),
        currency
      };
    }
  }

  return { amount: null, currency: "TRY" };
}

function toMysqlDate(date) {
  return date.toISOString().slice(0, 10);
}

function addMonth(date) {
  const next = new Date(date);
  next.setMonth(next.getMonth() + 1);
  return next;
}

function inferSuggestionFromMessage(message) {
  const headers = message.payload?.headers || [];
  const subject = headers.find((header) => header.name.toLowerCase() === "subject")?.value || "";
  const from = headers.find((header) => header.name.toLowerCase() === "from")?.value || "";
  const rawText = stripHtml(`${subject} ${from} ${message.snippet || ""} ${collectMessageText(message.payload)}`);
  const provider = detectProvider(rawText);

  if (!provider) {
    return null;
  }

  const money = parseMoney(rawText);
  const paymentDate = new Date(Number(message.internalDate || Date.now()));

  return {
    detected_name: provider.name,
    detected_category: provider.category,
    detected_price: money.amount,
    detected_currency: money.currency,
    detected_billing_cycle: "monthly",
    detected_start_date: toMysqlDate(paymentDate),
    detected_next_payment_date: toMysqlDate(addMonth(paymentDate)),
    source_message_id: message.id,
    confidence_score: money.amount ? 0.82 : 0.62,
    raw_excerpt: rawText.slice(0, 800)
  };
}

async function gmailFetch(accessToken, path) {
  const response = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/${path}`, {
    headers: {
      Authorization: `Bearer ${accessToken}`
    }
  });

  const data = await response.json();

  if (!response.ok) {
    const message = data.error?.message || "Gmail API istegi basarisiz oldu.";
    const error = new Error(message);
    error.status = response.status;
    throw error;
  }

  return data;
}

async function findProviderId(providerName) {
  const [rows] = await pool.execute("SELECT id FROM providers WHERE name = :name LIMIT 1", { name: providerName });
  return rows[0]?.id || null;
}

async function saveSuggestion(userId, suggestion) {
  const providerId = await findProviderId(suggestion.detected_name);

  await pool.execute(
    `INSERT INTO subscription_import_suggestions
      (user_id, provider_id, detected_name, detected_category, detected_price, detected_currency,
       detected_billing_cycle, detected_start_date, detected_next_payment_date, source_message_id,
       confidence_score, raw_excerpt)
     VALUES
      (:userId, :providerId, :detectedName, :detectedCategory, :detectedPrice, :detectedCurrency,
       :detectedBillingCycle, :detectedStartDate, :detectedNextPaymentDate, :sourceMessageId,
       :confidenceScore, :rawExcerpt)
     ON DUPLICATE KEY UPDATE
      detected_price = VALUES(detected_price),
      detected_currency = VALUES(detected_currency),
      detected_next_payment_date = VALUES(detected_next_payment_date),
      confidence_score = VALUES(confidence_score),
      raw_excerpt = VALUES(raw_excerpt)`,
    {
      userId,
      providerId,
      detectedName: suggestion.detected_name,
      detectedCategory: suggestion.detected_category,
      detectedPrice: suggestion.detected_price,
      detectedCurrency: suggestion.detected_currency,
      detectedBillingCycle: suggestion.detected_billing_cycle,
      detectedStartDate: suggestion.detected_start_date,
      detectedNextPaymentDate: suggestion.detected_next_payment_date,
      sourceMessageId: suggestion.source_message_id,
      confidenceScore: suggestion.confidence_score,
      rawExcerpt: suggestion.raw_excerpt
    }
  );
}

async function scanGmailForSubscriptions(userId) {
  const [users] = await pool.execute(
    "SELECT google_access_token FROM users WHERE id = :userId LIMIT 1",
    { userId }
  );
  const accessToken = users[0]?.google_access_token;

  if (!accessToken) {
    const error = new Error("Gmail taramasi icin Google ile tekrar giris yapmaniz gerekir.");
    error.status = 401;
    throw error;
  }

  const query = encodeURIComponent('(netflix OR spotify OR "youtube premium" OR disney OR amazon) (receipt OR invoice OR payment OR fatura OR odeme OR ödeme) newer_than:2y');
  const list = await gmailFetch(accessToken, `messages?q=${query}&maxResults=12`);
  const messages = list.messages || [];
  const suggestions = [];

  for (const item of messages) {
    const message = await gmailFetch(accessToken, `messages/${item.id}?format=full`);
    const suggestion = inferSuggestionFromMessage(message);

    if (suggestion) {
      await saveSuggestion(userId, suggestion);
      suggestions.push(suggestion);
    }
  }

  const [rows] = await pool.execute(
    `SELECT *
     FROM subscription_import_suggestions
     WHERE user_id = :userId AND status = 'pending'
     ORDER BY confidence_score DESC, created_at DESC`,
    { userId }
  );

  return { scanned_count: messages.length, detected_count: suggestions.length, suggestions: rows };
}

module.exports = { scanGmailForSubscriptions };
