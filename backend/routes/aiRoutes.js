const express = require('express');
const { rateLimit, ipKeyGenerator } = require('express-rate-limit');
const Incident = require('../models/Incident');
const AiConfig = require('../models/AiConfig');
const { protect, authorize } = require('../middleware/auth');
const {
  DEFAULT_GEMINI_MODEL,
  getAiStatus,
  getAiConfigMetadata,
  resolveActiveGeminiConfig,
  testGeminiApiKey,
  runGeminiCompletion
} = require('../services/geminiService');
const {
  detectLanguage,
  retrieveChatContext,
  retrieveDomainContext,
  retrieveReportContext
} = require('../services/aiContextService');
const {
  isEncryptionConfigured,
  encryptApiKey,
  maskApiKey
} = require('../utils/cryptoVault');
const { logAudit } = require('../utils/auditLogger');

const router = express.Router();

const aiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => (req.user?._id ? String(req.user._id) : ipKeyGenerator(req.ip)),
  message: { message: 'AI request rate limit exceeded (25 requests per 15 minutes). Please wait before retrying.' }
});

const aiConfigLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 12,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => (req.user?._id ? String(req.user._id) : ipKeyGenerator(req.ip)),
  message: { message: 'Too many AI key management attempts. Please wait a few minutes before retrying.' }
});

router.use(protect);

// ============================================================================
// SUPER ADMIN AI KEY MANAGEMENT ENDPOINTS (No AI completion limiter bypass, strict RBAC)
// ============================================================================

// GET /api/ai/config/status - Safe metadata only (Super Admin only)
router.get('/config/status', authorize('admin', 'superadmin'), async (req, res, next) => {
  try {
    const metadata = await getAiConfigMetadata();
    res.json({ data: metadata });
  } catch (error) {
    next(error);
  }
});

// POST /api/ai/config/test - Validate & test a candidate or saved Gemini key (Super Admin only)
router.post('/config/test', authorize('admin', 'superadmin'), aiConfigLimiter, async (req, res, next) => {
  try {
    const { apiKey, useSavedKey = false, model } = req.body || {};

    let keyToTest = '';
    let targetModel = model || process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL;

    if (useSavedKey) {
      const resolved = await resolveActiveGeminiConfig();
      if (!resolved.apiKey) {
        return res.status(400).json({
          valid: false,
          connectionStatus: 'Not Configured',
          message: 'No Gemini API key is currently saved or set in environment variables.'
        });
      }
      keyToTest = resolved.apiKey;
      targetModel = model || resolved.model;
    } else {
      if (!apiKey || typeof apiKey !== 'string') {
        return res.status(400).json({ valid: false, message: 'A valid Gemini API key string is required.' });
      }
      keyToTest = apiKey.trim();
      if (/\s/.test(keyToTest) || keyToTest.length < 15 || keyToTest.length > 300) {
        return res.status(400).json({
          valid: false,
          message: 'API key format is invalid (must be 15-300 non-whitespace characters).'
        });
      }
    }

    const result = await testGeminiApiKey(keyToTest, targetModel);

    // If testing the currently stored DB key, update connectionStatus metadata without altering the key
    if (useSavedKey) {
      await AiConfig.findOneAndUpdate(
        { key: 'gemini_default' },
        {
          connectionStatus: result.valid ? 'Connected' : 'Invalid',
          lastTestedAt: new Date(),
          lastError: result.valid ? '' : result.message
        }
      );
    }

    if (!result.valid) {
      return res.status(result.statusCode === 429 ? 429 : 400).json({
        valid: false,
        connectionStatus: 'Invalid',
        model: result.model,
        message: result.message
      });
    }

    res.json({
      valid: true,
      connectionStatus: 'Connected',
      model: result.model,
      message: result.message
    });
  } catch (error) {
    next(error);
  }
});

// PUT /api/ai/config/key - Validate, test, encrypt (AES-256-GCM), and save key (Super Admin only)
router.put('/config/key', authorize('admin', 'superadmin'), aiConfigLimiter, async (req, res, next) => {
  try {
    const { apiKey, model } = req.body || {};
    if (!apiKey || typeof apiKey !== 'string') {
      return res.status(400).json({ message: 'Gemini API key is required.' });
    }

    const cleanKey = apiKey.trim();
    if (/\s/.test(cleanKey) || cleanKey.length < 15 || cleanKey.length > 300) {
      return res.status(400).json({
        message: 'Invalid API key format (must be 15-300 non-whitespace characters).'
      });
    }

    if (!isEncryptionConfigured()) {
      return res.status(500).json({
        message: 'Server GEMINI_KEY_ENCRYPTION_SECRET is not configured. Configure it before saving keys.'
      });
    }

    const targetModel =
      (typeof model === 'string' && model.trim()) || process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL;

    // Must validate and test new key BEFORE replacing existing working key
    const testResult = await testGeminiApiKey(cleanKey, targetModel);
    if (!testResult.valid) {
      await logAudit({
        req,
        action: 'AI_KEY_TEST_FAILED',
        resource: 'AiConfig',
        summary: `Rejected invalid Gemini API key update attempt (existing key preserved): ${testResult.message}`
      });

      return res.status(400).json({
        valid: false,
        preservedExistingKey: true,
        message: `New API key failed verification and was NOT saved. Existing configuration was preserved. (${testResult.message})`
      });
    }

    const encrypted = encryptApiKey(cleanKey);
    const maskedKey = maskApiKey(cleanKey);

    const saved = await AiConfig.findOneAndUpdate(
      { key: 'gemini_default' },
      {
        $set: {
          provider: 'Google Gemini',
          model: targetModel,
          encryptedKey: encrypted.encryptedKey,
          iv: encrypted.iv,
          authTag: encrypted.authTag,
          maskedKey,
          connectionStatus: 'Connected',
          lastTestedAt: new Date(),
          lastError: '',
          updatedBy: req.user._id,
          updatedByName: req.user.name,
          updatedByEmail: req.user.email
        }
      },
      { new: true, upsert: true, runValidators: true }
    );

    await logAudit({
      req,
      action: 'AI_KEY_UPDATE',
      resource: 'AiConfig',
      resourceId: saved._id,
      summary: `Updated and verified Google Gemini API key (${maskedKey}) using model ${targetModel}`
    });

    const metadata = await getAiConfigMetadata();
    res.json({
      message: 'Gemini API key verified, encrypted with AES-256-GCM, and saved successfully.',
      data: metadata
    });
  } catch (error) {
    next(error);
  }
});

// ============================================================================
// GENERAL AI FEATURE ENDPOINTS
// ============================================================================

router.use(aiLimiter);

// GET /api/ai/status - Check Gemini configuration status (never returns API key)
router.get('/status', async (req, res, next) => {
  try {
    const status = await getAiStatus();
    res.json(status);
  } catch (error) {
    next(error);
  }
});

// POST /api/ai/chat - EcoTrack AI Assistant (English & Telugu, MongoDB-grounded)
router.post('/chat', async (req, res, next) => {
  try {
    const { message, language = 'auto', history = [] } = req.body;
    if (!message || typeof message !== 'string' || !message.trim()) {
      return res.status(400).json({ message: 'Question message is required' });
    }
    if (message.length > 2000) {
      return res.status(400).json({ message: 'Message exceeds maximum length of 2000 characters' });
    }

    const cleanQuestion = message.trim();
    const resolvedLang = detectLanguage(cleanQuestion, language);
    const context = await retrieveChatContext({ question: cleanQuestion, user: req.user });

    const safeHistory = Array.isArray(history)
      ? history
          .slice(-8)
          .filter((h) => h && ['user', 'assistant'].includes(h.role) && typeof h.content === 'string')
          .map((h) => ({ role: h.role, content: h.content.slice(0, 1500) }))
      : [];

    const langInstruction =
      resolvedLang === 'te'
        ? 'Respond clearly in natural Telugu (తెలుగు), using clear headings and bullet points. You may keep proper IDs/codes like ECO-2026-1001 or technical terms in English where helpful.'
        : 'Respond clearly in professional English with concise headings and bullet points.';

    const systemPrompt = [
      'You are EcoTrack AI Assistant for the EcoTrack Forest Management and Monitoring System.',
      langInstruction,
      'STRICT GROUNDING RULES:',
      '1. Use ONLY the provided MongoDB Database Facts JSON below when stating project counts, records, species, fires, patrols, or statuses.',
      '2. NEVER invent, guess, or extrapolate database statistics or records.',
      '3. If the provided database records do not contain enough data to answer part of the question, explicitly state that.',
      '4. Clearly separate "Database Facts" (observed records) from "AI Recommendations" (advisory suggestions).',
      '5. Do NOT claim satellite imagery analysis, computer-vision recognition, or ML predictive forecasting.',
      '',
      `User Role Scope: ${context.roleScope}`,
      `Database Sources Retrieved: ${context.sources.join(', ')}`,
      `MongoDB Database Facts:\n${JSON.stringify(context.facts, null, 2)}`
    ].join('\n');

    const result = await runGeminiCompletion({
      systemPrompt,
      messages: [...safeHistory, { role: 'user', content: cleanQuestion }],
      temperature: 0.2,
      maxTokens: 1100
    });

    res.json({
      answer: result.content,
      detectedLanguage: resolvedLang,
      sources: context.sources,
      model: result.model
    });
  } catch (error) {
    next(error);
  }
});

// POST /api/ai/analyze/incident/:id - Read-only Incident Analysis for human review
router.post('/analyze/incident/:id', authorize('admin', 'officer', 'ranger'), async (req, res, next) => {
  try {
    const language = req.body?.language === 'te' ? 'te' : 'en';
    const incident = await Incident.findById(req.params.id)
      .populate('forest', 'name code region status canopyCoverPercent')
      .populate('assignedOfficer', 'fullName rank badgeId')
      .lean();

    if (!incident) {
      return res.status(404).json({ message: 'Incident not found' });
    }

    const sanitizedIncident = {
      trackingCode: incident.trackingCode,
      title: incident.title,
      category: incident.category,
      currentSeverity: incident.severity,
      currentStatus: incident.status,
      source: incident.source,
      locationText: incident.locationText,
      description: incident.description,
      resolutionNotes: incident.resolutionNotes,
      reportedAt: incident.reportedAt,
      forest: incident.forest || null,
      assignedOfficer: incident.assignedOfficer
        ? { fullName: incident.assignedOfficer.fullName, rank: incident.assignedOfficer.rank }
        : null
    };

    const systemPrompt = [
      `You are a Forest Operations Incident Analyst. Respond in ${language === 'te' ? 'Telugu (తెలుగు)' : 'English'}.`,
      'Analyze ONLY the provided MongoDB incident record.',
      'Structure your Markdown response with these exact sections:',
      '1. **Incident Summary**',
      '2. **Key Observations (Database Facts)**',
      '3. **Suggested Severity for Human Review** (state clearly this is advisory only and has NOT changed the database)',
      '4. **Recommended Next Steps**',
      '5. **Officer Incident Analysis Brief**',
      'Never invent facts not present in the record and never claim satellite or automated sensor verification unless stated in the record.'
    ].join('\n');

    const result = await runGeminiCompletion({
      systemPrompt,
      messages: [{ role: 'user', content: `Incident Record:\n${JSON.stringify(sanitizedIncident, null, 2)}` }],
      temperature: 0.2,
      maxTokens: 900
    });

    await logAudit({
      req,
      action: 'AI_ANALYSIS',
      resource: 'Incident',
      resourceId: incident._id,
      summary: `Generated read-only AI analysis for incident ${incident.trackingCode}`
    });

    res.json({
      trackingCode: incident.trackingCode,
      analysis: result.content,
      model: result.model,
      advisoryOnly: true
    });
  } catch (error) {
    next(error);
  }
});

// POST /api/ai/analyze/domain - Forest, Wildlife, Fire, Patrol AI Analysis
router.post('/analyze/domain', authorize('admin', 'officer', 'ranger'), async (req, res, next) => {
  try {
    const { domain, targetId, language = 'en' } = req.body;
    if (!['forest', 'wildlife', 'fire', 'patrol'].includes(domain)) {
      return res.status(400).json({ message: 'domain must be one of: forest, wildlife, fire, patrol' });
    }

    const context = await retrieveDomainContext({ domain, targetId });
    const langLabel = language === 'te' ? 'Telugu (తెలుగు)' : 'English';

    const systemPrompt = [
      `You are an EcoTrack Ecological & Forest Operations Analyst. Respond in ${langLabel}.`,
      'Use ONLY the actual MongoDB records provided below.',
      'Separate **Observed Database Facts** from **AI Recommendations**.',
      'If a dataset has no records, clearly say so instead of inventing numbers.',
      'Do NOT claim satellite imagery analysis, computer vision, or predictive ML forecasting.',
      `Context JSON:\n${JSON.stringify(context, null, 2)}`
    ].join('\n');

    const result = await runGeminiCompletion({
      systemPrompt,
      messages: [
        {
          role: 'user',
          content: `Provide a concise operational and conservation analysis for ${context.domain} based strictly on the provided MongoDB records.`
        }
      ],
      temperature: 0.2,
      maxTokens: 1000
    });

    await logAudit({
      req,
      action: 'AI_ANALYSIS',
      resource: context.domain,
      resourceId: targetId || '',
      summary: `Generated AI domain analysis for ${context.domain}`
    });

    res.json({
      domain: context.domain,
      analysis: result.content,
      model: result.model,
      factsSummary: context
    });
  } catch (error) {
    next(error);
  }
});

// POST /api/ai/reports/generate - AI Report Assistant
router.post('/reports/generate', authorize('admin', 'officer', 'ranger'), async (req, res, next) => {
  try {
    const { reportType = 'Monthly Operational Summary', startDate = '', endDate = '', forest = 'all', language = 'en' } =
      req.body;

    const reportCtx = await retrieveReportContext({ reportType, startDate, endDate, forestId: forest });
    const langLabel = language === 'te' ? 'Telugu (తెలుగు)' : 'English';

    const systemPrompt = [
      `You are the EcoTrack AI Report Assistant. Generate a "${reportType}" in ${langLabel}.`,
      'Use ONLY the verified MongoDB facts below. Never fabricate statistics.',
      'Format clearly with Markdown headings:',
      '- **Executive Summary (Database Facts)**',
      '- **Key Findings & Operational Metrics**',
      '- **AI Recommendations (Advisory)**',
      'Note the reporting date range and database sources explicitly.',
      'Do NOT claim satellite analysis, image recognition, or predictive forecasting.',
      `Report Context:\n${JSON.stringify(reportCtx, null, 2)}`
    ].join('\n');

    const result = await runGeminiCompletion({
      systemPrompt,
      messages: [{ role: 'user', content: `Generate the ${reportType} report.` }],
      temperature: 0.2,
      maxTokens: 1300
    });

    await logAudit({
      req,
      action: 'AI_REPORT',
      resource: 'Report',
      summary: `Generated AI Report: ${reportType} (${reportCtx.dateRange.startDate} to ${reportCtx.dateRange.endDate})`
    });

    res.json({
      reportType,
      dateRange: reportCtx.dateRange,
      sources: reportCtx.sources,
      facts: {
        forestCount: reportCtx.facts.forestCount,
        totalAreaHectares: reportCtx.facts.totalAreaHectares,
        wildlifeCount: reportCtx.facts.wildlifeCount,
        incidentCount: reportCtx.facts.incidentCount,
        openIncidents: reportCtx.facts.openIncidents,
        fireCount: reportCtx.facts.fireCount,
        activeFires: reportCtx.facts.activeFires,
        patrolCount: reportCtx.facts.patrolCount,
        inspectionCount: reportCtx.facts.inspectionCount
      },
      reportMarkdown: result.content,
      model: result.model
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
