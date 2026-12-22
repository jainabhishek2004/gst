const ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const GSTIN_PATTERN = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

export function normalizeGstin(value) {
  return String(value || '').trim().toUpperCase();
}

export function checkDigit(first14) {
  let sum = 0;
  for (let i = 0; i < 14; i += 1) {
    const code = ALPHABET.indexOf(first14[i]);
    if (code < 0) return '';
    const product = code * ((i % 2) + 1);
    sum += Math.floor(product / 36) + (product % 36);
  }
  return ALPHABET[(36 - (sum % 36)) % 36];
}

export function isValidGstin(value) {
  const gstin = normalizeGstin(value);
  if (!GSTIN_PATTERN.test(gstin)) return false;
  return checkDigit(gstin.slice(0, 14)) === gstin[14];
}

export function assertGstin(value) {
  const gstin = normalizeGstin(value);
  if (!isValidGstin(gstin)) {
    const error = new Error('Enter a valid 15-character GSTIN.');
    error.status = 400;
    error.code = 'invalid_gstin';
    throw error;
  }
  return gstin;
}
