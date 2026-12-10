import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import PageHeader from '../components/PageHeader';

const SUGGESTED_ENGLISH = [
  'How many forest incidents are currently open?',
  'Summarize recent forest incidents.',
  'Which wildlife species need attention?',
  'Show recent fire alerts.',
  'Summarize patrol activities.',
  'Generate a forest conservation report.'
];

const SUGGESTED_TELUGU = [
  'ప్రస్తుతం ఎన్ని forest incidents ఉన్నాయి?',
  'అడవుల్లో తాజా సమస్యలు ఏమిటి?',
  'ఏ wildlife species సంరక్షణ అవసరం?',
  'తాజా fire alerts వివరించండి.',
  'Patrol activities వివరించండి.',
  'Forest conservation report తయారు చేయండి.'
];

export default function AiAssistantPage() {
  const { user, hasRole } = useAuth();
  const storageKey = `ecotrack_ai_chat_${user?._id || 'anon'}`;

  const [aiStatus, setAiStatus] = useState(null);
  const [language, setLanguage] = useState('auto');
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState(() => {
    try {
      const saved = sessionStorage.getItem(storageKey);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const endRef = useRef(null);

  useEffect(() => {
    api
      .get('/ai/status')
      .then((res) => setAiStatus(res.data))
      .catch(() => {});
  }, []);

  useEffect(() => {
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(messages.slice(-30)));
    } catch {
      // ignore storage quota errors
    }
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, storageKey]);

  const sendMessage = async (questionText) => {
    const clean = (questionText ?? input).trim();
    if (!clean || loading) return;

    setError('');
    const userMsg = { role: 'user', content: clean, ts: new Date().toISOString() };
    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    if (!questionText) setInput('');
    setLoading(true);

    try {
      const historyPayload = nextMessages.slice(-8).map((m) => ({ role: m.role, content: m.content }));
      const res = await api.post('/ai/chat', {
        message: clean,
        language,
        history: historyPayload.slice(0, -1)
      });

      const assistantMsg = {
        role: 'assistant',
        content: res.data.answer,
        sources: res.data.sources || [],
        detectedLanguage: res.data.detectedLanguage,
        model: res.data.model,
        ts: new Date().toISOString()
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to get response from EcoTrack AI Assistant.');
    } finally {
      setLoading(false);
    }
  };

  const handleClear = () => {
    setMessages([]);
    setError('');
    sessionStorage.removeItem(storageKey);
  };

  return (
    <div className="container-fluid px-0" style={{ maxWidth: 1180 }}>
      <PageHeader
        icon="bi-chat-dots"
        title="EcoTrack AI Assistant"
        subtitle="Google Gemini-powered assistant grounded in live MongoDB records · English & తెలుగు (Telugu)"
        actions={
          <>
            <select
              className="form-select form-select-sm"
              style={{ width: 175 }}
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              aria-label="Language selector"
            >
              <option value="auto">Auto Detect Language</option>
              <option value="en">English</option>
              <option value="te">తెలుగు (Telugu)</option>
            </select>
            <button type="button" className="btn btn-outline-secondary btn-sm" onClick={handleClear} disabled={messages.length === 0}>
              <i className="bi bi-trash me-1" /> Clear Chat
            </button>
          </>
        }
      />

      {aiStatus && (!aiStatus.enabled || !aiStatus.configured) && (
        <div className="alert alert-warning py-2 small mb-3 d-flex flex-wrap justify-content-between align-items-center gap-2">
          <div>
            <strong>AI Configuration Needed:</strong>{' '}
            {!aiStatus.enabled
              ? 'AI_ENABLED is set to false on the server.'
              : 'No Gemini API key is active yet.'}
          </div>
          {hasRole('admin', 'superadmin') && (
            <Link to="/settings?tab=ai" className="btn btn-sm eco-btn-primary">
              Configure API Key →
            </Link>
          )}
        </div>
      )}

      <div className="row g-3">
        {/* Suggested Questions Sidebar */}
        <div className="col-12 col-lg-4">
          <div className="eco-card p-3 h-100">
            <h6 className="fw-bold mb-2">Suggested Questions (English)</h6>
            <div className="d-flex flex-column gap-1 mb-3">
              {SUGGESTED_ENGLISH.map((q) => (
                <button
                  key={q}
                  type="button"
                  className="btn btn-sm btn-outline-success text-start"
                  onClick={() => sendMessage(q)}
                  disabled={loading}
                >
                  {q}
                </button>
              ))}
            </div>

            <h6 className="fw-bold mb-2">సూచించిన ప్రశ్నలు (తెలుగు)</h6>
            <div className="d-flex flex-column gap-1">
              {SUGGESTED_TELUGU.map((q) => (
                <button
                  key={q}
                  type="button"
                  className="btn btn-sm btn-outline-primary text-start"
                  onClick={() => sendMessage(q)}
                  disabled={loading}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Chat Area */}
        <div className="col-12 col-lg-8">
          <div className="eco-card d-flex flex-column" style={{ height: '68vh', minHeight: 480 }}>
            <div className="p-3 border-bottom d-flex justify-content-between align-items-center">
              <div className="small fw-semibold">
                Role Scope: <span className="badge text-bg-success text-uppercase">{user?.role}</span>
                {aiStatus?.configured && (
                  <span className="ms-2 text-muted">Model: {aiStatus.model}</span>
                )}
              </div>
              <small className="text-muted">Read-only MongoDB grounding · Facts separated from advice</small>
            </div>

            <div className="flex-grow-1 overflow-auto p-3 d-flex flex-column gap-3">
              {messages.length === 0 ? (
                <div className="text-center text-muted my-auto py-4">
                  <i className="bi bi-trees fs-1 text-success d-block mb-2" />
                  <h6 className="fw-bold">Ask EcoTrack AI Assistant</h6>
                  <p className="small mb-0">
                    Ask in English or Telugu about incidents, fire alerts, wildlife populations, patrols, or conservation summaries.
                  </p>
                </div>
              ) : (
                messages.map((m, idx) => (
                  <div key={idx} className={`eco-chat-bubble ${m.role === 'user' ? 'eco-chat-user' : 'eco-chat-ai'}`}>
                    {m.role === 'user' ? (
                      <div className="small">{m.content}</div>
                    ) : (
                      <>
                        <div className="eco-markdown small">
                          <ReactMarkdown>{m.content}</ReactMarkdown>
                        </div>
                        <div className="mt-2 pt-2 border-top d-flex flex-wrap gap-1 align-items-center">
                          <span className="badge text-bg-secondary" style={{ fontSize: '0.68rem' }}>
                            {m.detectedLanguage === 'te' ? 'తెలుగు' : 'English'}
                          </span>
                          {m.sources?.map((src) => (
                            <span key={src} className="badge text-bg-success" style={{ fontSize: '0.68rem' }}>
                              DB: {src}
                            </span>
                          ))}
                          {m.model && (
                            <small className="text-muted ms-auto" style={{ fontSize: '0.7rem' }}>
                              {m.model}
                            </small>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                ))
              )}

              {loading && (
                <div className="eco-chat-bubble eco-chat-ai">
                  <div className="d-flex align-items-center gap-2 small text-muted">
                    <span className="spinner-border spinner-border-sm text-success" />
                    Retrieving MongoDB records and generating response...
                  </div>
                </div>
              )}
              <div ref={endRef} />
            </div>

            {error && (
              <div className="px-3 pb-2">
                <div className="alert alert-danger py-2 small mb-0 d-flex justify-content-between align-items-center">
                  <span>{error}</span>
                  <button type="button" className="btn-close btn-sm" onClick={() => setError('')} />
                </div>
              </div>
            )}

            <form
              className="p-3 border-top d-flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                sendMessage();
              }}
            >
              <input
                type="text"
                className="form-control"
                placeholder="Ask in English or తెలుగు..."
                value={input}
                onChange={(e) => setInput(e.target.value)}
                disabled={loading}
              />
              <button type="submit" className="btn eco-btn-primary px-4" disabled={loading || !input.trim()}>
                <i className="bi bi-send" />
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
