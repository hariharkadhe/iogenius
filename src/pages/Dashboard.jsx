import React, { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../AuthContext';
import { BrainCircuit, Clock, ArrowRight, ArrowLeft, Trash2, Plus, Cpu, Activity, Monitor, Code } from 'lucide-react';
import ThemeToggle from '../components/ThemeToggle';
import ServerStatus from '../components/ServerStatus';
import { apiUrl } from '../config';

const Dashboard = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState(null);

  useEffect(() => {
    if (!user) {
      navigate('/login');
      return;
    }

    const fetchProjects = async () => {
      try {
        const response = await fetch(apiUrl(`/api/projects/${user.id}`));
        const data = await response.json();
        if (data.status === 'success') {
          setProjects(data.projects);
        }
      } catch (e) {
        console.error("Failed to load projects", e);
      } finally {
        setLoading(false);
      }
    };
    fetchProjects();
  }, [user, navigate]);

  const loadProject = (project) => {
    sessionStorage.setItem('iogenius_hardware', JSON.stringify(project.hardware));
    sessionStorage.setItem('iogenius_software', JSON.stringify(project.software));
    sessionStorage.setItem('iogenius_showCode', 'true');
    sessionStorage.setItem('iogenius_chat', JSON.stringify([
      { role: 'user', content: project.prompt },
      { role: 'ai', content: `Loaded project architecture for "${project.prompt}". You can modify requirements, inspect wiring, or flash firmware.` }
    ]));
    navigate('/workspace');
  };

  const startNewProject = () => {
    sessionStorage.removeItem('iogenius_hardware');
    sessionStorage.removeItem('iogenius_software');
    sessionStorage.removeItem('iogenius_showCode');
    sessionStorage.setItem('iogenius_chat', JSON.stringify([
      { role: 'ai', content: 'Welcome to the Architect Workspace. Describe the IoT hardware system you want to build, and I will generate a complete implementation plan.' }
    ]));
    navigate('/workspace');
  };

  const handleDelete = async (e, projectId) => {
    e.stopPropagation();
    if (!window.confirm("Are you sure you want to delete this saved project?")) return;
    
    setDeletingId(projectId);
    try {
      const res = await fetch(apiUrl(`/api/projects/${projectId}`), {
        method: 'DELETE'
      });
      const data = await res.json();
      if (data.status === 'success') {
        setProjects(prev => prev.filter(p => p._id !== projectId));
      } else {
        alert(data.message || "Failed to delete project");
      }
    } catch (err) {
      console.error(err);
      alert("Error deleting project");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', background: 'var(--bg-main)' }}>
      {/* Header */}
      <header style={{ padding: '1rem 1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-color)', background: 'var(--bg-secondary)', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <Link to="/workspace" className="btn" style={{ background: 'transparent', color: 'var(--text-muted)', padding: '0.4rem', border: 'none' }} title="Back to Workspace">
            <ArrowLeft size={22} />
          </Link>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', fontWeight: 800, fontSize: '1.15rem' }}>
            <BrainCircuit color="var(--primary)" size={22} /> <span className="text-gradient">Project Vault</span>
          </div>
        </div>
        <div style={{ display: 'flex', gap: '0.65rem', alignItems: 'center' }}>
          <ServerStatus compact />
          <button onClick={startNewProject} className="btn btn-primary" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.45rem 0.9rem', fontSize: '0.85rem' }}>
            <Plus size={15} /> New Design
          </button>
          <ThemeToggle />
        </div>
      </header>

      <main style={{ flex: 1, padding: '2rem 1.25rem', maxWidth: '1080px', margin: '0 auto', width: '100%' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: '2rem', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <h1 style={{ fontSize: 'clamp(1.5rem, 4vw, 2rem)', margin: '0 0 0.35rem 0' }}>Welcome, {user?.name}</h1>
            <p style={{ color: 'var(--text-muted)', margin: 0, fontSize: '0.92rem' }}>Review, load, or deploy your saved IoT architectures.</p>
          </div>
          <div style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>
            Total Projects: <strong style={{ color: 'var(--primary)' }}>{projects.length}</strong>
          </div>
        </div>
        
        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '4rem' }}>
             <p style={{ color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
               <BrainCircuit className="spin-animation" size={24} color="var(--primary)" /> Loading saved designs...
             </p>
          </div>
        ) : projects.length === 0 ? (
          <div className="glass-card" style={{ padding: '3rem 1.5rem', textAlign: 'center', borderStyle: 'dashed', borderWidth: '2px', borderColor: 'var(--border-color)' }}>
            <BrainCircuit size={52} color="var(--primary)" style={{ margin: '0 auto 1.25rem auto', opacity: 0.6 }} />
            <h2 style={{ marginBottom: '0.75rem' }}>No Saved Architectures Yet</h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '1rem', maxWidth: '440px', margin: '0 auto 1.75rem auto', lineHeight: 1.6 }}>
              Prompt the IoT architect with your device idea to generate schematics, code, and shopping lists.
            </p>
            <button onClick={startNewProject} className="btn btn-primary" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', padding: '0.75rem 1.5rem', fontWeight: 600 }}>
              <Plus size={18} /> Create Your First Project
            </button>
          </div>
        ) : (
          <div style={{ display: 'grid', gap: '1.15rem' }}>
            {projects.map((project, idx) => {
              const sensorCount = project.hardware?.sensors?.length || 0;
              const outputCount = project.hardware?.outputs?.length || 0;
              const lang = project.software?.language || 'cpp';

              return (
                <div 
                  key={project._id || idx} 
                  onClick={() => loadProject(project)}
                  className="glass-card project-card-hover dashboard-card" 
                  style={{ 
                    padding: '1.25rem', 
                    display: 'flex', 
                    justifyContent: 'space-between', 
                    alignItems: 'center', 
                    transition: 'all 0.2s ease', 
                    cursor: 'pointer', 
                    borderLeft: '4px solid var(--primary)',
                    gap: '1.25rem'
                  }}
                >
                  <div style={{ flex: 1 }}>
                    <h3 style={{ margin: '0 0 0.65rem 0', fontSize: '1.1rem', fontWeight: 600, color: 'var(--text-main)' }}>
                      "{project.prompt}"
                    </h3>
                    
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem', color: 'var(--text-muted)', fontSize: '0.82rem', alignItems: 'center' }}>
                      <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                        <Clock size={14} /> {new Date(project.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                      </span>
                      <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', color: '#60a5fa' }}>
                        <Cpu size={14} /> {project.hardware?.microcontroller?.name || 'Microcontroller'}
                      </span>
                      <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                        <Activity size={14} color="#34d399" /> {sensorCount} {sensorCount === 1 ? 'Sensor' : 'Sensors'}
                      </span>
                      <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                        <Monitor size={14} color="#fbbf24" /> {outputCount} {outputCount === 1 ? 'Output' : 'Outputs'}
                      </span>
                      <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', background: 'var(--glass-bg)', padding: '0.15rem 0.5rem', borderRadius: '4px', textTransform: 'uppercase', fontSize: '0.72rem' }}>
                        <Code size={12} /> {lang}
                      </span>
                    </div>
                  </div>

                  <div className="dashboard-card-actions" style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                    <button 
                      onClick={(e) => handleDelete(e, project._id)} 
                      disabled={deletingId === project._id}
                      className="btn" 
                      style={{ 
                        padding: '0.55rem', 
                        background: 'rgba(239, 68, 68, 0.1)', 
                        color: '#ef4444', 
                        border: '1px solid rgba(239, 68, 68, 0.3)',
                        borderRadius: '8px'
                      }}
                      title="Delete design"
                    >
                      <Trash2 size={16} />
                    </button>
                    <button 
                      onClick={() => loadProject(project)} 
                      className="btn btn-primary" 
                      style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', padding: '0.55rem 1rem', fontSize: '0.88rem' }}
                    >
                      Open in Studio <ArrowRight size={15} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
};

export default Dashboard;
