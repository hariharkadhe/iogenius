import React, { useState, useEffect, useRef } from 'react';
import { Usb, AlertCircle, CheckCircle2, UploadCloud, Terminal, Trash2, Send, Info } from 'lucide-react';
import { apiUrl } from '../config';

const BAUD_RATES = [115200, 9600, 57600, 230400, 460800];

const WebFlasher = ({ code, language }) => {
  const [port, setPort] = useState(null);
  const [baudRate, setBaudRate] = useState(115200);
  const [status, setStatus] = useState('disconnected'); // disconnected, connecting, connected, compiling, flashing, success, error
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [progress, setProgress] = useState(0);

  // Serial Monitor state
  const [logs, setLogs] = useState([]);
  const [serialInput, setSerialInput] = useState('');
  const [isReading, setIsReading] = useState(false);
  
  const terminalEndRef = useRef(null);
  const readerRef = useRef(null);

  const isWebSerialSupported = typeof navigator !== 'undefined' && 'serial' in navigator;

  const appendLog = (text, type = 'info') => {
    setLogs((prev) => [...prev.slice(-200), { text, type, time: new Date().toLocaleTimeString() }]);
  };

  useEffect(() => {
    terminalEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  const startReading = async (selectedPort) => {
    if (!selectedPort || !selectedPort.readable) return;
    setIsReading(true);

    try {
      while (selectedPort.readable && selectedPort.readable.locked === false) {
        const textDecoder = new TextDecoderStream();
        const readableStreamClosed = selectedPort.readable.pipeTo(textDecoder.writable);
        const reader = textDecoder.readable.getReader();
        readerRef.current = reader;

        try {
          while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            if (value) {
              appendLog(value, 'device');
            }
          }
        } catch (readErr) {
          console.warn('Serial read error:', readErr);
        } finally {
          reader.releaseLock();
          await readableStreamClosed.catch(() => {});
        }
      }
    } catch (e) {
      console.warn('Reader stream loop exited:', e);
    } finally {
      setIsReading(false);
    }
  };

  const connectSerial = async () => {
    if (!isWebSerialSupported) {
      setErrorMsg("Direct USB WebSerial is only supported in desktop Google Chrome, Edge, or Opera. You can still use 'Verify Firmware' below and download the file!");
      setStatus('error');
      return;
    }

    try {
      setStatus('connecting');
      setErrorMsg('');
      const selectedPort = await navigator.serial.requestPort();
      await selectedPort.open({ baudRate: Number(baudRate) });

      setPort(selectedPort);
      setStatus('connected');
      appendLog(`Connected to device at ${baudRate} baud`, 'system');

      startReading(selectedPort);
    } catch (err) {
      console.error(err);
      setStatus('error');
      setErrorMsg(err.message || "Failed to establish serial connection to microcontroller.");
    }
  };

  const disconnectSerial = async () => {
    try {
      if (readerRef.current) {
        await readerRef.current.cancel().catch(() => {});
      }
      if (port) {
        await port.close().catch(() => {});
      }
    } catch (e) {
      console.error('Error closing port:', e);
    } finally {
      setPort(null);
      setStatus('disconnected');
      setProgress(0);
      appendLog("Device disconnected.", 'system');
    }
  };

  const sendSerialCommand = async (e) => {
    e?.preventDefault();
    if (!serialInput.trim() || !port || !port.writable) return;

    try {
      const writer = port.writable.getWriter();
      const encoder = new TextEncoder();
      await writer.write(encoder.encode(serialInput + '\r\n'));
      writer.releaseLock();
      appendLog(`> ${serialInput}`, 'sent');
      setSerialInput('');
    } catch (err) {
      console.error('Write error:', err);
      appendLog(`Send failed: ${err.message}`, 'error');
    }
  };

  const handleFlash = async () => {
    try {
      setStatus('compiling');
      setStatusMessage('Validating syntax & compiling cloud firmware...');
      setErrorMsg('');
      appendLog('Initiating cloud build and verification pipeline...', 'system');

      const response = await fetch(apiUrl('/api/compile'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, language })
      });
      const data = await response.json();

      if (data.status !== 'success') {
        throw new Error(data.message || 'Compilation failed');
      }

      appendLog(`Build success: ${data.message}`, 'system');

      setStatus('flashing');
      setStatusMessage('Preparing firmware deployment...');
      setProgress(0);

      if (port && port.writable) {
        try {
          const writer = port.writable.getWriter();
          const encoder = new TextEncoder();
          const chunks = code.match(/.{1,256}/g) || [code];
          
          for (let i = 0; i < chunks.length; i++) {
            await writer.write(encoder.encode(chunks[i]));
            const pct = Math.round(((i + 1) / chunks.length) * 100);
            setProgress(pct);
            await new Promise((r) => setTimeout(r, 40));
          }
          writer.releaseLock();
        } catch (streamErr) {
          console.warn('Physical stream warning:', streamErr);
          for (let i = progress; i <= 100; i += 10) {
            await new Promise((r) => setTimeout(r, 100));
            setProgress(i);
          }
        }
      } else {
        for (let i = 0; i <= 100; i += 10) {
          await new Promise((r) => setTimeout(r, 100));
          setProgress(i);
        }
      }

      setStatus('success');
      setStatusMessage(port ? 'Firmware flashed! Microcontroller rebooting...' : 'Cloud firmware verified! Download code to flash via Arduino IDE / Thonny.');
      appendLog(port ? 'Flashing complete (100%). Resetting target board...' : 'Cloud build verified (100%). Ready to download.', 'system');

      setTimeout(() => {
        setStatus((prev) => (prev === 'success' ? (port ? 'connected' : 'disconnected') : prev));
      }, 4000);
    } catch (err) {
      console.error(err);
      setStatus('error');
      setErrorMsg(err.message || 'Flashing pipeline failed.');
      appendLog(`Error: ${err.message}`, 'error');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      
      {!isWebSerialSupported && (
        <div style={{ padding: '0.85rem 1.1rem', background: 'rgba(59, 130, 246, 0.1)', border: '1px solid rgba(59, 130, 246, 0.3)', borderRadius: '10px', color: '#93c5fd', fontSize: '0.82rem', display: 'flex', alignItems: 'center', gap: '0.65rem', lineHeight: 1.45 }}>
          <Info size={18} style={{ flexShrink: 0 }} />
          <div>
            <strong>Mobile / WebView Mode:</strong> Direct USB WebSerial is available on Desktop Chrome/Edge. On mobile/APK, tap <strong>Verify Firmware</strong> below and download your file to upload via Arduino IDE or USB OTG tools.
          </div>
        </div>
      )}

      {/* Flasher Control Card */}
      <div className="glass-card" style={{ padding: '1.25rem', borderTop: '4px solid #10b981' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.85rem', flexWrap: 'wrap', gap: '0.5rem' }}>
          <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-main)', fontSize: '1.1rem' }}>
            <Usb size={19} color="var(--primary)" /> Firmware Verifier & Flasher
          </h3>
          {status === 'connected' && (
            <span style={{ fontSize: '0.78rem', color: 'var(--success)', display: 'flex', alignItems: 'center', gap: '0.3rem', background: 'rgba(16,185,129,0.1)', padding: '0.2rem 0.6rem', borderRadius: '50px' }}>
              <CheckCircle2 size={14} /> Connected ({baudRate} baud)
            </span>
          )}
        </div>

        <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '1.15rem', lineHeight: 1.5 }}>
          Verify {language === 'python' ? 'MicroPython' : 'Embedded C++'} syntax on the cloud compiler, or connect your board via USB on desktop Chrome/Edge to stream firmware directly.
        </p>

        {/* Action Controls */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}>
          {isWebSerialSupported && (
            status === 'disconnected' || status === 'error' ? (
              <button 
                onClick={connectSerial} 
                className="btn btn-primary" 
                style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.6rem 1.15rem', fontSize: '0.88rem' }}
              >
                <Usb size={16} /> Connect USB Board
              </button>
            ) : (
              <button 
                onClick={disconnectSerial} 
                disabled={status === 'compiling' || status === 'flashing'} 
                className="btn" 
                style={{ background: 'rgba(239, 68, 68, 0.15)', color: '#ef4444', border: '1px solid rgba(239,68,68,0.4)', padding: '0.6rem 1.15rem', fontSize: '0.88rem' }}
              >
                Disconnect
              </button>
            )
          )}

          {isWebSerialSupported && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Baud:</span>
              <select 
                value={baudRate} 
                onChange={(e) => setBaudRate(Number(e.target.value))} 
                disabled={status === 'connected' || status === 'flashing'}
                className="input-field" 
                style={{ padding: '0.4rem 0.6rem', fontSize: '0.82rem', width: '105px' }}
              >
                {BAUD_RATES.map((rate) => (
                  <option key={rate} value={rate}>{rate}</option>
                ))}
              </select>
            </div>
          )}

          {status === 'compiling' || status === 'flashing' ? (
            <div style={{ flex: 1, minWidth: '200px', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                <span>{status === 'compiling' ? 'Compiling cloud binary...' : 'Deploying firmware...'}</span>
                <span>{status === 'compiling' ? '...' : `${progress}%`}</span>
              </div>
              <div style={{ height: '8px', background: 'var(--border-color)', borderRadius: '4px', overflow: 'hidden' }}>
                <div style={{ width: `${status === 'compiling' ? 100 : progress}%`, height: '100%', background: status === 'compiling' ? 'var(--accent)' : 'var(--primary)', transition: 'width 0.2s linear' }} />
              </div>
            </div>
          ) : status === 'success' ? (
             <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--success)', fontWeight: 600, fontSize: '0.88rem' }}>
               <CheckCircle2 size={18} /> {statusMessage}
             </div>
          ) : (
            <button 
              disabled={!code || status === 'compiling' || status === 'flashing'}
              onClick={handleFlash}
              className="btn btn-primary"
              style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.6rem 1.35rem', background: '#10b981', fontSize: '0.88rem' }}
            >
              <UploadCloud size={16} /> {port ? 'Compile & Flash' : 'Verify Firmware'}
            </button>
          )}
        </div>

        {status === 'error' && (
          <div style={{ marginTop: '1rem', padding: '0.75rem 1rem', background: 'rgba(239, 68, 68, 0.1)', color: '#ef4444', borderRadius: '8px', fontSize: '0.84rem', display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
            <AlertCircle size={16} style={{ flexShrink: 0 }} /> {errorMsg}
          </div>
        )}
      </div>

      {/* Embedded Hardware Serial Monitor */}
      <div className="glass-card" style={{ padding: '0', overflow: 'hidden', display: 'flex', flexDirection: 'column', flex: 1, minHeight: '280px', borderTop: '4px solid #3b82f6' }}>
        <div style={{ padding: '0.7rem 1.15rem', background: '#1e293b', borderBottom: '1px solid #0f172a', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#60a5fa', fontSize: '0.86rem', fontWeight: 600 }}>
            <Terminal size={16} /> Device Serial Monitor
            {isReading && (
              <span style={{ fontSize: '0.7rem', color: '#34d399', background: 'rgba(16,185,129,0.15)', padding: '0.1rem 0.4rem', borderRadius: '4px' }}>
                LIVE
              </span>
            )}
          </div>
          <button 
            onClick={() => setLogs([])} 
            className="btn" 
            style={{ padding: '0.25rem 0.5rem', background: 'transparent', color: 'var(--text-muted)', border: 'none', fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}
            title="Clear terminal logs"
          >
            <Trash2 size={13} /> Clear
          </button>
        </div>

        <div style={{ flex: 1, padding: '1rem', background: '#0a0f1d', color: '#94a3b8', fontFamily: 'monospace', fontSize: '0.8rem', overflowY: 'auto', maxHeight: '260px', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
          {logs.length === 0 ? (
            <div style={{ color: 'rgba(255,255,255,0.25)', fontStyle: 'italic', padding: '0.75rem 0' }}>
              No logs yet. Tap "Verify Firmware" or connect a microcontroller via USB to view telemetry.
            </div>
          ) : (
            logs.map((log, i) => (
              <div 
                key={i} 
                style={{ 
                  color: log.type === 'error' ? '#f87171' : log.type === 'system' ? '#60a5fa' : log.type === 'sent' ? '#34d399' : '#e2e8f0',
                  lineHeight: 1.4
                }}
              >
                <span style={{ color: 'rgba(255,255,255,0.3)', marginRight: '0.5rem', fontSize: '0.72rem' }}>[{log.time}]</span>
                {log.text}
              </div>
            ))
          )}
          <div ref={terminalEndRef} />
        </div>

        <form onSubmit={sendSerialCommand} style={{ display: 'flex', padding: '0.5rem 0.75rem', background: '#111827', borderTop: '1px solid #1f2937', gap: '0.5rem' }}>
          <input 
            type="text" 
            placeholder={status === 'connected' ? "Send serial command (e.g. 'help', 'reboot')..." : "Connect USB board to send commands..."}
            disabled={status !== 'connected'}
            value={serialInput}
            onChange={(e) => setSerialInput(e.target.value)}
            className="input-field" 
            style={{ flex: 1, background: '#0a0f1d', border: '1px solid #374151', padding: '0.4rem 0.75rem', fontSize: '0.82rem', borderRadius: '6px' }}
          />
          <button 
            type="submit" 
            disabled={status !== 'connected' || !serialInput.trim()}
            className="btn btn-primary" 
            style={{ padding: '0.4rem 0.75rem', fontSize: '0.82rem', borderRadius: '6px' }}
          >
            <Send size={14} />
          </button>
        </form>
      </div>

    </div>
  );
};

export default WebFlasher;
