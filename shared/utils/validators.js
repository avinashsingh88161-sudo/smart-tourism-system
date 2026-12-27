const GMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@gmail\.com$/i;
const PHONE_10_DIGIT_REGEX = /^\d{10}$/;

/**
 * Strips whitespace, hyphens, parentheses, and leading +91/91 country code if 12 digits.
 */
function normalizePhone(phone) {
  if (!phone) return "";
  let cleaned = String(phone).replace(/[\s\-()+]/g, "");
  if (cleaned.length === 12 && cleaned.startsWith("91")) {
    cleaned = cleaned.slice(2);
  }
  return cleaned;
}

/**
 * Validates that email is properly formatted and belongs to @gmail.com.
 */
function isValidGmail(email) {
  if (!email) return false;
  return GMAIL_REGEX.test(String(email).trim());
}

/**
 * Validates that phone number is strictly 10 numeric digits.
 */
function isValidPhone(phone) {
  const cleaned = normalizePhone(phone);
  return PHONE_10_DIGIT_REGEX.test(cleaned);
}

/**
 * Formats a 10-digit phone number into WhatsApp Cloud API international format (digits only).
 */
function formatWhatsAppNumber(phone, countryCode = process.env.WHATSAPP_COUNTRY_CODE || "91") {
  const raw = String(phone || "").replace(/[^\d]/g, "");
  if (!raw) return "";
  if (raw.length === 10) {
    return `${countryCode}${raw}`;
  }
  return raw;
}

/**
 * Validates password strength (min 6 chars, at least 1 letter and 1 number).
 */
function isValidPassword(password) {
  if (!password || String(password).length < 6) return false;
  return /[A-Za-z]/.test(password) && /\d/.test(password);
}

/**
 * Escapes regex metacharacters for safe MongoDB queries.
 */
function escapeRegex(value) {
  return String(value || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

module.exports = {
  GMAIL_REGEX,
  PHONE_10_DIGIT_REGEX,
  normalizePhone,
  isValidGmail,
  isValidPhone,
  formatWhatsAppNumber,
  isValidPassword,
  escapeRegex,
};
