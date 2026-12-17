import React, { useState, useEffect, useCallback } from 'react';
import { Server, Database, Sparkles, CheckCircle2, XCircle, RefreshCw, Settings, X, Wifi } from 'lucide-react';
import { apiUrl, getApiBaseUrl, getStoredApiUrl, setStoredApiUrl, isNativeApp } from '../config';

const ServerStatus = ({ compact = false }) => {
  const [health, setHealth] = useState({ checking: true, online: false, databaseOk: false, geminiOk: false, message: '' });
  const [modalOpen, setModalOpen] = useState(false);
  const [customUrl, setCustomUrl] = useState(() => getStoredApiUrl());
  const [testResult, setTestResult] = useState(null);

  const checkHealth = useCallback(async () => {
    setHealth((prev) => ({ ...prev, checking: true }));
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      const res = await fetch(apiUrl('/api/health'), { signal: controller.signal });
      clearTimeout(timeout);
      const data = await res.json();
      setHealth({
        checking: false,
        online: res.ok && data.api === 'online',
        databaseOk: Boolean(data.database_ok ?? data.database === 'connected'),
        geminiOk: Boolean(data.gemini_configured),
        message: data.database || 'Connected'
      });
    } catch (err) {
      setHealth({
        checking: false,
        online: false,
        databaseOk: false,
        geminiOk: false,
        message: err.name === 'AbortError' ? 'Connection timed out' : 'Server unreachable'
      });
    }
  }, []);

  useEffect(() => {
    checkHealth();
  }, [checkHealth]);

  const handleSaveUrl = async (e) => {
    e.preventDefault();
    setStoredApiUrl(customUrl);
    setTestResult({ testing: true });
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      const res = await fetch(apiUrl('/api/health'), { signal: controller.signal });
      clearTimeout(timeout);
      const data = await res.json();
      setTestResult({
        testing: false,
        ok: res.ok && data.api === 'online',
        detail: `API: ${data.api} | MongoDB: ${data.database}`
      });
      checkHealth();
    } catch (err) {
      setTestResult({
        testing: false,
        ok: false,
        detail: `Could not reach ${getApiBaseUrl() || window.location.origin} (${err.message})`
      });
      checkHealth();
    }
  };

  const handleReset = () => {
    setCustomUrl('');
    setStoredApiUrl('');
    setTestResult(null);
    checkHealth();
  };

  const allGood = health.online && health.databaseOk;

  return (
    <>
      <button
        type="button"
        onClick={() => setModalOpen(true)}
        className="btn"
        style={{
          padding: compact ? '0.4rem 0.65rem' : '0.4rem 0.75rem',
          background: allGood ? 'rgba(16, 185, 129, 0.12)' : health.checking ? 'var(--glass-bg)' : 'rgba(239, 68, 68, 0.14)',
          color: allGood ? '#34d399' : health.checking ? 'var(--text-muted)' : '#f87171',
          border: `1px solid ${allGood ? 'rgba(16, 185, 129, 0.35)' : health.checking ? 'var(--border-color)' : 'rgba(239, 68, 68, 0.4)'}`,
          fontSize: '0.8rem',
          borderRadius: '999px',
          display: 'inline-flex',
          alignItems: 'center',
          gap: '0.4rem'
        }}
        title="Server & Database Status (Click to configure)"
      >
        <span
          style={{
            width: '8px',
            height: '8px',
            borderRadius: '50%',
            background: allGood ? '#10b981' : health.checking ? '#94a3b8' : '#ef4444'
          }}
        />
        {!compact && (
          <span>{health.checking ? 'Checking...' : allGood ? 'Cloud Online' : health.online ? 'DB Issue' : 'Server Offline'}</span>
        )}
        <Settings size={13} />
      </button>

      {modalOpen && (
        <div
          onClick={() => setModalOpen(false)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(2, 6, 23, 0.75)',
            backdropFilter: 'blur(6px)',
            zIndex: 999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem'
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="glass-card"
            style={{
              width: '100%',
              maxWidth: '460px',
              padding: '1.5rem',
              background: 'var(--bg-secondary)',
              border: '1px solid var(--border-color)'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', fontWeight: 700, fontSize: '1.1rem' }}>
                <Server size={20} color="var(--primary)" /> Server & Database Status
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                style={{ background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: '0.25rem' }}
              >
                <X size={20} />
              </button>
            </div>

            {/* Live Status Cards */}
            <div style={{ display: 'grid', gap: '0.6rem', marginBottom: '1.25rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.65rem 0.9rem', borderRadius: '8px', background: 'var(--glass-bg)', border: '1px solid var(--border-color)', fontSize: '0.85rem' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}><Wifi size={15} color="var(--primary)" /> Backend API</span>
                <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', color: health.online ? '#34d399' : '#f87171', fontWeight: 600 }}>
                  {health.online ? <><CheckCircle2 size={15} /> Online</> : <><XCircle size={15} /> Offline</>}
                </span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.65rem 0.9rem', borderRadius: '8px', background: 'var(--glass-bg)', border: '1px solid var(--border-color)', fontSize: '0.85rem' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}><Database size={15} color="#10b981" /> MongoDB Atlas</span>
                <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', color: health.databaseOk ? '#34d399' : '#f87171', fontWeight: 600 }}>
                  {health.databaseOk ? <><CheckCircle2 size={15} /> Connected</> : <><XCircle size={15} /> Disconnected</>}
                </span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.65rem 0.9rem', borderRadius: '8px', background: 'var(--glass-bg)', border: '1px solid var(--border-color)', fontSize: '0.85rem' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}><Sparkles size={15} color="#a855f7" /> Gemini AI Engine</span>
                <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', color: health.geminiOk ? '#34d399' : '#fbbf24', fontWeight: 600 }}>
                  {health.geminiOk ? <><CheckCircle2 size={15} /> Ready</> : 'Fallback Mode'}
                </span>
              </div>
            </div>

            {/* Active endpoint info */}
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: '1rem', lineHeight: 1.4 }}>
              Active Endpoint: <code style={{ color: '#93c5fd' }}>{getApiBaseUrl() || `${window.location.origin} (Same-Origin)`}</code>
            </div>

            {/* Custom URL form */}
            <form onSubmit={handleSaveUrl} style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <label style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-main)' }}>
                Backend Server URL {isNativeApp() ? '(Required for APK unless compiled with VITE_API_BASE_URL)' : '(Optional override)'}
              </label>
              <input
                type="url"
                className="input-field"
                placeholder="https://your-iogenius-app.onrender.com or http://192.168.1.10:8000"
                value={customUrl}
                onChange={(e) => setCustomUrl(e.target.value)}
                style={{ width: '100%', fontSize: '0.85rem' }}
              />

              {testResult && !testResult.testing && (
                <div style={{
                  padding: '0.6rem 0.8rem',
                  borderRadius: '8px',
                  fontSize: '0.8rem',
                  background: testResult.ok ? 'rgba(16, 185, 129, 0.12)' : 'rgba(239, 68, 68, 0.12)',
                  color: testResult.ok ? '#34d399' : '#f87171',
                  border: `1px solid ${testResult.ok ? 'rgba(16, 185, 129, 0.3)' : 'rgba(239, 68, 68, 0.3)'}`
                }}>
                  {testResult.detail}
                </div>
              )}

              <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', marginTop: '0.25rem' }}>
                <button type="submit" className="btn btn-primary" style={{ flex: 1, padding: '0.6rem 1rem', fontSize: '0.85rem' }}>
                  Save & Test
                </button>
                <button type="button" onClick={checkHealth} className="btn" style={{ padding: '0.6rem 0.9rem', background: 'var(--glass-bg)', color: 'var(--text-main)', border: '1px solid var(--border-color)', fontSize: '0.85rem' }}>
                  <RefreshCw size={15} /> Refresh
                </button>
                {customUrl && (
                  <button type="button" onClick={handleReset} className="btn" style={{ padding: '0.6rem 0.9rem', background: 'var(--glass-bg)', color: 'var(--text-muted)', border: '1px solid var(--border-color)', fontSize: '0.85rem' }}>
                    Reset
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};

export default ServerStatus;
