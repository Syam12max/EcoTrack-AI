const { GoogleGenAI } = require('@google/genai');
const AiConfig = require('../models/AiConfig');
const {
  isEncryptionConfigured,
  decryptApiKey,
  maskApiKey,
  sanitizeErrorForKey
} = require('../utils/cryptoVault');

class AiServiceError extends Error {
  constructor(message, statusCode = 500, code = 'AI_ERROR') {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';

function isAiFeatureEnabled() {
  return String(process.env.AI_ENABLED ?? 'true').toLowerCase() !== 'false';
}

function getEnvFallbackKey() {
  const key = (process.env.GEMINI_API_KEY || '').trim();
  if (!key || key.startsWith('replace_with')) return '';
  return key;
}

async function resolveActiveGeminiConfig() {
  const enabled = isAiFeatureEnabled();
  const aiConfig = await AiConfig.findOne({ key: 'gemini_default' }).select('+encryptedKey +iv +authTag');
  const model = (aiConfig?.model || process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL).trim() || DEFAULT_GEMINI_MODEL;

  let apiKey = '';
  let source = 'none';

  if (aiConfig?.encryptedKey && aiConfig?.iv && aiConfig?.authTag) {
    try {
      apiKey = decryptApiKey({
        encryptedKey: aiConfig.encryptedKey,
        iv: aiConfig.iv,
        authTag: aiConfig.authTag
      });
      source = 'database';
    } catch (err) {
      throw new AiServiceError(
        'Stored Gemini API key could not be decrypted. Verify GEMINI_KEY_ENCRYPTION_SECRET or save a new key in Settings -> AI Configuration.',
        500,
        'ENCRYPTION_DECRYPT_FAILED'
      );
    }
  } else {
    const envKey = getEnvFallbackKey();
    if (envKey) {
      apiKey = envKey;
      source = 'env';
    }
  }

  return {
    enabled,
    configured: enabled && apiKey.length > 0,
    apiKey,
    model,
    source,
    aiConfig
  };
}

async function getAiStatus() {
  const enabled = isAiFeatureEnabled();
  const aiConfig = await AiConfig.findOne({ key: 'gemini_default' });
  const envKey = getEnvFallbackKey();
  const hasDbKey = Boolean(aiConfig?.maskedKey);
  const model = (aiConfig?.model || process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL).trim() || DEFAULT_GEMINI_MODEL;

  const source = hasDbKey ? 'database' : envKey ? 'env' : 'none';
  const configured = enabled && (hasDbKey || Boolean(envKey));
  const connectionStatus = !configured
    ? 'Not Configured'
    : aiConfig?.connectionStatus && hasDbKey
      ? aiConfig.connectionStatus
      : 'Connected';

  return {
    enabled,
    configured,
    model,
    provider: 'Google Gemini',
    source,
    connectionStatus
  };
}

async function getAiConfigMetadata() {
  const enabled = isAiFeatureEnabled();
  const aiConfig = await AiConfig.findOne({ key: 'gemini_default' });
  const envKey = getEnvFallbackKey();
  const hasSavedKey = Boolean(aiConfig?.maskedKey);
  const model = (aiConfig?.model || process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL).trim() || DEFAULT_GEMINI_MODEL;

  let source = 'none';
  let maskedKey = '';
  let connectionStatus = 'Not Configured';

  if (hasSavedKey) {
    source = 'database';
    maskedKey = aiConfig.maskedKey;
    connectionStatus = aiConfig.connectionStatus || 'Connected';
  } else if (envKey) {
    source = 'env';
    maskedKey = maskApiKey(envKey);
    connectionStatus = 'Connected';
  }

  return {
    provider: 'Google Gemini',
    model,
    enabled,
    configured: enabled && (hasSavedKey || Boolean(envKey)),
    source,
    connectionStatus,
    maskedKey,
    hasSavedKey,
    encryptionReady: isEncryptionConfigured(),
    lastTestedAt: aiConfig?.lastTestedAt || null,
    lastUpdatedAt: aiConfig?.updatedAt || null,
    updatedBy: aiConfig?.updatedByName
      ? { name: aiConfig.updatedByName, email: aiConfig.updatedByEmail || '' }
      : null,
    lastError: aiConfig?.lastError || ''
  };
}

function classifyGeminiUpstreamError(err, model, keyToScrub = '') {
  if (err instanceof AiServiceError) return err;

  const status = err?.status || err?.statusCode;
  const rawMsg = sanitizeErrorForKey(err?.message || '', keyToScrub);
  const lower = rawMsg.toLowerCase();

  if (
    status === 401 ||
    status === 403 ||
    (status === 400 && (lower.includes('api key') || lower.includes('api_key_invalid'))) ||
    lower.includes('api key not valid') ||
    lower.includes('api_key_invalid')
  ) {
    return new AiServiceError(
      'Gemini authentication failed (invalid API key). Please verify the Gemini API key.',
      502,
      'GEMINI_INVALID_KEY'
    );
  }
  if (status === 404 || lower.includes('not found') || lower.includes('is not supported')) {
    return new AiServiceError(
      `Configured Gemini model "${model}" is not available.`,
      502,
      'GEMINI_MODEL_NOT_FOUND'
    );
  }
  if (status === 429 || lower.includes('quota') || lower.includes('resource_exhausted')) {
    return new AiServiceError(
      'Gemini API rate limit or free-tier quota exceeded. Please wait and try again later.',
      429,
      'GEMINI_RATE_LIMIT'
    );
  }
  if (status === 503 || lower.includes('unavailable') || lower.includes('high demand') || lower.includes('overloaded')) {
    return new AiServiceError(
      'Google Gemini model is temporarily experiencing high demand. Please retry in a few seconds.',
      503,
      'GEMINI_TEMPORARY_UNAVAILABLE'
    );
  }
  if (status === 408 || err?.code === 'ETIMEDOUT' || lower.includes('timeout')) {
    return new AiServiceError('Gemini API request timed out. Please try again.', 504, 'GEMINI_TIMEOUT');
  }

  return new AiServiceError(
    `Gemini request failed: ${rawMsg || 'Unexpected upstream error'}`,
    502,
    'GEMINI_UPSTREAM_ERROR'
  );
}

async function testGeminiApiKey(candidateKey, requestedModel) {
  const cleanKey = String(candidateKey || '').trim();
  const model = (requestedModel || process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL).trim() || DEFAULT_GEMINI_MODEL;

  if (!cleanKey || cleanKey.length < 15) {
    return {
      valid: false,
      statusCode: 400,
      code: 'INVALID_FORMAT',
      model,
      message: 'API key format is invalid (must be at least 15 characters).'
    };
  }

  const ai = new GoogleGenAI({ apiKey: cleanKey });
  let timeoutId;
  try {
    const requestPromise = ai.models.generateContent({
      model,
      contents: [{ role: 'user', parts: [{ text: 'Reply with OK.' }] }],
      config: { temperature: 0, maxOutputTokens: 16 }
    });

    const timeoutPromise = new Promise((_, reject) => {
      timeoutId = setTimeout(() => {
        reject(new AiServiceError('Gemini API verification timed out.', 504, 'GEMINI_TIMEOUT'));
      }, 25000);
    });

    const response = await Promise.race([requestPromise, timeoutPromise]);
    clearTimeout(timeoutId);

    const text =
      (response?.text && String(response.text).trim()) ||
      response?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('').trim();

    if (!text) {
      return {
        valid: false,
        statusCode: 502,
        code: 'AI_EMPTY_RESPONSE',
        model,
        message: 'Gemini responded without output during verification.'
      };
    }

    return {
      valid: true,
      statusCode: 200,
      code: 'OK',
      model,
      message: 'Gemini API key verified and connected successfully.'
    };
  } catch (err) {
    clearTimeout(timeoutId);
    const classified = classifyGeminiUpstreamError(err, model, cleanKey);
    return {
      valid: false,
      statusCode: classified.statusCode,
      code: classified.code,
      model,
      message: classified.message
    };
  }
}

function toGeminiContents(messages = []) {
  return messages.map((m) => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: String(m.content || '') }]
  }));
}

async function runGeminiCompletion({ systemPrompt, messages, temperature = 0.2, maxTokens = 1000 }) {
  const { enabled, configured, apiKey, model } = await resolveActiveGeminiConfig();

  if (!enabled) {
    throw new AiServiceError(
      'EcoTrack AI features are currently disabled (AI_ENABLED=false).',
      503,
      'AI_DISABLED'
    );
  }
  if (!configured) {
    throw new AiServiceError(
      'Gemini API key is not configured. A Super Admin can add one in Settings -> AI Configuration or set GEMINI_API_KEY in backend/.env.',
      503,
      'AI_NOT_CONFIGURED'
    );
  }

  const ai = new GoogleGenAI({ apiKey });

  const attemptCall = async () => {
    let timeoutId;
    try {
      const requestPromise = ai.models.generateContent({
        model,
        contents: toGeminiContents(messages),
        config: {
          systemInstruction: systemPrompt,
          temperature,
          maxOutputTokens: maxTokens
        }
      });

      const timeoutPromise = new Promise((_, reject) => {
        timeoutId = setTimeout(() => {
          reject(new AiServiceError('Gemini API request timed out. Please try again.', 504, 'GEMINI_TIMEOUT'));
        }, 30000);
      });

      const response = await Promise.race([requestPromise, timeoutPromise]);
      clearTimeout(timeoutId);
      return response;
    } catch (err) {
      clearTimeout(timeoutId);
      throw err;
    }
  };

  try {
    let response;
    try {
      response = await attemptCall();
    } catch (firstErr) {
      const classifiedFirst = classifyGeminiUpstreamError(firstErr, model, apiKey);
      if (classifiedFirst.code === 'GEMINI_TEMPORARY_UNAVAILABLE') {
        await new Promise((r) => setTimeout(r, 1500));
        response = await attemptCall();
      } else {
        throw classifiedFirst;
      }
    }

    const content =
      (response?.text && String(response.text).trim()) ||
      response?.candidates?.[0]?.content?.parts
        ?.map((p) => p.text || '')
        .join('')
        .trim();

    if (!content) {
      throw new AiServiceError('Gemini returned an empty response. Please try again.', 502, 'AI_EMPTY_RESPONSE');
    }

    return {
      content,
      model,
      usage: response?.usageMetadata || null
    };
  } catch (err) {
    throw classifyGeminiUpstreamError(err, model, apiKey);
  }
}

module.exports = {
  AiServiceError,
  DEFAULT_GEMINI_MODEL,
  getAiStatus,
  getAiConfigMetadata,
  resolveActiveGeminiConfig,
  testGeminiApiKey,
  runGeminiCompletion
};
