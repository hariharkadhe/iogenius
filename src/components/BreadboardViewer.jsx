import React, { useState } from 'react';
import { Cpu, Activity, Zap, Monitor, Info, Table, Copy, Check, ArrowRight } from 'lucide-react';

const BreadboardViewer = ({ hardware, connections }) => {
  const [hoveredWireIndex, setHoveredWireIndex] = useState(null);
  const [copiedTable, setCopiedTable] = useState(false);

  if (!hardware || !connections || connections.length === 0) return null;

  // Microcontroller reference
  const mcu = hardware.microcontroller || { name: 'Microcontroller' };
  const mcuNameLower = (mcu.name || '').toLowerCase();

  // Helper to test if a component name matches the microcontroller
  const isMicrocontroller = (name) => {
    if (!name) return false;
    const n = name.toLowerCase();
    return (
      n.includes('mcu') ||
      n.includes('esp32') ||
      n.includes('esp8266') ||
      n.includes('arduino') ||
      n.includes('pico') ||
      n.includes('raspberry pi') ||
      mcuNameLower.includes(n) ||
      n.includes(mcuNameLower)
    );
  };

  // Peripheral list (sensors + outputs)
  const peripherals = [...(hardware.sensors || []), ...(hardware.outputs || [])];

  // Robust fuzzy peripheral matcher
  const matchPeripheralIndex = (compName) => {
    if (!compName || isMicrocontroller(compName)) return -1;
    const clean = (s) => (s || '').toLowerCase().replace(/[^a-z0-9]/g, ' ').trim();
    const target = clean(compName);

    // 1. Exact or substring match
    let matchIdx = peripherals.findIndex((p) => {
      const pClean = clean(p.name);
      return pClean.includes(target) || target.includes(pClean);
    });
    if (matchIdx !== -1) return matchIdx;

    // 2. Token overlap match
    const targetTokens = target.split(/\s+/).filter((t) => t.length >= 3);
    let bestIdx = -1;
    let maxOverlap = 0;

    peripherals.forEach((p, idx) => {
      const pTokens = clean(p.name).split(/\s+/).filter((t) => t.length >= 3);
      const overlap = targetTokens.filter((t) => pTokens.includes(t)).length;
      if (overlap > maxOverlap) {
        maxOverlap = overlap;
        bestIdx = idx;
      }
    });

    return maxOverlap > 0 ? bestIdx : -1;
  };

  // Find all MCU pins used across all connections
  const mcuPinsSet = new Set();
  connections.forEach((c) => {
    if (isMicrocontroller(c.to_component)) {
      mcuPinsSet.add(c.to_pin);
    }
    if (isMicrocontroller(c.from_component)) {
      mcuPinsSet.add(c.from_pin);
    }
  });
  if (mcuPinsSet.size === 0) {
    connections.forEach((c) => mcuPinsSet.add(c.to_pin));
  }
  const mcuPins = Array.from(mcuPinsSet);

  // Layout measurements
  const MCU_X = 40;
  const MCU_Y = 60;
  const MCU_WIDTH = 160;
  const MCU_HEIGHT = Math.max(220, mcuPins.length * 34 + 90);

  const DEVICE_X = 520;
  const DEVICE_WIDTH = 250;
  const DEVICE_SPACING = 150;
  const CANVAS_HEIGHT = Math.max(MCU_HEIGHT + 120, peripherals.length * DEVICE_SPACING + 120);

  // Pre-calculate coordinates for all pins
  const pinCoords = {};

  // MCU pins
  mcuPins.forEach((pin, i) => {
    const pinY = MCU_Y + 75 + i * 32;
    const pinX = MCU_X + MCU_WIDTH;
    pinCoords[`mcu_${pin}`] = { x: pinX, y: pinY };
  });

  // Peripheral pins
  peripherals.forEach((p, pIdx) => {
    const deviceY = MCU_Y + pIdx * DEVICE_SPACING;

    const deviceConns = connections.filter((c) => {
      return matchPeripheralIndex(c.from_component) === pIdx || matchPeripheralIndex(c.to_component) === pIdx;
    });

    const devicePins = Array.from(
      new Set(
        deviceConns.map((c) => {
          return matchPeripheralIndex(c.from_component) === pIdx ? c.from_pin : c.to_pin;
        })
      )
    );

    devicePins.forEach((pin, pinIdx) => {
      const pinY = deviceY + 50 + pinIdx * 28;
      const pinX = DEVICE_X;
      pinCoords[`dev_${pIdx}_${pin}`] = { x: pinX, y: pinY };
    });
  });

  // Helper to determine wire function/signal type
  const getSignalType = (fromPin, toPin, color) => {
    const p1 = (fromPin || '').toUpperCase();
    const p2 = (toPin || '').toUpperCase();
    const c = (color || '').toLowerCase();

    if (p1.includes('VCC') || p1.includes('3V3') || p1.includes('5V') || p2.includes('3V3') || p2.includes('5V') || c === '#ef4444') {
      return { label: 'Power (VCC)', bg: 'rgba(239, 68, 68, 0.15)', text: '#f87171' };
    }
    if (p1.includes('GND') || p2.includes('GND') || c === '#22c55e') {
      return { label: 'Ground (GND)', bg: 'rgba(34, 197, 94, 0.15)', text: '#4ade80' };
    }
    if (p1.includes('SDA') || p2.includes('SDA') || p1.includes('SCL') || p2.includes('SCL') || c === '#eab308' || c === '#a855f7') {
      return { label: 'I2C Bus', bg: 'rgba(234, 179, 8, 0.15)', text: '#facc15' };
    }
    if (p1.includes('AOUT') || p1.includes('ADC') || p2.includes('ADC') || (p1.startsWith('A') && !isNaN(p1.slice(1)))) {
      return { label: 'Analog Signal', bg: 'rgba(168, 85, 247, 0.15)', text: '#c084fc' };
    }
    if (p1.includes('COM') || p2.includes('COM') || p1.includes('NO') || p2.includes('NO') || p1.includes('NC') || p2.includes('NC')) {
      return { label: 'Relay Switch', bg: 'rgba(249, 115, 22, 0.15)', text: '#fb923c' };
    }
    return { label: 'Digital GPIO', bg: 'rgba(59, 130, 246, 0.15)', text: '#60a5fa' };
  };

  const handleCopyTable = async () => {
    const lines = [
      '# IOGENIUS Circuit Wiring Pin-to-Pin Connection Table',
      `Target Board: ${mcu.name}`,
      `Total Connections: ${connections.length}`,
      '',
      '| # | Wire Color | From Component | Pin | To Component | Pin | Signal Type |',
      '|---|---|---|---|---|---|---|',
      ...connections.map((c, i) => {
        const type = getSignalType(c.from_pin, c.to_pin, c.color).label;
        return `| ${i + 1} | ${c.color || '#3b82f6'} | ${c.from_component} | ${c.from_pin} | ${c.to_component} | ${c.to_pin} | ${type} |`;
      })
    ];

    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopiedTable(true);
      setTimeout(() => setCopiedTable(false), 2000);
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="glass-card" style={{ padding: '0', overflow: 'hidden', marginTop: '1.5rem', borderLeft: '4px solid #f43f5e' }}>
      {/* Header */}
      <div style={{ padding: '1.25rem 1.5rem', background: 'rgba(244,63,94,0.06)', borderBottom: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <Zap size={20} color="#fb7185" />
          <h3 style={{ margin: 0, color: 'var(--text-main)', fontSize: '1.1rem' }}>Interactive Circuit Breadboard</h3>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
          <Info size={14} /> Hover wires to inspect connection pins
        </div>
      </div>

      {/* Breadboard Visualizer Surface (scrollable on mobile) */}
      <div style={{ width: '100%', overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
        <div
          style={{
            position: 'relative',
            width: '100%',
            minWidth: '820px',
            height: `${CANVAS_HEIGHT}px`,
            background: 'var(--bg-main)',
            backgroundImage: 'radial-gradient(circle at 2px 2px, rgba(255,255,255,0.06) 1.5px, transparent 0)',
            backgroundSize: '24px 24px',
            overflowY: 'hidden'
          }}
        >
        {/* Microcontroller Node */}
        <div
          style={{
            position: 'absolute',
            top: `${MCU_Y}px`,
            left: `${MCU_X}px`,
            width: `${MCU_WIDTH}px`,
            height: `${MCU_HEIGHT}px`,
            background: 'var(--bg-secondary)',
            border: '2px solid rgba(59, 130, 246, 0.4)',
            borderRadius: '12px',
            boxShadow: '0 12px 28px -4px rgba(0, 0, 0, 0.5), inset 0 1px 0 rgba(255,255,255,0.1)',
            zIndex: 3,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            padding: '1rem 0'
          }}
        >
          <div style={{ padding: '0.5rem', background: 'rgba(59, 130, 246, 0.15)', borderRadius: '10px', color: '#60a5fa' }}>
            <Cpu size={28} />
          </div>
          <div style={{ marginTop: '0.5rem', fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-main)', textAlign: 'center', padding: '0 0.5rem', lineHeight: 1.3 }}>
            {mcu.name}
          </div>
          <div style={{ fontSize: '0.7rem', color: '#60a5fa', textTransform: 'uppercase', letterSpacing: '0.5px', marginTop: '0.2rem' }}>
            Main Board
          </div>

          {/* MCU Pins */}
          <div style={{ marginTop: '1.25rem', width: '100%', display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {mcuPins.map((pin) => (
              <div key={pin} style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: '6px', paddingRight: '2px' }}>
                <span style={{ fontSize: '0.75rem', color: '#cbd5e1', fontFamily: 'monospace', fontWeight: 600 }}>{pin}</span>
                <div style={{ width: '10px', height: '14px', background: '#eab308', borderRadius: '3px 0 0 3px', border: '1px solid rgba(0,0,0,0.4)', borderRight: 'none' }} />
              </div>
            ))}
          </div>
        </div>

        {/* Peripheral Nodes (Sensors & Actuators) */}
        {peripherals.map((device, pIdx) => {
          const deviceY = MCU_Y + pIdx * DEVICE_SPACING;

          const deviceConns = connections.filter((c) => {
            return matchPeripheralIndex(c.from_component) === pIdx || matchPeripheralIndex(c.to_component) === pIdx;
          });

          const devicePins = Array.from(
            new Set(
              deviceConns.map((c) => {
                return matchPeripheralIndex(c.from_component) === pIdx ? c.from_pin : c.to_pin;
              })
            )
          );

          const isActuator = (device.connection_type && device.connection_type.toLowerCase().includes('pwm')) ||
                            (device.connection_type && device.connection_type.toLowerCase().includes('relay')) ||
                            (hardware.outputs || []).some((o) => o.name === device.name);

          return (
            <div
              key={pIdx}
              style={{
                position: 'absolute',
                top: `${deviceY}px`,
                left: `${DEVICE_X}px`,
                width: `${DEVICE_WIDTH}px`,
                background: 'var(--bg-secondary)',
                border: `1px solid ${isActuator ? 'rgba(245, 158, 11, 0.4)' : 'rgba(16, 185, 129, 0.4)'}`,
                borderRadius: '10px',
                padding: '0.9rem 1rem',
                zIndex: 3,
                boxShadow: '0 8px 24px -4px rgba(0, 0, 0, 0.4)'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
                {isActuator ? <Monitor size={16} color="#fbbf24" /> : <Activity size={16} color="#34d399" />}
                <div style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-main)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={device.name}>
                  {device.name}
                </div>
              </div>

              {/* Device Pins */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', position: 'relative', left: '-1rem' }}>
                {devicePins.map((pin) => (
                  <div key={pin} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <div style={{ width: '10px', height: '14px', background: '#eab308', borderRadius: '0 3px 3px 0', border: '1px solid rgba(0,0,0,0.4)', borderLeft: 'none' }} />
                    <span style={{ fontSize: '0.75rem', color: '#cbd5e1', fontFamily: 'monospace', fontWeight: 600 }}>{pin}</span>
                  </div>
                ))}
              </div>
            </div>
          );
        })}

        {/* SVG Wiring Engine Overlay */}
        <svg style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', zIndex: 2, pointerEvents: 'auto' }}>
          {connections.map((conn, idx) => {
            const isFromMcu = isMicrocontroller(conn.from_component);
            const isToMcu = isMicrocontroller(conn.to_component);

            let startCoord = null;
            let endCoord = null;

            if (isToMcu && !isFromMcu) {
              const pIdx = matchPeripheralIndex(conn.from_component);
              startCoord = pinCoords[`mcu_${conn.to_pin}`];
              endCoord = pinCoords[`dev_${pIdx}_${conn.from_pin}`];
            } else if (isFromMcu && !isToMcu) {
              const pIdx = matchPeripheralIndex(conn.to_component);
              startCoord = pinCoords[`mcu_${conn.from_pin}`];
              endCoord = pinCoords[`dev_${pIdx}_${conn.to_pin}`];
            } else {
              // Peripheral-to-Peripheral connection (e.g. Pump to Relay)
              const fromPIdx = matchPeripheralIndex(conn.from_component);
              const toPIdx = matchPeripheralIndex(conn.to_component);
              startCoord = pinCoords[`dev_${fromPIdx}_${conn.from_pin}`];
              endCoord = pinCoords[`dev_${toPIdx}_${conn.to_pin}`];
            }

            if (!startCoord || !endCoord) return null;

            const isHovered = hoveredWireIndex === idx;
            const startX = startCoord.x;
            const startY = startCoord.y;
            const endX = endCoord.x;
            const endY = endCoord.y;

            // Generate clean curved bezier paths
            let path = '';
            if (Math.abs(startX - endX) < 50) {
              const loopX = Math.min(startX, endX) - 60 - (idx % 3) * 20;
              path = `M ${startX} ${startY} C ${loopX} ${startY}, ${loopX} ${endY}, ${endX} ${endY}`;
            } else {
              const cp1X = startX + (endX - startX) * 0.45;
              const cp1Y = startY;
              const cp2X = startX + (endX - startX) * 0.55;
              const cp2Y = endY;
              path = `M ${startX} ${startY} C ${cp1X} ${cp1Y}, ${cp2X} ${cp2Y}, ${endX} ${endY}`;
            }

            const wireColor = conn.color || '#3b82f6';

            return (
              <g
                key={idx}
                onMouseEnter={() => setHoveredWireIndex(idx)}
                onMouseLeave={() => setHoveredWireIndex(null)}
                style={{ cursor: 'pointer' }}
              >
                {/* Invisible wide stroke for easier hovering */}
                <path d={path} stroke="transparent" strokeWidth="22" fill="none" />

                {/* Ambient glow */}
                <path
                  d={path}
                  stroke={wireColor}
                  strokeWidth={isHovered ? '12' : '6'}
                  fill="none"
                  opacity={isHovered ? 0.7 : 0.25}
                  strokeLinecap="round"
                  style={{ transition: 'all 0.2s ease' }}
                />

                {/* Solid wire core */}
                <path
                  d={path}
                  stroke={wireColor}
                  strokeWidth={isHovered ? '4' : '2.5'}
                  fill="none"
                  strokeLinecap="round"
                  style={{ transition: 'all 0.2s ease' }}
                />
              </g>
            );
          })}
        </svg>

        {/* Floating Tooltip for Active Wire */}
        {hoveredWireIndex !== null && connections[hoveredWireIndex] && (
          <div
            style={{
              position: 'absolute',
              bottom: '1rem',
              right: '1.5rem',
              background: 'rgba(15, 23, 42, 0.95)',
              border: `1px solid ${connections[hoveredWireIndex].color || 'var(--primary)'}`,
              padding: '0.6rem 1rem',
              borderRadius: '8px',
              color: '#fff',
              fontSize: '0.85rem',
              zIndex: 10,
              boxShadow: '0 8px 20px rgba(0,0,0,0.6)',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem'
            }}
          >
            <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: connections[hoveredWireIndex].color || 'var(--primary)' }} />
            <strong>{connections[hoveredWireIndex].from_component}</strong> [{connections[hoveredWireIndex].from_pin}]
            <span style={{ color: 'var(--text-muted)' }}>──►</span>
            <strong>{connections[hoveredWireIndex].to_component}</strong> [{connections[hoveredWireIndex].to_pin}]
          </div>
        )}
        </div>
      </div>

      {/* Wire Color Legend Footer */}
      <div style={{ padding: '0.75rem 1.5rem', background: 'var(--bg-secondary)', borderTop: '1px solid var(--border-color)', display: 'flex', flexWrap: 'wrap', gap: '1.5rem', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
          <span style={{ width: '12px', height: '4px', background: '#ef4444', borderRadius: '2px' }} /> Power (VCC / 3V3 / 5V)
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
          <span style={{ width: '12px', height: '4px', background: '#22c55e', borderRadius: '2px' }} /> Ground (GND)
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
          <span style={{ width: '12px', height: '4px', background: '#3b82f6', borderRadius: '2px' }} /> Digital / Analog Signal
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
          <span style={{ width: '12px', height: '4px', background: '#eab308', borderRadius: '2px' }} /> I2C Bus (SDA / SCL)
        </div>
      </div>

      {/* PIN-TO-PIN CONNECTION TABLE SECTION */}
      <div style={{ borderTop: '1px solid var(--border-color)', background: 'var(--bg-secondary)', padding: '1.5rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <Table size={18} color="var(--primary)" />
            <h4 style={{ margin: 0, fontSize: '1rem', color: 'var(--text-main)', fontWeight: 600 }}>Pin-to-Pin Circuit Connection Table</h4>
            <span style={{ background: 'var(--glass-bg)', color: 'var(--text-muted)', fontSize: '0.75rem', padding: '0.15rem 0.5rem', borderRadius: '50px', border: '1px solid var(--border-color)' }}>
              {connections.length} Wires
            </span>
          </div>

          <button
            onClick={handleCopyTable}
            className="btn"
            style={{
              padding: '0.35rem 0.75rem',
              background: 'rgba(255,255,255,0.06)',
              color: 'var(--text-main)',
              border: '1px solid var(--border-color)',
              fontSize: '0.8rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.4rem',
              borderRadius: '6px'
            }}
            title="Copy connection list as Markdown"
          >
            {copiedTable ? <><Check size={14} color="#34d399" /> Copied Table</> : <><Copy size={14} /> Copy Table</>}
          </button>
        </div>

        {/* Scrollable Table Container */}
        <div style={{ overflowX: 'auto', borderRadius: '8px', border: '1px solid var(--border-color)', background: 'var(--bg-main)' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem', textAlign: 'left' }}>
            <thead>
              <tr style={{ background: 'rgba(255,255,255,0.03)', borderBottom: '1px solid var(--border-color)', color: 'var(--text-muted)', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                <th style={{ padding: '0.75rem 1rem', width: '40px' }}>#</th>
                <th style={{ padding: '0.75rem 1rem', width: '90px' }}>Wire</th>
                <th style={{ padding: '0.75rem 1rem' }}>From Component</th>
                <th style={{ padding: '0.75rem 1rem' }}>Pin</th>
                <th style={{ padding: '0.75rem 0.5rem', textAlign: 'center', width: '40px' }}></th>
                <th style={{ padding: '0.75rem 1rem' }}>To Component</th>
                <th style={{ padding: '0.75rem 1rem' }}>Pin</th>
                <th style={{ padding: '0.75rem 1rem' }}>Signal Type</th>
              </tr>
            </thead>
            <tbody>
              {connections.map((conn, idx) => {
                const signal = getSignalType(conn.from_pin, conn.to_pin, conn.color);
                const isHovered = hoveredWireIndex === idx;

                return (
                  <tr
                    key={idx}
                    onMouseEnter={() => setHoveredWireIndex(idx)}
                    onMouseLeave={() => setHoveredWireIndex(null)}
                    style={{
                      borderBottom: idx === connections.length - 1 ? 'none' : '1px solid rgba(255,255,255,0.04)',
                      background: isHovered ? 'rgba(59, 130, 246, 0.08)' : 'transparent',
                      transition: 'background 0.15s ease',
                      cursor: 'pointer'
                    }}
                  >
                    {/* Index */}
                    <td style={{ padding: '0.75rem 1rem', color: 'var(--text-muted)', fontFamily: 'monospace' }}>
                      {idx + 1}
                    </td>

                    {/* Wire Color Swatch */}
                    <td style={{ padding: '0.75rem 1rem' }}>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                        <span
                          style={{
                            width: '12px',
                            height: '12px',
                            borderRadius: '50%',
                            background: conn.color || '#3b82f6',
                            boxShadow: `0 0 6px ${conn.color || '#3b82f6'}88`,
                            flexShrink: 0
                          }}
                        />
                        <span style={{ fontFamily: 'monospace', fontSize: '0.75rem', color: '#cbd5e1' }}>
                          {conn.color || '#3b82f6'}
                        </span>
                      </div>
                    </td>

                    {/* From Component */}
                    <td style={{ padding: '0.75rem 1rem', color: 'var(--text-main)', fontWeight: 500 }}>
                      {conn.from_component}
                    </td>

                    {/* From Pin */}
                    <td style={{ padding: '0.75rem 1rem' }}>
                      <span style={{ fontFamily: 'monospace', background: 'rgba(255,255,255,0.06)', padding: '0.2rem 0.5rem', borderRadius: '4px', color: '#93c5fd', fontWeight: 600 }}>
                        {conn.from_pin}
                      </span>
                    </td>

                    {/* Arrow */}
                    <td style={{ padding: '0.75rem 0.5rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                      <ArrowRight size={14} />
                    </td>

                    {/* To Component */}
                    <td style={{ padding: '0.75rem 1rem', color: 'var(--text-main)', fontWeight: 500 }}>
                      {conn.to_component}
                    </td>

                    {/* To Pin */}
                    <td style={{ padding: '0.75rem 1rem' }}>
                      <span style={{ fontFamily: 'monospace', background: 'rgba(255,255,255,0.06)', padding: '0.2rem 0.5rem', borderRadius: '4px', color: '#6ee7b7', fontWeight: 600 }}>
                        {conn.to_pin}
                      </span>
                    </td>

                    {/* Signal Type */}
                    <td style={{ padding: '0.75rem 1rem' }}>
                      <span
                        style={{
                          background: signal.bg,
                          color: signal.text,
                          padding: '0.2rem 0.6rem',
                          borderRadius: '50px',
                          fontSize: '0.75rem',
                          fontWeight: 600,
                          whiteSpace: 'nowrap'
                        }}
                      >
                        {signal.label}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default BreadboardViewer;
