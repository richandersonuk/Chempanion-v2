import React, { useRef, useState } from 'react';
import { GRAPH_DIMS, PLOT_W, PLOT_H } from '../../data/questions/ratesGraphsGenerator';

const { W, H, L, T } = GRAPH_DIMS;

const decimalsFor = (step) => Math.max(0, Math.ceil(-Math.log10(step) - 1e-9));
const ticks = (ax, step) => {
  const out = [];
  const n = Math.round((ax.max - ax.min) / step);
  for (let i = 0; i <= n; i++) out.push(Number((ax.min + i * step).toFixed(6)));
  return out;
};
const fmtTick = (v, step) => {
  const s = v.toFixed(decimalsFor(step));
  return s.replace('-', '−');
};

/**
 * SVG graph for rates questions: graph-paper grid, smooth curve or best-fit line,
 * plotted points, given tangents, a tap-to-read crosshair and (optionally) a
 * student tangent that can be rotated by dragging its handle.
 */
const RateGraph = ({ graph, visibleTangents = [], student = null, onStudentAngle }) => {
  const svgRef = useRef(null);
  const [cursor, setCursor] = useState(null);
  const [dragging, setDragging] = useState(false);
  const { x: ax, y: ay } = graph;

  const sx = (v) => L + ((v - ax.min) / (ax.max - ax.min)) * PLOT_W;
  const sy = (v) => T + (1 - (v - ay.min) / (ay.max - ay.min)) * PLOT_H;
  const dx = (px) => ax.min + ((px - L) / PLOT_W) * (ax.max - ax.min);
  const dy = (py) => ay.min + (1 - (py - T) / PLOT_H) * (ay.max - ay.min);

  const toSvg = (e) => {
    const r = svgRef.current.getBoundingClientRect();
    return [((e.clientX - r.left) * W) / r.width, ((e.clientY - r.top) * H) / r.height];
  };

  const curvePath = graph.curve
    .map(([cx, cy], i) => `${i ? 'L' : 'M'}${sx(cx).toFixed(2)},${sy(cy).toFixed(2)}`)
    .join(' ');

  // A line through (x0, y0) with a data gradient, extended across the whole plot (clipped by clipPath).
  const lineThrough = (x0, y0, slope) => {
    const xa = ax.min - (ax.max - ax.min);
    const xb = ax.max + (ax.max - ax.min);
    return { x1: sx(xa), y1: sy(y0 + slope * (xa - x0)), x2: sx(xb), y2: sy(y0 + slope * (xb - x0)) };
  };

  // Student tangent in screen space
  let studentLine = null;
  let handle = null;
  if (student) {
    const px = sx(student.at[0]);
    const py = sy(student.at[1]);
    const rad = (student.angle * Math.PI) / 180;
    const ux = Math.cos(rad);
    const uy = -Math.sin(rad);
    studentLine = { x1: px - ux * 600, y1: py - uy * 600, x2: px + ux * 600, y2: py + uy * 600 };
    const len = 78;
    let hx = px + ux * len; let hy = py + uy * len;
    if (hx > L + PLOT_W - 4 || hy < T + 4 || hy > T + PLOT_H - 4) { hx = px - ux * len; hy = py - uy * len; }
    hx = Math.min(Math.max(hx, L + 6), L + PLOT_W - 6);
    hy = Math.min(Math.max(hy, T + 6), T + PLOT_H - 6);
    handle = { x: hx, y: hy, px, py };
  }

  const angleFromPointer = (e) => {
    const [mx, my] = toSvg(e);
    let a = (Math.atan2(-(my - handle.py), mx - handle.px) * 180) / Math.PI;
    if (a > 90) a -= 180;
    if (a <= -90) a += 180;
    return Math.max(-89, Math.min(89, Math.round(a * 2) / 2));
  };

  const updateCursor = (e) => {
    const [mx, my] = toSvg(e);
    if (mx < L || mx > L + PLOT_W || my < T || my > T + PLOT_H) { setCursor(null); return; }
    let snap = null;
    for (const [qx, qy] of graph.points || []) {
      const d = Math.hypot(sx(qx) - mx, sy(qy) - my);
      if (d < 9 && (!snap || d < snap.d)) snap = { d, x: qx, y: qy };
    }
    setCursor(snap ? { x: snap.x, y: snap.y, snapped: true } : { x: dx(mx), y: dy(my), snapped: false });
  };

  const onPointerDown = (e) => {
    if (student && handle && onStudentAngle) {
      const [mx, my] = toSvg(e);
      if (Math.hypot(mx - handle.x, my - handle.y) < 22) {
        e.currentTarget.setPointerCapture?.(e.pointerId);
        setDragging(true);
        setCursor(null);
        return;
      }
    }
    updateCursor(e);
  };
  const onPointerMove = (e) => {
    if (dragging) { onStudentAngle(angleFromPointer(e)); return; }
    if (e.pointerType === 'mouse') updateCursor(e);
  };
  const onPointerUp = () => setDragging(false);

  const xTicks = ticks(ax, ax.major);
  const yTicks = ticks(ay, ay.major);
  const xMinor = ticks(ax, ax.minor);
  const yMinor = ticks(ay, ay.minor);
  const readDp = (axs) => decimalsFor(axs.minor) + 1;
  const clipId = `rg-clip-${graph.x.label.length}-${graph.y.label.length}`;

  return (
    <div className="w-full">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        className="w-full h-auto select-none bg-white rounded-xl border border-slate-200"
        style={{ touchAction: dragging || student ? 'none' : 'pan-y' }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onPointerLeave={(e) => { if (e.pointerType === 'mouse' && !dragging) setCursor(null); }}
        role="img"
        aria-label={`Graph of ${ay.label} against ${ax.label}`}
      >
        <defs>
          <clipPath id={clipId}>
            <rect x={L} y={T} width={PLOT_W} height={PLOT_H} />
          </clipPath>
        </defs>

        {/* Graph-paper grid */}
        {xMinor.map((v) => <line key={`xm${v}`} x1={sx(v)} x2={sx(v)} y1={T} y2={T + PLOT_H} stroke="#e8eef5" strokeWidth="0.5" />)}
        {yMinor.map((v) => <line key={`ym${v}`} y1={sy(v)} y2={sy(v)} x1={L} x2={L + PLOT_W} stroke="#e8eef5" strokeWidth="0.5" />)}
        {xTicks.map((v) => <line key={`xM${v}`} x1={sx(v)} x2={sx(v)} y1={T} y2={T + PLOT_H} stroke="#c3d3e4" strokeWidth="0.8" />)}
        {yTicks.map((v) => <line key={`yM${v}`} y1={sy(v)} y2={sy(v)} x1={L} x2={L + PLOT_W} stroke="#c3d3e4" strokeWidth="0.8" />)}
        <rect x={L} y={T} width={PLOT_W} height={PLOT_H} fill="none" stroke="#475569" strokeWidth="1" />

        {/* Tick labels */}
        {xTicks.map((v) => (
          <text key={`xl${v}`} x={sx(v)} y={T + PLOT_H + 13} fontSize="9.5" textAnchor="middle" fill="#334155" fontWeight="600">{fmtTick(v, ax.major)}</text>
        ))}
        {yTicks.map((v) => (
          <text key={`yl${v}`} x={L - 5} y={sy(v) + 3.2} fontSize="9.5" textAnchor="end" fill="#334155" fontWeight="600">{fmtTick(v, ay.major)}</text>
        ))}
        <text x={L + PLOT_W / 2} y={H - 8} fontSize="10.5" textAnchor="middle" fill="#0f172a" fontWeight="700">{ax.label}</text>
        <text x={12} y={T + PLOT_H / 2} fontSize="10.5" textAnchor="middle" fill="#0f172a" fontWeight="700" transform={`rotate(-90 12 ${T + PLOT_H / 2})`}>{ay.label}</text>

        <g clipPath={`url(#${clipId})`}>
          {/* Curve / best-fit line */}
          <path d={curvePath} fill="none" stroke="#326fa0" strokeWidth={graph.straight ? 1.6 : 2} />

          {/* Given / revealed tangents */}
          {visibleTangents.map((tg, i) => {
            const ln = lineThrough(tg.x, tg.y, tg.slope);
            return <line key={`tg${i}`} {...ln} stroke="#c2410c" strokeWidth="1.5" />;
          })}

          {/* Student tangent */}
          {studentLine && <line {...studentLine} stroke="#7c3aed" strokeWidth="1.6" strokeDasharray="5 3" />}

          {/* Crosshair */}
          {cursor && (
            <g pointerEvents="none">
              <line x1={sx(cursor.x)} x2={sx(cursor.x)} y1={T} y2={T + PLOT_H} stroke="#0f172a" strokeWidth="0.6" strokeDasharray="2 2" />
              <line y1={sy(cursor.y)} y2={sy(cursor.y)} x1={L} x2={L + PLOT_W} stroke="#0f172a" strokeWidth="0.6" strokeDasharray="2 2" />
            </g>
          )}
        </g>

        {/* Data points (crosses) */}
        {(graph.points || []).map(([px, py], i) => {
          const cx = sx(px); const cy = sy(py);
          return (
            <g key={`p${i}`} stroke="#0f172a" strokeWidth="1.3" pointerEvents="none">
              <line x1={cx - 3.5} y1={cy - 3.5} x2={cx + 3.5} y2={cy + 3.5} />
              <line x1={cx - 3.5} y1={cy + 3.5} x2={cx + 3.5} y2={cy - 3.5} />
            </g>
          );
        })}

        {/* Labelled points */}
        {(graph.marks || []).map((m, i) => (
          <g key={`m${i}`} pointerEvents="none">
            <circle cx={sx(m.x)} cy={sy(m.y)} r="3.2" fill="#c2410c" />
            {m.label && <text x={sx(m.x) + 6} y={sy(m.y) - 6} fontSize="11" fontWeight="800" fill="#c2410c">{m.label}</text>}
          </g>
        ))}
        {student && <circle cx={sx(student.at[0])} cy={sy(student.at[1])} r="3.4" fill="#7c3aed" pointerEvents="none" />}

        {/* Rotation handle */}
        {handle && (
          <g>
            <circle cx={handle.x} cy={handle.y} r="16" fill="#7c3aed" fillOpacity="0.12" />
            <circle cx={handle.x} cy={handle.y} r="7" fill="#7c3aed" stroke="#fff" strokeWidth="2" style={{ cursor: 'grab' }} />
          </g>
        )}
      </svg>
      <div className="mt-1.5 min-h-[20px] text-[11px] font-semibold text-slate-500 text-center" aria-live="polite">
        {cursor
          ? <>{cursor.snapped ? 'Plotted point: ' : 'Reading: '}<span className="font-mono text-slate-800">{ax.label.split(' / ')[0]} = {cursor.x.toFixed(readDp(ax))}, {ay.label.split(' / ')[0]} = {cursor.y.toFixed(readDp(ay)).replace('-', '−')}</span></>
          : student ? 'Drag the purple handle to rotate your line. Tap the graph to read values.' : 'Tap or hover over the graph to read values.'}
      </div>
    </div>
  );
};

export default RateGraph;
