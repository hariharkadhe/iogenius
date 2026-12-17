import React, { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Code, Copy, Check, Download } from 'lucide-react';
import WebFlasher from '../components/WebFlasher';
import ThemeToggle from '../components/ThemeToggle';
import ServerStatus from '../components/ServerStatus';

const FlasherWorkspace = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [copied, setCopied] = useState(false);

  const { initialCode, initialLanguage } = (() => {
    if (location.state?.code) {
      return { initialCode: location.state.code, initialLanguage: location.state.language || 'cpp' };
    }
    const saved = sessionStorage.getItem('iogenius_software');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed.code) {
          return { initialCode: parsed.code, initialLanguage: parsed.language || 'cpp' };
        }
      } catch (e) {
        console.error(e);
      }
    }
    return {
      initialCode: `// No code provided.\n// Visit the Architect Workspace to generate an IoT firmware plan.`,
      initialLanguage: 'cpp'
    };
  })();

  const [code] = useState(initialCode);
  const [language] = useState(initialLanguage);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (e) {
      console.error(e);
    }
  };

  const handleDownload = () => {
    const isPython = language === 'python';
    const filename = isPython ? 'main.py' : 'firmware.ino';
    const blob = new Blob([code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-main)', color: 'var(--text-main)', display: 'flex', flexDirection: 'column' }}>
      
      {/* Header */}
      <header style={{ padding: '1rem 1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-color)', background: 'var(--bg-secondary)', backdropFilter: 'blur(12px)', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <button 
            onClick={() => navigate('/workspace')} 
            className="btn" 
            style={{ background: 'transparent', color: 'var(--text-muted)', padding: '0.4rem', border: 'none', cursor: 'pointer' }}
            title="Return to Workspace"
          >
            <ArrowLeft size={22} />
          </button>
          <div>
            <h1 style={{ fontSize: '1.15rem', margin: 0, letterSpacing: '-0.5px' }}>Device Deployment</h1>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Target: {language === 'python' ? 'MicroPython Script' : 'Embedded C++ / Arduino'}</span>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
          <ServerStatus compact />
          <ThemeToggle />
        </div>
      </header>

      {/* Split Screen Layout (Responsive 1-col on mobile) */}
      <main className="flasher-grid">
        
        {/* Left Side: Code Viewer */}
        <div style={{ display: 'flex', flexDirection: 'column', minHeight: '300px', overflow: 'hidden' }}>
          <div className="glass-card" style={{ flex: 1, padding: '0', display: 'flex', flexDirection: 'column', overflow: 'hidden', borderTop: '4px solid #6366f1' }}>
             <div style={{ padding: '0.8rem 1rem', background: '#1e293b', borderBottom: '1px solid #0f172a', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
               <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontFamily: 'monospace', color: '#a5b4fc', fontWeight: 'bold', fontSize: '0.88rem' }}>
                 <Code size={16} /> Source ({language})
               </span>
               <div style={{ display: 'flex', gap: '0.5rem' }}>
                 <button 
                   onClick={handleCopy} 
                   className="btn" 
                   style={{ padding: '0.35rem 0.7rem', background: 'rgba(255,255,255,0.08)', color: '#fff', border: '1px solid rgba(255,255,255,0.1)', fontSize: '0.78rem', display: 'flex', alignItems: 'center', gap: '0.35rem', borderRadius: '6px' }}
                 >
                   {copied ? <><Check size={13} color="#34d399" /> Copied</> : <><Copy size={13} /> Copy</>}
                 </button>
                 <button 
                   onClick={handleDownload} 
                   className="btn" 
                   style={{ padding: '0.35rem 0.7rem', background: 'rgba(255,255,255,0.08)', color: '#fff', border: '1px solid rgba(255,255,255,0.1)', fontSize: '0.78rem', display: 'flex', alignItems: 'center', gap: '0.35rem', borderRadius: '6px' }}
                 >
                   <Download size={13} /> Download
                 </button>
               </div>
             </div>
             <div style={{ flex: 1, overflowY: 'auto', background: '#0f172a', maxHeight: '65vh' }}>
               <pre style={{ margin: 0, padding: '1.15rem', color: '#f8fafc', fontSize: '0.84rem', lineHeight: 1.5, fontFamily: 'monospace' }}>
                 <code>{code}</code>
               </pre>
             </div>
          </div>
        </div>

        {/* Right Side: Flasher & Hardware Terminal */}
        <div style={{ display: 'flex', flexDirection: 'column', overflowY: 'auto' }}>
          <WebFlasher code={code} language={language} />
        </div>

      </main>
    </div>
  );
};

export default FlasherWorkspace;
