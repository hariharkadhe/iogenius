import React, { useState } from 'react';
import { ShoppingCart as CartIcon, ExternalLink, Copy, Check } from 'lucide-react';

const ShoppingCart = ({ hardware }) => {
  const [copied, setCopied] = useState(false);

  if (!hardware) return null;

  const components = [
    hardware.microcontroller,
    ...(hardware.sensors || []),
    ...(hardware.outputs || [])
  ].filter(Boolean);

  const totalCost = components.reduce((acc, curr) => {
    return acc + (parseFloat(curr.estimated_price) || 0);
  }, 0);

  const handleCopyBOM = async () => {
    const lines = [
      '# IOGENIUS Bill of Materials (BOM)',
      `Total Estimated Cost: $${totalCost.toFixed(2)}`,
      '',
      ...components.map((item, i) => {
        const price = (parseFloat(item.estimated_price) || 0).toFixed(2);
        const link = item.purchase_link || `https://www.amazon.com/s?k=${encodeURIComponent(item.name)}`;
        return `${i + 1}. ${item.name} (~$${price}) - ${link}`;
      })
    ];

    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="glass-card" style={{ padding: '1.5rem', marginTop: '1.5rem', borderLeft: '4px solid var(--success)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
        <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-main)', fontSize: '1.15rem' }}>
          <CartIcon size={20} color="var(--success)" /> Hardware Bill of Materials & Pricing
        </h3>
        <button 
          onClick={handleCopyBOM} 
          className="btn" 
          style={{ padding: '0.35rem 0.75rem', background: 'rgba(255,255,255,0.08)', color: 'var(--text-main)', border: '1px solid rgba(255,255,255,0.1)', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '0.4rem', borderRadius: '6px' }}
        >
          {copied ? <><Check size={14} color="#34d399" /> Copied BOM</> : <><Copy size={14} /> Copy BOM</>}
        </button>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
        {components.map((item, idx) => (
          <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.75rem 1rem', background: 'var(--glass-bg)', borderRadius: '8px', border: '1px solid var(--glass-border)', transition: 'transform 0.2s', cursor: 'pointer' }} onMouseEnter={(e) => e.currentTarget.style.transform = 'translateY(-2px)'} onMouseLeave={(e) => e.currentTarget.style.transform = 'translateY(0)'}>
            <div>
              <div style={{ fontWeight: 600, color: 'var(--text-main)', fontSize: '0.95rem' }}>{item.name}</div>
              <div style={{ fontSize: '0.825rem', color: 'var(--text-muted)' }}>{item.desc || item.connection_type}</div>
            </div>
            
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
              <div style={{ fontWeight: 700, color: 'var(--success)', fontSize: '0.95rem' }}>
                ${(parseFloat(item.estimated_price) || 0).toFixed(2)}
              </div>
              <a 
                href={item.purchase_link || `https://www.amazon.com/s?k=${encodeURIComponent(item.name)}`}
                target="_blank" 
                rel="noreferrer"
                className="btn"
                style={{ padding: '0.35rem 0.75rem', background: 'rgba(16, 185, 129, 0.1)', color: 'var(--success)', border: '1px solid rgba(16, 185, 129, 0.3)', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}
              >
                Buy Now <ExternalLink size={13} />
              </a>
            </div>
          </div>
        ))}
      </div>

      <div style={{ marginTop: '1.25rem', paddingTop: '1rem', borderTop: '1px dashed var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ fontWeight: 600, color: 'var(--text-muted)', fontSize: '0.95rem' }}>Total Estimated Hardware Cost:</div>
        <div style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--success)' }}>${totalCost.toFixed(2)}</div>
      </div>
    </div>
  );
};

export default ShoppingCart;
