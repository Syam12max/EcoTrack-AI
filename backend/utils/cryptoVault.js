const crypto = require('crypto');

const ALGORITHM = 'aes-256-gcm';

function getEncryptionKeyBuffer() {
  const secret = (process.env.GEMINI_KEY_ENCRYPTION_SECRET || '').trim();
  if (!secret || secret.length < 16 || secret.startsWith('replace_with')) {
    const err = new Error(
      'Server encryption secret GEMINI_KEY_ENCRYPTION_SECRET is missing or too short (minimum 16 characters).'
    );
    err.statusCode = 500;
    err.code = 'ENCRYPTION_SECRET_MISSING';
    throw err;
  }
  return crypto.createHash('sha256').update(secret, 'utf8').digest();
}

function isEncryptionConfigured() {
  const secret = (process.env.GEMINI_KEY_ENCRYPTION_SECRET || '').trim();
  return secret.length >= 16 && !secret.startsWith('replace_with');
}

function encryptApiKey(plaintext) {
  const clean = String(plaintext || '').trim();
  if (!clean) {
    throw new Error('Cannot encrypt empty API key');
  }
  const key = getEncryptionKeyBuffer();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  let encrypted = cipher.update(clean, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  const authTag = cipher.getAuthTag().toString('hex');

  return {
    encryptedKey: encrypted,
    iv: iv.toString('hex'),
    authTag
  };
}

function decryptApiKey({ encryptedKey, iv, authTag }) {
  if (!encryptedKey || !iv || !authTag) {
    return '';
  }
  const key = getEncryptionKeyBuffer();
  const decipher = crypto.createDecipheriv(ALGORITHM, key, Buffer.from(iv, 'hex'));
  decipher.setAuthTag(Buffer.from(authTag, 'hex'));
  let decrypted = decipher.update(encryptedKey, 'hex', 'utf8');
  decrypted += decipher.final('utf8');
  return decrypted;
}

function maskApiKey(plaintext) {
  const clean = String(plaintext || '').trim();
  if (!clean) return '';
  if (clean.length <= 8) return '••••••••';
  return `${clean.slice(0, 4)}••••••${clean.slice(-4)}`;
}

function sanitizeErrorForKey(message, keyToScrub) {
  let out = String(message || 'Unexpected error');
  if (keyToScrub && String(keyToScrub).trim().length >= 6) {
    out = out.split(String(keyToScrub).trim()).join('[REDACTED]');
  }
  // Also redact Google AIza... or AQ... key patterns if echoed upstream
  out = out.replace(/AIza[0-9A-Za-z_-]{10,}/g, '[REDACTED_KEY]');
  out = out.replace(/AQ\.[0-9A-Za-z._-]{10,}/g, '[REDACTED_KEY]');
  return out;
}

module.exports = {
  isEncryptionConfigured,
  encryptApiKey,
  decryptApiKey,
  maskApiKey,
  sanitizeErrorForKey
};
