const rateWindow = new Map();
const RATE_LIMIT_MAX = 5;
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;

function sanitize(str, maxLen) {
  return String(str || "")
    .replace(/[<>]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen);
}

function getClientIp(req) {
  const fwd = req.headers["x-forwarded-for"];
  if (typeof fwd === "string" && fwd.length > 0) return fwd.split(",")[0].trim();
  return req.socket && req.socket.remoteAddress ? req.socket.remoteAddress : "unknown";
}

module.exports = async function handler(req, res) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "POST") {
    return res.status(405).json({ error: "METHOD NOT ALLOWED." });
  }

  // Per-IP Rate Limiting
  const ip = getClientIp(req);
  const now = Date.now();
  const entry = rateWindow.get(ip) || { count: 0, start: now };
  if (now - entry.start > RATE_LIMIT_WINDOW_MS) {
    entry.count = 0;
    entry.start = now;
  }
  entry.count += 1;
  rateWindow.set(ip, entry);
  if (entry.count > RATE_LIMIT_MAX) {
    return res.status(429).json({ error: "RATE LIMIT EXCEEDED. WAIT 15 MINUTES BEFORE RETRYING." });
  }

  const body = req.body || {};

  // 1. Honeypot Spam Trap
  if (body.company_website && String(body.company_website).trim() !== "") {
    return res.status(400).json({ error: "AUTOMATED SUBMISSION BLOCKED." });
  }

  // 2. Minimum Human Fill-Time Check (blocks instant bots)
  const loadedAt = Number(body.loadedAt);
  if (!Number.isFinite(loadedAt) || now - loadedAt < 2500 || now - loadedAt > 7200000) {
    return res.status(400).json({ error: "SUBMISSION TIMING INVALID. PLEASE RELOAD AND TRY AGAIN." });
  }

  // 3. Server-Side Math Verification
  const a = Number(body.challengeA);
  const b = Number(body.challengeB);
  const ans = Number(body.challengeAnswer);
  if (!Number.isInteger(a) || !Number.isInteger(b) || a < 1 || a > 20 || b < 1 || b > 20 || ans !== a + b) {
    return res.status(400).json({ error: "SECURITY CHALLENGE FAILED." });
  }

  // 4. Input Sanitization & Validation
  const name = sanitize(body.name, 80);
  const email = sanitize(body.email, 120);
  const subject = sanitize(body.subject, 120);
  const message = sanitize(body.message, 2000);

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  if (name.length < 2) return res.status(400).json({ error: "ENTER A VALID NAME." });
  if (!emailRegex.test(email)) return res.status(400).json({ error: "ENTER A VALID EMAIL ADDRESS." });
  if (subject.length < 2) return res.status(400).json({ error: "ENTER A SUBJECT." });
  if (message.length < 10) return res.status(400).json({ error: "MESSAGE MUST BE AT LEAST 10 CHARACTERS." });

  // 5. Optional Email Forwarding via Web3Forms if env var is configured in Vercel
  if (process.env.WEB3FORMS_ACCESS_KEY) {
    try {
      const fwRes = await fetch("https://api.web3forms.com/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          access_key: process.env.WEB3FORMS_ACCESS_KEY,
          name: name,
          email: email,
          subject: "[Stark Arc Lab] " + subject,
          message: message
        })
      });
      if (!fwRes.ok) {
        return res.status(502).json({ error: "UPSTREAM MAIL RELAY FAILED." });
      }
    } catch (err) {
      return res.status(502).json({ error: "UNABLE TO CONTACT MAIL RELAY." });
    }
  }

  return res.status(200).json({ ok: true, status: "TRANSMISSION VERIFIED" });
};