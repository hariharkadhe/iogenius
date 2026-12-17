import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext';
import { 
  BrainCircuit, User, LogOut, Send, Cpu, 
  Settings, Activity, Zap, CheckCircle2, Monitor, Loader2,
  Code, Terminal, Cloud, Bug, Copy, Check, Download, Plus, Sparkles, MessageSquare, Layers
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

import ShoppingCart from '../components/ShoppingCart';
import BreadboardViewer from '../components/BreadboardViewer';
import ThemeToggle from '../components/ThemeToggle';
import ServerStatus from '../components/ServerStatus';
import { apiUrl, getApiBaseUrl } from '../config';

const STARTER_PROMPTS = [
  {
    title: 'Smart Plant Moisture & Pump',
    desc: 'ESP32 + capacitive soil sensor + 5V relay water pump'
  },
  {
    title: 'Home Automation Smart Relay',
    desc: 'ESP8266 + 4-channel relay + DHT22 temp sensor + Blynk'
  },
  {
    title: 'Mini Weather Station with OLED',
    desc: 'Raspberry Pi Pico + BME280 sensor + 0.96" I2C OLED'
  },
  {
    title: 'Intruder Alarm System',
    desc: 'Arduino Uno + PIR motion sensor + Piezo buzzer + LED indicator'
  }
];

const Workspace = () => {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  
  const [prompt, setPrompt] = useState('');
  const [chatHistory, setChatHistory] = useState(() => {
    const saved = sessionStorage.getItem('iogenius_chat');
    return saved ? JSON.parse(saved) : [{ role: 'ai', content: 'Welcome to the Architect Workspace. Describe the IoT hardware system you want to build, and I will generate a complete implementation plan.' }];
  });
  
  const [isGenerating, setIsGenerating] = useState(false);
  const [isDebugMode, setIsDebugMode] = useState(false);
  const [copied, setCopied] = useState(false);
  const [mobileTab, setMobileTab] = useState('chat'); // 'chat' | 'output'
  
  // Data from Python Backend
  const [hardware, setHardware] = useState(() => {
    const saved = sessionStorage.getItem('iogenius_hardware');
    return saved ? JSON.parse(saved) : null;
  });
  const [software, setSoftware] = useState(() => {
    const saved = sessionStorage.getItem('iogenius_software');
    return saved ? JSON.parse(saved) : null;
  });
  
  const [showCode, setShowCode] = useState(() => {
    return sessionStorage.getItem('iogenius_showCode') === 'true';
  });

  // Persist State
  useEffect(() => {
    sessionStorage.setItem('iogenius_chat', JSON.stringify(chatHistory));
  }, [chatHistory]);

  useEffect(() => {
    if (hardware) sessionStorage.setItem('iogenius_hardware', JSON.stringify(hardware));
  }, [hardware]);

  useEffect(() => {
    if (software) sessionStorage.setItem('iogenius_software', JSON.stringify(software));
  }, [software]);

  useEffect(() => {
    sessionStorage.setItem('iogenius_showCode', showCode);
  }, [showCode]);

  const chatEndRef = useRef(null);

  const scrollToBottom = () => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [chatHistory, isGenerating]);

  const handleCopyCode = async () => {
    if (!software?.code) return;
    try {
      await navigator.clipboard.writeText(software.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (e) {
      console.error(e);
    }
  };

  const handleDownloadCode = () => {
    if (!software?.code) return;
    const isPython = software.language === 'python';
    const filename = isPython ? 'main.py' : 'firmware.ino';
    const blob = new Blob([software.code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleResetWorkspace = () => {
    if (window.confirm("Start a new project? This will clear current workspace session.")) {
      sessionStorage.removeItem('iogenius_hardware');
      sessionStorage.removeItem('iogenius_software');
      sessionStorage.removeItem('iogenius_showCode');
      sessionStorage.removeItem('iogenius_chat');
      setHardware(null);
      setSoftware(null);
      setShowCode(false);
      setMobileTab('chat');
      setChatHistory([{ role: 'ai', content: 'Ready for a new project. Describe what you want to build!' }]);
      setPrompt('');
    }
  };

  const handleGenerate = async (e, customPrompt = null) => {
    if (e && e.preventDefault) e.preventDefault();
    const targetPrompt = customPrompt || prompt;
    if (!targetPrompt.trim() || isGenerating) return;

    if (isDebugMode && (!hardware || !software)) {
      setChatHistory(prev => [...prev, { role: 'ai', content: "You need to generate a project first before you can debug it!" }]);
      return;
    }

    const currentPrompt = targetPrompt;
    const updatedHistory = [...chatHistory, { role: 'user', content: currentPrompt }];
    setChatHistory(updatedHistory);
    setPrompt('');
    setIsGenerating(true);
    setMobileTab('chat');
    
    if (!isDebugMode) {
      setShowCode(false);
    }

    try {
      if (isDebugMode) {
        const response = await fetch(apiUrl('/api/debug'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ 
            error_message: currentPrompt,
            hardware: hardware,
            software: software
          })
        });
        
        const data = await response.json();
        
        if (data.status === 'success') {
          let debugMsg = `**Diagnosis:** ${data.diagnosis}\n\n**Solutions:**\n` + (data.solution_steps || []).map((s, i) => `${i+1}. ${s}`).join('\n');
          setChatHistory(prev => [...prev, { role: 'ai', content: debugMsg, isDebug: true }]);
        } else {
          setChatHistory(prev => [...prev, { role: 'ai', content: data.message || "An error occurred while debugging." }]);
        }

      } else {
        const response = await fetch(apiUrl('/api/generate'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ history: updatedHistory })
        });
        
        const data = await response.json();
        
        if (data.status === 'success') {
          setHardware(data.hardware);
          setSoftware(data.software);
          setChatHistory(prev => [...prev, { role: 'ai', content: data.message }]);
          setMobileTab('output');
          
          if (user && user.id) {
            try {
              await fetch(apiUrl('/api/projects'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  user_id: user.id,
                  prompt: currentPrompt,
                  hardware: data.hardware,
                  software: data.software
                })
              });
            } catch (e) {
              console.error("Failed to save project to DB", e);
            }
          }
        } else {
          setChatHistory(prev => [...prev, { role: 'ai', content: data.message || "An error occurred while generating the plan." }]);
        }
      }
    } catch (error) {
      console.error(error);
      const endpointLabel = getApiBaseUrl() || window.location.origin;
      setChatHistory(prev => [...prev, { role: 'ai', content: `Error connecting to backend at ${endpointLabel}. Tap the Cloud/Server status pill in the top bar to verify or configure the server URL.` }]);
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="workspace-shell">
      {/* Top Navbar */}
      <header className="workspace-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', fontWeight: 800, fontSize: '1.15rem', minWidth: 0 }}>
          <BrainCircuit color="var(--primary)" size={22} style={{ flexShrink: 0 }} />
          <span className="text-gradient" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>IOGENIUS</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
          <ServerStatus compact />
          <button onClick={handleResetWorkspace} className="btn" style={{ padding: '0.4rem 0.65rem', background: 'var(--glass-bg)', color: 'var(--text-main)', border: '1px solid var(--border-color)', fontSize: '0.8rem' }} title="Reset workspace">
            <Plus size={14} /> New
          </button>
          <button onClick={() => navigate('/dashboard')} className="btn" style={{ padding: '0.4rem 0.65rem', background: 'var(--glass-bg)', color: 'var(--primary)', border: '1px solid var(--border-color)', fontSize: '0.8rem' }}>
            Vault
          </button>
          <ThemeToggle />
          <span className="workspace-user-label" style={{ color: 'var(--text-muted)', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.35rem', marginLeft: '0.25rem' }}>
            <User size={15} /> {user?.name || 'Developer'}
          </span>
          <button onClick={() => { logout(); navigate('/login'); }} className="btn" style={{ padding: '0.4rem 0.65rem', background: 'var(--glass-bg)', color: 'var(--text-muted)', border: '1px solid var(--border-color)', fontSize: '0.8rem' }} title="Logout">
            <LogOut size={14} />
          </button>
        </div>
      </header>

      {/* Mobile Tab Switcher (Visible <= 900px) */}
      <div className="workspace-mobile-tabs">
        <button
          type="button"
          onClick={() => setMobileTab('chat')}
          style={{
            padding: '0.75rem',
            border: 'none',
            borderBottom: mobileTab === 'chat' ? '2px solid var(--primary)' : '2px solid transparent',
            background: mobileTab === 'chat' ? 'rgba(59,130,246,0.08)' : 'transparent',
            color: mobileTab === 'chat' ? 'var(--primary)' : 'var(--text-muted)',
            fontWeight: 600,
            fontSize: '0.875rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.4rem',
            cursor: 'pointer'
          }}
        >
          <MessageSquare size={16} /> AI Architect
        </button>
        <button
          type="button"
          onClick={() => setMobileTab('output')}
          style={{
            padding: '0.75rem',
            border: 'none',
            borderBottom: mobileTab === 'output' ? '2px solid var(--primary)' : '2px solid transparent',
            background: mobileTab === 'output' ? 'rgba(59,130,246,0.08)' : 'transparent',
            color: mobileTab === 'output' ? 'var(--primary)' : 'var(--text-muted)',
            fontWeight: 600,
            fontSize: '0.875rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.4rem',
            cursor: 'pointer'
          }}
        >
          <Layers size={16} /> Design & Code {hardware && <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: '#10b981' }} />}
        </button>
      </div>

      {/* Main Workspace Area (Split Screen on Desktop, Tabbed on Mobile) */}
      <main className="workspace-main">
        
        {/* LEFT PANEL: Chat / Project Input */}
        <div className={`workspace-chat-pane ${mobileTab !== 'chat' ? 'workspace-pane-hidden-mobile' : ''}`}>
          
          <div style={{ padding: '1rem 1.25rem', borderBottom: '1px solid rgba(255,255,255,0.05)', background: 'rgba(0,0,0,0.2)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
            <div>
              <h2 style={{ margin: 0, fontSize: '1.05rem', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <Settings size={17} color="var(--primary)" /> Project Definition
              </h2>
              <p style={{ margin: '0.15rem 0 0 0', fontSize: '0.8rem', color: 'var(--text-muted)' }}>Discuss and refine requirements</p>
            </div>
            <button 
              onClick={() => setIsDebugMode(!isDebugMode)}
              className={`btn-debug-toggle ${isDebugMode ? 'on' : 'off'}`}
            >
              <Bug size={15} /> {isDebugMode ? 'Debug ON' : 'Debug'}
            </button>
          </div>

          <div style={{ flex: 1, overflowY: 'auto', padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            {chatHistory.map((msg, idx) => (
              <motion.div 
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                key={idx} 
                style={{ 
                  display: 'flex', 
                  flexDirection: 'column',
                  alignItems: msg.role === 'user' ? 'flex-end' : 'flex-start' 
                }}
              >
                <div style={{ 
                  display: 'flex', 
                  alignItems: 'center', 
                  gap: '0.5rem', 
                  marginBottom: '0.35rem',
                  fontSize: '0.72rem',
                  color: 'var(--text-muted)',
                  textTransform: 'uppercase',
                  letterSpacing: '1px'
                }}>
                  {msg.role === 'ai' ? <><BrainCircuit size={14} color="var(--primary)" /> System</> : <><User size={14} /> You</>}
                </div>
                <div style={{ 
                  background: msg.role === 'user' ? 'linear-gradient(135deg, rgba(59, 130, 246, 0.2), rgba(139, 92, 246, 0.1))' : (msg.isDebug ? 'rgba(239, 68, 68, 0.1)' : 'var(--glass-bg)'),
                  border: `1px solid ${msg.role === 'user' ? 'rgba(59, 130, 246, 0.4)' : (msg.isDebug ? 'rgba(239, 68, 68, 0.4)' : 'var(--border-color)')}`,
                  padding: '0.9rem 1.1rem',
                  borderRadius: '16px',
                  borderTopLeftRadius: msg.role === 'ai' ? '4px' : '16px',
                  borderTopRightRadius: msg.role === 'user' ? '4px' : '16px',
                  maxWidth: '92%',
                  lineHeight: 1.55,
                  color: msg.role === 'user' ? '#fff' : 'var(--text-main)',
                  fontSize: '0.9rem',
                  boxShadow: msg.role === 'user' ? '0 4px 20px rgba(59, 130, 246, 0.15)' : '0 4px 15px rgba(0,0,0,0.1)',
                  whiteSpace: 'pre-wrap',
                  backdropFilter: 'blur(10px)'
                }}>
                  {msg.content}
                </div>
              </motion.div>
            ))}

            {/* Quick starters inside chat on mobile when empty */}
            {!hardware && !isGenerating && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginTop: '0.25rem' }}>
                {STARTER_PROMPTS.slice(0, 2).map((item, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => handleGenerate(null, `${item.title}: ${item.desc}`)}
                    className="btn"
                    style={{
                      padding: '0.45rem 0.75rem',
                      fontSize: '0.78rem',
                      background: 'rgba(59,130,246,0.1)',
                      color: '#93c5fd',
                      border: '1px solid rgba(59,130,246,0.3)',
                      borderRadius: '999px'
                    }}
                  >
                    <Sparkles size={12} /> {item.title}
                  </button>
                ))}
              </div>
            )}
            
            {isGenerating && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', color: 'var(--primary)', padding: '0.5rem 0' }}>
                <Loader2 size={18} className="animate-spin" style={{ animation: 'spin 1s linear infinite' }} />
                <span style={{ fontSize: '0.85rem' }}>IoT Architect AI is compiling design & firmware...</span>
              </motion.div>
            )}
            <div ref={chatEndRef} />
          </div>

          <div style={{ padding: '1rem 1.25rem', background: 'rgba(0,0,0,0.3)', borderTop: '1px solid var(--border-color)' }}>
            <form onSubmit={handleGenerate} style={{ display: 'flex', gap: '0.65rem' }}>
              <textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    if (prompt.trim() && !isGenerating) {
                      handleGenerate(e);
                    }
                  }
                }}
                disabled={isGenerating}
                placeholder={isDebugMode ? "Describe your physical hardware error..." : "e.g. Build a smart greenhouse monitor with ESP32..."}
                className="input-field chat-input-glow"
                style={{ 
                  flex: 1, 
                  background: 'rgba(15, 23, 42, 0.8)', 
                  resize: 'none', 
                  minHeight: '52px', 
                  padding: '0.8rem 1rem',
                  borderRadius: '14px',
                  border: isDebugMode ? '1px solid #ef4444' : '1px solid var(--border-color)',
                  color: 'var(--text-main)',
                  fontSize: '0.95rem',
                  boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.2)',
                  transition: 'all 0.3s ease'
                }}
                rows={2}
              />
              <button 
                type="submit" 
                disabled={!prompt.trim() || isGenerating}
                className={`btn ${isDebugMode ? 'btn-send-debug' : 'btn-send-normal'}`}
                style={{ 
                  borderRadius: '14px', 
                  padding: '0 1.15rem',
                  boxShadow: '0 4px 15px rgba(59, 130, 246, 0.4)',
                  transition: 'all 0.3s ease',
                  border: 'none',
                  cursor: isGenerating ? 'not-allowed' : 'pointer'
                }}
              >
                <Send size={18} />
              </button>
            </form>
          </div>
        </div>

        {/* RIGHT PANEL: Implementation Plan & Output System */}
        <div className={`workspace-output-pane ${mobileTab !== 'output' ? 'workspace-pane-hidden-mobile' : ''}`}>
          
          <AnimatePresence mode="wait">
            {!hardware ? (
              <motion.div 
                key="empty"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                style={{ minHeight: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', padding: '2rem 1.25rem' }}
              >
                <div style={{ padding: '1.25rem', background: 'rgba(59,130,246,0.1)', borderRadius: '24px', marginBottom: '1.25rem', color: 'var(--primary)' }}>
                  <Cpu size={48} />
                </div>
                <h3 style={{ fontSize: '1.35rem', margin: 0, fontWeight: 700, color: 'var(--text-main)', textAlign: 'center' }}>IoT Architecture Canvas</h3>
                <p style={{ maxWidth: '480px', textAlign: 'center', lineHeight: 1.6, marginTop: '0.5rem', marginBottom: '1.75rem', fontSize: '0.92rem' }}>
                  Describe your IoT system or tap a starter template below to generate components, interactive wiring schematics, and firmware.
                </p>

                <div className="starter-grid">
                  {STARTER_PROMPTS.map((item, i) => (
                    <div 
                      key={i}
                      onClick={() => handleGenerate(null, `${item.title}: ${item.desc}`)}
                      className="glass-card"
                      style={{ 
                        padding: '1rem 1.15rem', 
                        cursor: 'pointer', 
                        border: '1px solid var(--border-color)', 
                        borderRadius: '12px',
                        transition: 'all 0.2s ease',
                        textAlign: 'left'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: 600, color: 'var(--text-main)', fontSize: '0.9rem', marginBottom: '0.25rem' }}>
                        <Sparkles size={14} color="var(--primary)" /> {item.title}
                      </div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', lineHeight: 1.4 }}>
                        {item.desc}
                      </div>
                    </div>
                  ))}
                </div>
              </motion.div>
            ) : (
              <motion.div 
                key="plan"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                className="workspace-output-inner"
              >
                <div style={{ marginBottom: '2rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '1.25rem' }}>
                  <div style={{ display: 'inline-flex', padding: '0.35rem 0.85rem', background: 'rgba(16,185,129,0.1)', color: 'var(--success)', borderRadius: '50px', fontSize: '0.82rem', fontWeight: 600, alignItems: 'center', gap: '0.4rem', marginBottom: '0.85rem' }}>
                    <CheckCircle2 size={15} /> Hardware & Firmware Architecture Ready
                  </div>
                  <h1 style={{ fontSize: 'clamp(1.5rem, 4vw, 2.25rem)', margin: '0 0 0.4rem 0', letterSpacing: '-0.5px' }}>Device Specifications</h1>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.75rem' }}>
                  
                  {/* HARDWARE SECTION */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                    <h2 style={{ color: 'var(--primary)', margin: 0, fontSize: '1.25rem' }}>Hardware Bill of Materials</h2>
                    <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                      {(hardware.sensors?.length || 0) + (hardware.outputs?.length || 0) + 1} Selected Components
                    </span>
                  </div>
                  
                  {/* Microcontroller */}
                  <div className="glass-card" style={{ padding: '0', overflow: 'hidden', borderLeft: '4px solid #3b82f6' }}>
                    <div style={{ padding: '1.15rem 1.25rem', background: 'rgba(59,130,246,0.06)', borderBottom: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                      <div style={{ padding: '0.55rem', background: 'rgba(59,130,246,0.2)', borderRadius: '10px', color: '#60a5fa', flexShrink: 0 }}><Cpu size={22} /></div>
                      <div>
                        <h3 style={{ margin: 0, fontSize: '1.05rem', color: 'var(--text-main)' }}>Target Microcontroller</h3>
                        <p style={{ margin: '0.15rem 0 0 0', color: 'var(--text-muted)', fontSize: '0.825rem' }}>{hardware.microcontroller.desc}</p>
                      </div>
                    </div>
                    <div style={{ padding: '1.25rem' }}>
                      <h4 style={{ fontSize: '1.25rem', margin: '0 0 0.85rem 0', color: '#60a5fa' }}>{hardware.microcontroller.name}</h4>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.75rem', fontSize: '0.88rem' }}>
                        {(hardware.microcontroller.specs || []).map((spec, sIdx) => {
                          const hasColon = spec.includes(': ');
                          const parts = hasColon ? spec.split(': ') : [null, spec];
                          return (
                             <div key={sIdx} style={{ background: 'rgba(0,0,0,0.25)', padding: '0.75rem 0.9rem', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.05)' }}>
                                {parts[0] && <span style={{ color: 'var(--text-muted)', display: 'block', marginBottom: '0.2rem', fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.5px' }}>{parts[0]}</span>}
                                <strong style={{ color: '#f8fafc', fontSize: '0.88rem' }}>{parts[1]}</strong>
                             </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  <div className="two-col-grid">
                    {/* Input Sensors */}
                    <div className="glass-card" style={{ padding: '0', overflow: 'hidden', borderTop: '4px solid #10b981' }}>
                      <div style={{ padding: '0.9rem 1.15rem', background: 'rgba(16,185,129,0.06)', borderBottom: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                        <Activity size={18} color="#34d399" /> <h3 style={{ margin: 0, fontSize: '1rem' }}>Sensors & Inputs</h3>
                      </div>
                      <div style={{ padding: '0.9rem', display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
                        {(hardware.sensors || []).map((s, idx) => (
                          <div key={idx} style={{ background: 'rgba(255,255,255,0.02)', padding: '0.85rem', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.25rem' }}>
                              <h4 style={{ margin: 0, color: '#34d399', fontSize: '0.92rem' }}>{s.name}</h4>
                              <span style={{ fontSize: '0.72rem', color: '#a7f3d0', background: 'rgba(16,185,129,0.1)', padding: '0.1rem 0.4rem', borderRadius: '4px' }}>{s.connection_type}</span>
                            </div>
                            <p style={{ margin: '0.2rem 0 0 0', fontSize: '0.8rem', color: 'var(--text-muted)', lineHeight: 1.4 }}>{s.desc}</p>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Outputs */}
                    <div className="glass-card" style={{ padding: '0', overflow: 'hidden', borderTop: '4px solid #f59e0b' }}>
                      <div style={{ padding: '0.9rem 1.15rem', background: 'rgba(245,158,11,0.06)', borderBottom: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                        <Monitor size={18} color="#fbbf24" /> <h3 style={{ margin: 0, fontSize: '1rem' }}>Outputs & Actuators</h3>
                      </div>
                      <div style={{ padding: '0.9rem', display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
                        {(hardware.outputs || []).map((o, idx) => (
                          <div key={idx} style={{ background: 'rgba(255,255,255,0.02)', padding: '0.85rem', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.25rem' }}>
                              <h4 style={{ margin: 0, color: '#fbbf24', fontSize: '0.92rem' }}>{o.name}</h4>
                              <span style={{ fontSize: '0.72rem', color: '#fde68a', background: 'rgba(245,158,11,0.1)', padding: '0.1rem 0.4rem', borderRadius: '4px' }}>{o.connection_type}</span>
                            </div>
                            <p style={{ margin: '0.2rem 0 0 0', fontSize: '0.8rem', color: 'var(--text-muted)', lineHeight: 1.4 }}>{o.desc}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Automated Shopping Cart */}
                  <ShoppingCart hardware={hardware} />

                  {/* SOFTWARE SECTION */}
                  <div style={{ marginTop: '1rem', paddingTop: '1.5rem', borderTop: '1px dashed var(--border-color)', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                    {!showCode ? (
                      <button onClick={() => setShowCode(true)} className="btn btn-primary" style={{ padding: '0.875rem 2rem', fontSize: '1.05rem', borderRadius: '50px', display: 'flex', alignItems: 'center', gap: '0.6rem', boxShadow: '0 8px 24px rgba(59,130,246,0.35)' }}>
                        <Code size={20} /> Generate Code & Instructions
                      </button>
                    ) : (
                      <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '1.75rem' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.65rem', flexWrap: 'wrap', gap: '0.75rem' }}>
                          <h2 style={{ color: 'var(--accent)', margin: 0, fontSize: '1.25rem' }}>Software & Deployment</h2>
                          <button 
                            onClick={() => navigate('/flasher', { state: { code: software.code, language: software.language } })}
                            className="btn btn-primary" 
                            style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: '#10b981', color: 'white', border: 'none', padding: '0.5rem 1rem', borderRadius: '8px', cursor: 'pointer', fontWeight: 600, fontSize: '0.85rem' }}
                          >
                            <Terminal size={16} /> Flash / Verify Firmware
                          </button>
                        </div>
                        
                        {/* Source Code */}
                        <div className="glass-card" style={{ padding: '0', overflow: 'hidden' }}>
                           <div style={{ padding: '0.8rem 1rem', background: '#1e293b', borderBottom: '1px solid #0f172a', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                             <span style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontFamily: 'monospace', color: '#a5b4fc', fontSize: '0.88rem' }}>
                               <Terminal size={15} /> main.{software.language === 'python' ? 'py' : 'cpp'}
                             </span>
                             <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                               <button 
                                 onClick={handleCopyCode} 
                                 className="btn" 
                                 style={{ padding: '0.35rem 0.7rem', background: 'rgba(255,255,255,0.08)', color: '#fff', border: '1px solid rgba(255,255,255,0.1)', fontSize: '0.78rem', display: 'flex', alignItems: 'center', gap: '0.35rem', borderRadius: '6px' }}
                               >
                                 {copied ? <><Check size={13} color="#34d399" /> Copied</> : <><Copy size={13} /> Copy</>}
                               </button>
                               <button 
                                 onClick={handleDownloadCode} 
                                 className="btn" 
                                 style={{ padding: '0.35rem 0.7rem', background: 'rgba(255,255,255,0.08)', color: '#fff', border: '1px solid rgba(255,255,255,0.1)', fontSize: '0.78rem', display: 'flex', alignItems: 'center', gap: '0.35rem', borderRadius: '6px' }}
                               >
                                 <Download size={13} /> Download
                               </button>
                             </div>
                           </div>
                           <pre style={{ margin: 0, padding: '1.15rem', background: '#0f172a', color: '#f8fafc', overflowX: 'auto', fontSize: '0.84rem', lineHeight: 1.55, fontFamily: 'monospace' }}>
                             <code>{software.code}</code>
                           </pre>
                        </div>

                        {/* Wiring Guide (Text) */}
                        {software.wiring_steps && software.wiring_steps.length > 0 && (
                          <div className="glass-card" style={{ padding: '1.25rem', borderLeft: '4px solid #8b5cf6' }}>
                             <h3 style={{ margin: '0 0 1rem 0', display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '1.08rem' }}><Zap size={18} color="#8b5cf6" /> Step-by-Step Wiring Procedure</h3>
                             <div style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
                               {software.wiring_steps.map((step, idx) => (
                                 <div key={idx} style={{ display: 'flex', gap: '0.85rem', alignItems: 'flex-start' }}>
                                   <div style={{ background: '#8b5cf6', color: '#fff', width: '24px', height: '24px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.8rem', fontWeight: 'bold', flexShrink: 0 }}>{idx + 1}</div>
                                   <div>
                                     <strong style={{ display: 'block', marginBottom: '0.15rem', color: 'var(--text-main)', fontSize: '0.92rem' }}>{step.title}</strong>
                                     <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>{step.desc}</span>
                                   </div>
                                 </div>
                               ))}
                             </div>
                          </div>
                        )}

                        {/* Visual Breadboard Diagrams + Pin-to-Pin Table */}
                        <BreadboardViewer hardware={hardware} connections={software.wiring_connections} />

                        {/* IDE Steps */}
                        <div className="glass-card" style={{ padding: '1.25rem', borderLeft: '4px solid var(--primary)' }}>
                           <h3 style={{ margin: '0 0 1rem 0', display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '1.08rem' }}><Terminal size={18} color="var(--primary)" /> IDE Execution Guide</h3>
                           <div style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
                             {(software.ide_steps || []).map((step, idx) => (
                               <div key={idx} style={{ display: 'flex', gap: '0.85rem', alignItems: 'flex-start' }}>
                                 <div style={{ background: 'var(--primary)', color: '#fff', width: '24px', height: '24px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.8rem', fontWeight: 'bold', flexShrink: 0 }}>{idx + 1}</div>
                                 <div>
                                   <strong style={{ display: 'block', marginBottom: '0.15rem', color: 'var(--text-main)', fontSize: '0.92rem' }}>{step.title}</strong>
                                   <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>{step.desc}</span>
                                 </div>
                               </div>
                             ))}
                           </div>
                        </div>

                        {/* Cloud Steps */}
                        <div className="glass-card" style={{ padding: '1.25rem', borderLeft: '4px solid var(--accent)' }}>
                           <h3 style={{ margin: '0 0 1rem 0', display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '1.08rem' }}><Cloud size={18} color="var(--accent)" /> Cloud Dashboard Setup</h3>
                           <div style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
                             {(software.cloud_steps || []).map((step, idx) => (
                               <div key={idx} style={{ display: 'flex', gap: '0.85rem', alignItems: 'flex-start' }}>
                                 <div style={{ background: 'var(--accent)', color: '#fff', width: '24px', height: '24px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.8rem', fontWeight: 'bold', flexShrink: 0 }}>{idx + 1}</div>
                                 <div>
                                   <strong style={{ display: 'block', marginBottom: '0.15rem', color: 'var(--text-main)', fontSize: '0.92rem' }}>{step.title}</strong>
                                   <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>{step.desc}</span>
                                 </div>
                               </div>
                             ))}
                           </div>
                        </div>

                      </motion.div>
                    )}
                  </div>

                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
};

export default Workspace;
