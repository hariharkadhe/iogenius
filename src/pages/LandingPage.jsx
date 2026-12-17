import React from 'react';
import { Link } from 'react-router-dom';
import { BrainCircuit, Cpu, Zap, ArrowRight, Database } from 'lucide-react';
import { motion } from 'framer-motion';
import { useAuth } from '../AuthContext';
import ServerStatus from '../components/ServerStatus';

const LandingPage = () => {
  const { user } = useAuth();

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      {/* Navigation */}
      <nav className="landing-nav" style={{ background: 'rgba(15, 23, 42, 0.85)', backdropFilter: 'blur(10px)', position: 'sticky', top: 0, zIndex: 50, borderBottom: '1px solid var(--border-color)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', fontWeight: 800, fontSize: '1.35rem', letterSpacing: '-0.5px' }}>
          <BrainCircuit color="var(--primary)" size={28} /> 
          <span className="text-gradient">IOGENIUS</span>
        </div>
        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <ServerStatus compact />
          {user ? (
            <>
              <Link to="/workspace" className="btn btn-primary" style={{ padding: '0.55rem 1.1rem', fontSize: '0.9rem' }}>Open Studio</Link>
              <Link to="/dashboard" className="btn" style={{ background: 'var(--glass-bg)', color: 'var(--text-main)', border: '1px solid var(--border-color)', padding: '0.55rem 1.1rem', fontSize: '0.9rem' }}>Vault</Link>
            </>
          ) : (
            <>
              <Link to="/login" className="btn" style={{ background: 'var(--glass-bg)', color: 'var(--text-main)', border: '1px solid var(--border-color)', padding: '0.55rem 1.1rem', fontSize: '0.9rem' }}>Sign In</Link>
              <Link to="/signup" className="btn btn-primary" style={{ padding: '0.55rem 1.1rem', fontSize: '0.9rem' }}>Start Building</Link>
            </>
          )}
        </div>
      </nav>

      <main style={{ flex: 1 }}>
        {/* Hero Section */}
        <section style={{ padding: '4.5rem 1.25rem', textAlign: 'center', position: 'relative', overflow: 'hidden' }}>
          {/* Animated Background Orbs */}
          <motion.div 
            animate={{ scale: [1, 1.2, 1], opacity: [0.3, 0.5, 0.3] }} 
            transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }}
            style={{ position: 'absolute', top: '10%', left: '20%', width: '400px', height: '400px', background: 'rgba(59, 130, 246, 0.2)', borderRadius: '50%', filter: 'blur(100px)', zIndex: -1 }} 
          />
          <motion.div 
            animate={{ scale: [1, 1.5, 1], opacity: [0.2, 0.4, 0.2] }} 
            transition={{ duration: 10, repeat: Infinity, ease: "easeInOut", delay: 2 }}
            style={{ position: 'absolute', bottom: '10%', right: '20%', width: '300px', height: '300px', background: 'rgba(139, 92, 246, 0.2)', borderRadius: '50%', filter: 'blur(100px)', zIndex: -1 }} 
          />

          <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }} style={{ maxWidth: '840px', margin: '0 auto' }}>
            <motion.div 
              whileHover={{ scale: 1.05 }}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', background: 'rgba(59, 130, 246, 0.1)', color: 'var(--primary)', padding: '0.45rem 0.95rem', borderRadius: '50px', border: '1px solid rgba(59,130,246,0.3)', marginBottom: '1.75rem', fontWeight: 600, fontSize: '0.875rem', cursor: 'default' }}>
              <Zap size={16} /> Introducing the Future of IoT Development
            </motion.div>
            
            <h1 className="landing-hero-title">
              <span className="text-gradient">Turn your ideas</span> into <br />
              <span style={{ color: 'var(--text-main)' }}>deployable hardware.</span>
            </h1>
          
            <p style={{ fontSize: '1.1rem', color: 'var(--text-muted)', marginBottom: '2.5rem', maxWidth: '640px', margin: '0 auto 2.5rem auto', lineHeight: 1.6 }}>
              Describe your project in simple words. Our AI automatically extracts requirements, builds circuit maps, and generates production-ready C++ and Python code with 1-click browser flashing.
            </p>

            <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center', flexWrap: 'wrap' }}>
              <Link to={user ? "/workspace" : "/signup"} className="btn btn-primary" style={{ padding: '0.9rem 1.75rem', fontSize: '1.05rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                {user ? "Launch Studio" : "Build Your First Project"} <ArrowRight size={20} />
              </Link>
              <Link to={user ? "/dashboard" : "/login"} className="btn" style={{ padding: '0.9rem 1.75rem', fontSize: '1.05rem', background: 'var(--glass-bg)', color: 'var(--text-main)', border: '1px solid var(--border-color)' }}>
                {user ? "View Saved Projects" : "Sign In to Vault"}
              </Link>
            </div>
          </motion.div>
        </section>

        {/* Feature Cards */}
        <section style={{ padding: '3rem 1.25rem', maxWidth: '1200px', margin: '0 auto' }}>
          <div style={{ textAlign: 'center', marginBottom: '3rem' }}>
            <h2 style={{ fontSize: '2.1rem', marginBottom: '0.75rem' }}>How it works</h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '1.05rem' }}>From a simple prompt to a fully working IoT system in seconds.</p>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1.75rem' }}>
            <motion.div whileHover={{ y: -8, scale: 1.02 }} className="glass-card" style={{ padding: '2rem', borderTop: '4px solid var(--primary)', transition: 'all 0.3s ease' }}>
              <div style={{ background: 'rgba(59,130,246,0.1)', color: 'var(--primary)', width: '56px', height: '56px', borderRadius: '16px', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '1.25rem', boxShadow: '0 4px 20px rgba(59,130,246,0.2)' }}>
                <BrainCircuit size={28} />
              </div>
              <h3 style={{ fontSize: '1.25rem', marginBottom: '0.75rem', fontWeight: 700 }}>AI Requirement Engine</h3>
              <p style={{ color: 'var(--text-muted)', lineHeight: 1.65 }}>Simply type what you want to build. Our AI reads your prompt and intelligently extracts all hardware, sensor, and logical requirements instantly.</p>
            </motion.div>

            <motion.div whileHover={{ y: -8, scale: 1.02 }} className="glass-card" style={{ padding: '2rem', borderTop: '4px solid var(--accent)', transition: 'all 0.3s ease' }}>
              <div style={{ background: 'rgba(139,92,246,0.1)', color: 'var(--accent)', width: '56px', height: '56px', borderRadius: '16px', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '1.25rem', boxShadow: '0 4px 20px rgba(139,92,246,0.2)' }}>
                <Cpu size={28} />
              </div>
              <h3 style={{ fontSize: '1.25rem', marginBottom: '0.75rem', fontWeight: 700 }}>Smart Circuit Mapping</h3>
              <p style={{ color: 'var(--text-muted)', lineHeight: 1.65 }}>No more guessing which pin goes where. Get an auto-generated, visually clean wiring map and pin-to-pin table matching your microcontroller and sensors.</p>
            </motion.div>

            <motion.div whileHover={{ y: -8, scale: 1.02 }} className="glass-card" style={{ padding: '2rem', borderTop: '4px solid var(--success)', transition: 'all 0.3s ease' }}>
              <div style={{ background: 'rgba(16,185,129,0.1)', color: 'var(--success)', width: '56px', height: '56px', borderRadius: '16px', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '1.25rem', boxShadow: '0 4px 20px rgba(16,185,129,0.2)' }}>
                <Database size={28} />
              </div>
              <h3 style={{ fontSize: '1.25rem', marginBottom: '0.75rem', fontWeight: 700 }}>Deployable Code & Flashing</h3>
              <p style={{ color: 'var(--text-muted)', lineHeight: 1.65 }}>Generate production-ready C++ (for Arduino/ESP32) and Python (for Raspberry Pi Pico) code, with cloud verification and 1-click WebSerial flashing.</p>
            </motion.div>
          </div>
        </section>
      </main>

      <footer style={{ padding: '2rem', textAlign: 'center', borderTop: '1px solid var(--border-color)', color: 'var(--text-muted)' }}>
        © {new Date().getFullYear()} IOGENIUS. All rights reserved.
      </footer>
    </div>
  );
};

export default LandingPage;
