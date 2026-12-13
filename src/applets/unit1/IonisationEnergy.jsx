import React, { useState, useEffect } from 'react';
import { AdaptivePicker } from '../../components/shared/AdaptivePicker';
import {
  nextProblem,
  buildProblem,
  parseCode,
  markExplanation,
  loadHistory,
  saveHistory,
  ELEMENT_COUNT,
} from '../../data/questions/ionisationEnergyGenerator';

const MODE_OPTIONS = [
  { value: 'trend', label: 'Compare First IEs', shortLabel: 'Compare' },
  { value: 'successive', label: 'Successive IEs (Deduce the Group)', shortLabel: 'Successive' },
  { value: 'pattern', label: 'First IE Pattern Graphs', shortLabel: 'Pattern graphs' },
  { value: 'definition', label: 'Definitions & Equations', shortLabel: 'Definitions' },
];

const HINTS = {
  trend: 'Three factors decide how strongly the OUTER electron is held: nuclear charge (number of protons), distance from the nucleus (which shell) and shielding by inner electrons. Across a period: more protons, same shell, little extra shielding. Down a group: a new shell further away with more shielding, which outweighs the extra protons. Two dips break the trend: Group 3 (outer electron in a higher-energy p sub-shell) and Group 6 (repulsion between paired p electrons).',
  successive: 'Successive ionisation energies always increase: the same number of protons holds fewer electrons. Look for the FIRST large increase. The electrons removed before it are the outer electrons, which gives the group. The large increase happens because the next electron comes from a new shell nearer the nucleus, with less shielding. Each large increase marks the start of another shell.',
  pattern: 'The highest peak is a noble gas. The element straight after it is in Group 1 and has the lowest value. The values then rise across the period, with a small dip at Group 3 (start of the p sub-shell) and another at Group 6 (first paired p electrons). Metals have low first ionisation energies.',
  definition: 'Molar first ionisation energy: the energy required to remove one mole of electrons from one mole of GASEOUS atoms to form one mole of gaseous 1+ ions. Equations need (g) on both species, one electron removed, and the electron as a product: X(g) → X⁺(g) + e⁻. For d-block atoms the 4s electrons are removed before the 3d.',
};

/** Simple SVG line/point chart. No HTML inside the SVG (AGENTS.md). */
const IEChart = ({ chart }) => {
  const W = 340;
  const H = 220;
  const pad = { l: 46, r: 10, t: 12, b: 40 };
  const ys = chart.values.map((v) => (chart.log ? Math.log10(v) : v));
  let yMin;
  let yMax;
  let step;
  if (chart.log) {
    yMin = Math.floor(Math.min(...ys) * 2) / 2;
    yMax = Math.ceil(Math.max(...ys) * 2) / 2;
    step = yMax - yMin > 2.5 ? 1 : 0.5;
  } else {
    step = 500;
    yMin = 0;
    yMax = Math.ceil(Math.max(...ys) / step) * step;
  }
  const n = ys.length;
  const x = (i) => pad.l + ((W - pad.l - pad.r) * (i + 0.5)) / n;
  const y = (v) => pad.t + (H - pad.t - pad.b) * (1 - (v - yMin) / (yMax - yMin || 1));
  const ticks = [];
  for (let v = yMin; v <= yMax + 1e-9; v += step) ticks.push(Math.round(v * 100) / 100);
  const path = ys.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  return (
    <figure className="w-full">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label={`${chart.yLabel} against ${chart.xLabel}`}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="#e2e8f0" strokeWidth="1" />
            <text x={pad.l - 5} y={y(t) + 3.5} textAnchor="end" fontSize="10" fill="#475569">{chart.log ? t.toFixed(1) : t}</text>
          </g>
        ))}
        <line x1={pad.l} x2={pad.l} y1={pad.t} y2={H - pad.b} stroke="#94a3b8" />
        <line x1={pad.l} x2={W - pad.r} y1={H - pad.b} y2={H - pad.b} stroke="#94a3b8" />
        <path d={path} fill="none" stroke="#326fa0" strokeWidth="1.6" strokeOpacity={chart.kind === 'succ' ? 0.35 : 0.7} />
        {ys.map((v, i) => (
          <circle key={i} cx={x(i)} cy={y(v)} r="3.6" fill="#326fa0" />
        ))}
        {chart.xTicks.map((lbl, i) => (n <= 12 || i % 2 === 0 || i === n - 1) && (
          <text key={i} x={x(i)} y={H - pad.b + 14} textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#334155">{lbl}</text>
        ))}
        <text x={(pad.l + W - pad.r) / 2} y={H - 6} textAnchor="middle" fontSize="10" fill="#475569">{chart.xLabel}</text>
        <text x={11} y={(pad.t + H - pad.b) / 2} textAnchor="middle" fontSize="10" fill="#475569" transform={`rotate(-90 11 ${(pad.t + H - pad.b) / 2})`}>{chart.yLabel}</text>
      </svg>
    </figure>
  );
};

const IonisationEnergy = ({ onComplete }) => {
  const [mode, setMode] = useState('trend');
  const [isMixed, setIsMixed] = useState(false);
  const [problem, setProblem] = useState(null);
  const [stepIndex, setStepIndex] = useState(0);
  const [chosen, setChosen] = useState({}); // stepIdx -> list of option indices tried
  const [stepDone, setStepDone] = useState({}); // stepIdx -> 'correct' | 'revealed'
  const [writeText, setWriteText] = useState('');
  const [writeResult, setWriteResult] = useState(null);
  const [writeError, setWriteError] = useState('');
  const [showModel, setShowModel] = useState(false);
  const [solved, setSolved] = useState(false);
  const [assisted, setAssisted] = useState(false);
  const [credited, setCredited] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [codeInput, setCodeInput] = useState('');
  const [codeError, setCodeError] = useState('');
  const [showCodeBox, setShowCodeBox] = useState(false);
  const [session, setSession] = useState({ solved: 0, attempted: 0, trapsHit: 0 });
  const [seenCount, setSeenCount] = useState(() => loadHistory().sigs.length);

  const resetForProblem = (p) => {
    setProblem(p);
    setStepIndex(0);
    setChosen({});
    setStepDone({});
    setWriteText('');
    setWriteResult(null);
    setWriteError('');
    setShowModel(false);
    setSolved(false);
    setAssisted(false);
    setCredited(false);
    setShowHint(false);
    setCodeError('');
  };

  const newProblem = (targetMode = isMixed ? 'mixed' : mode) => {
    const { problem: p, history } = nextProblem(targetMode);
    setSeenCount(history.sigs.length);
    setSession((s) => ({ ...s, attempted: s.attempted + 1 }));
    resetForProblem(p);
  };

  useEffect(() => {
    newProblem('trend');
  }, []);

  const loadFromCode = () => {
    const parsed = parseCode(codeInput);
    if (!parsed) {
      setCodeError('That code was not recognised. Codes look like trend.1x9k2f.');
      return;
    }
    const p = buildProblem(parsed.templateId, parsed.seed);
    const h = loadHistory();
    if (!h.sigs.includes(p.signature)) {
      saveHistory({ sigs: [...h.sigs, p.signature], recentTemplates: [...h.recentTemplates, p.templateId] });
      setSeenCount(h.sigs.length + 1);
    }
    setMode(p.mode);
    setIsMixed(false);
    setSession((s) => ({ ...s, attempted: s.attempted + 1 }));
    resetForProblem(p);
    setCodeInput('');
    setShowCodeBox(false);
  };

  if (!problem) return null;

  const steps = problem.steps;
  const writeIdx = steps.findIndex((s) => s.kind === 'write');
  const wrongTries = Object.entries(chosen).reduce((t, [idx, list]) => t + list.filter((oi) => !steps[idx].options[oi].correct).length, 0);

  const chooseOption = (idx, oi) => {
    if (stepDone[idx] || solved) return;
    const tried = chosen[idx] || [];
    if (tried.includes(oi)) return;
    setChosen((c) => ({ ...c, [idx]: [...tried, oi] }));
    const o = steps[idx].options[oi];
    if (o.correct) {
      setStepDone((d) => ({ ...d, [idx]: 'correct' }));
      setStepIndex(idx + 1);
    } else {
      setSession((s) => ({ ...s, trapsHit: s.trapsHit + 1 }));
    }
  };

  const revealStep = (idx) => {
    setAssisted(true);
    const ci = steps[idx].options.findIndex((o) => o.correct);
    setChosen((c) => ({ ...c, [idx]: [...(c[idx] || []), ci] }));
    setStepDone((d) => ({ ...d, [idx]: 'revealed' }));
    setStepIndex(idx + 1);
  };

  const submitWritten = () => {
    const res = markExplanation(steps[writeIdx], writeText);
    if (res.invalid) {
      setWriteError(res.message);
      return;
    }
    setWriteError('');
    setWriteResult(res);
    if (!solved) {
      setSolved(true);
      const eligible = !assisted && wrongTries <= 1;
      if (eligible && !credited) {
        setCredited(true);
        setSession((s) => ({ ...s, solved: s.solved + 1 }));
        onComplete?.(problem.code);
      }
    }
  };

  const revealAll = () => {
    setAssisted(true);
    const done = {};
    const ch = { ...chosen };
    steps.forEach((s, idx) => {
      if (s.kind !== 'mcq') return;
      done[idx] = stepDone[idx] || 'revealed';
      const ci = s.options.findIndex((o) => o.correct);
      if (!(ch[idx] || []).includes(ci)) ch[idx] = [...(ch[idx] || []), ci];
    });
    setStepDone(done);
    setChosen(ch);
    setStepIndex(writeIdx);
    setShowModel(true);
  };

  const renderMcq = (s, idx) => {
    const tried = chosen[idx] || [];
    const done = stepDone[idx];
    const lastWrong = !done && tried.length > 0 ? s.options[tried[tried.length - 1]] : null;
    const wrongHere = tried.filter((oi) => !s.options[oi].correct).length;
    return (
      <div>
        <p className="text-sm font-black text-slate-800 leading-relaxed mb-2">{s.prompt}</p>
        <div className="grid gap-2">
          {s.options.map((o, oi) => {
            const picked = tried.includes(oi);
            const showCorrect = picked && o.correct;
            const showWrong = picked && !o.correct;
            return (
              <button
                key={oi}
                type="button"
                disabled={!!done || solved || picked}
                onClick={() => chooseOption(idx, oi)}
                className={`text-left min-h-[40px] px-3 py-2 rounded-xl border text-xs sm:text-sm font-semibold leading-relaxed transition-colors ${
                  showCorrect
                    ? (done === 'revealed' ? 'border-slate-400 bg-slate-100 text-slate-700' : 'border-emerald-400 bg-emerald-50 text-emerald-800')
                    : showWrong
                      ? 'border-rose-200 bg-rose-50/60 text-rose-700 line-through decoration-rose-300'
                      : done
                        ? 'border-slate-200 bg-white text-slate-400'
                        : 'border-slate-300 bg-white text-slate-700 hover:border-[#326fa0] hover:bg-blue-50/40 cursor-pointer'
                }`}
              >
                {showCorrect && <span className="mr-1.5" aria-label="correct">✓</span>}
                {o.text}
              </button>
            );
          })}
        </div>
        {lastWrong && lastWrong.feedback && (
          <div className="mt-2 p-3 rounded-xl text-xs font-semibold border leading-relaxed bg-amber-50 text-amber-900 border-amber-300">
            <strong className="font-black block mb-0.5">⚠️ Not quite</strong>
            {lastWrong.feedback}
          </div>
        )}
        {done && s.explain && !s.options.some((o) => o.correct && o.text === s.explain) && (
          <p className="mt-2 pl-3 border-l-2 border-[#326fa0]/30 text-xs text-slate-600 font-medium leading-relaxed">{s.explain}</p>
        )}
        {!done && !solved && wrongHere >= 2 && (
          <button type="button" onClick={() => revealStep(idx)} className="mt-2 min-h-[36px] px-3 rounded-lg border border-slate-300 bg-white text-xs font-black text-slate-600 hover:bg-slate-100 cursor-pointer">
            Show this step
          </button>
        )}
      </div>
    );
  };

  const renderWrite = (s) => (
    <div className="space-y-2">
      <label htmlFor="ie-write" className="block text-sm font-black text-slate-800 leading-relaxed">{s.prompt}</label>
      <p className="text-[11px] text-slate-500 font-semibold">Write it as you would in the exam. Your answer is checked against mark-scheme points.</p>
      <textarea
        id="ie-write"
        rows={4}
        value={writeText}
        onChange={(e) => setWriteText(e.target.value)}
        placeholder={s.placeholder || ''}
        className="w-full min-h-[96px] px-3 py-2 border border-slate-300 rounded-xl text-sm leading-relaxed bg-white"
      />
      {writeError && <p className="text-xs text-slate-600 font-semibold">{writeError}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={submitWritten} className="min-h-[40px] px-4 bg-[#326fa0] text-white font-black text-xs rounded-xl shadow-sm hover:bg-[#255580] transition-colors cursor-pointer">
          {writeResult ? 'Re-mark my answer' : 'Mark my answer'}
        </button>
        {!showModel && (
          <button type="button" onClick={() => setShowModel(true)} className="min-h-[40px] px-4 bg-white border border-slate-300 text-slate-600 font-black text-xs rounded-xl hover:bg-slate-50 transition-colors cursor-pointer">
            Show model answer
          </button>
        )}
      </div>
      {writeResult && (
        <div className="p-3 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
          <div className="text-xs font-black text-slate-700">Marking points: {writeResult.score} / {writeResult.max}</div>
          <ul className="space-y-1.5">
            {writeResult.points.map((p, i) => (
              <li key={i} className={`text-xs leading-relaxed ${p.ok ? 'text-emerald-700 font-bold' : 'text-rose-700 font-semibold'}`}>
                <span className="mr-1">{p.ok ? '✓' : '✗'}</span>{p.ok ? p.label : p.miss}
              </li>
            ))}
          </ul>
          {writeResult.warnings.map((w, i) => (
            <div key={i} className="p-2.5 rounded-lg text-xs font-semibold border leading-relaxed bg-amber-50 text-amber-900 border-amber-300">
              <strong className="font-black">⚠️ Common exam error: </strong>{w}
            </div>
          ))}
          <p className="text-[11px] text-slate-500">Automatic marking looks for key ideas and wording, so compare your answer with the model answer too.</p>
        </div>
      )}
      {showModel && (
        <div className="p-3 rounded-xl border border-emerald-200 bg-emerald-50/60">
          <div className="text-[11px] font-black text-emerald-800 mb-1">Model answer</div>
          <p className="text-xs sm:text-sm text-emerald-900 font-semibold leading-relaxed">{s.model}</p>
        </div>
      )}
    </div>
  );

  return (
    <div className="applet-container space-y-5" style={{ textTransform: 'none' }}>
      <div className="applet-header !mb-0" style={{ textTransform: 'none' }}>Ionisation Energy: Trends, Dips &amp; Successive IEs</div>

      <AdaptivePicker
        label="Choose Practice Mode"
        options={MODE_OPTIONS}
        value={mode}
        onChange={(val) => { setMode(val); setIsMixed(false); newProblem(val); }}
        onRandom={() => { setIsMixed(true); newProblem('mixed'); }}
        isRandomActive={isMixed}
        randomLabel="Mixed 🎲"
        collapseBelow="md"
      />

      <div className="applet-workbench">
        {/* Left: data, chart, hint, question code */}
        <div className="applet-workbench-sticky space-y-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-black text-[#326fa0] bg-blue-50 border border-blue-100 rounded-full px-2.5 py-1">{problem.title}</span>
            </div>

            <div className="space-y-2">
              {problem.scenario.map((para, i) => (
                <p key={i} className="text-sm sm:text-base text-slate-700 leading-relaxed">{para}</p>
              ))}
            </div>

            {problem.chart && (
              <div className="p-2 rounded-xl bg-white border border-slate-200">
                <IEChart chart={problem.chart} />
              </div>
            )}

            {problem.table && (
              <div className="overflow-x-auto">
                <table className="w-full text-sm border border-slate-200 rounded-xl overflow-hidden">
                  <thead className="bg-slate-50">
                    <tr>
                      {problem.table.headers.map((h) => (
                        <th key={h} className="px-3 py-2 text-left text-xs font-black text-slate-600 border-b border-slate-200">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {problem.table.rows.map((row, i) => (
                      <tr key={i} className="odd:bg-white even:bg-slate-50/60">
                        {row.map((c, j) => <td key={j} className="px-3 py-1.5 font-mono font-bold text-slate-700">{c}</td>)}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <p className="text-sm sm:text-base font-black text-slate-800 leading-relaxed">{problem.question}</p>

            <div className="flex flex-col items-start pt-1">
              <button
                type="button"
                onClick={() => setShowHint((prev) => !prev)}
                className="min-h-[36px] px-3.5 py-1.5 rounded-full bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-black transition-colors cursor-pointer"
              >
                💡 {showHint ? 'Hide Hint' : 'Need a Hint?'}
              </button>
              {showHint && (
                <div className="mt-2.5 w-full p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs font-medium text-amber-950 text-left leading-relaxed">
                  <strong className="font-black text-amber-900">Method: </strong>{HINTS[problem.mode]}
                </div>
              )}
            </div>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 sm:p-4 text-xs text-slate-600 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold">Question code: <code className="font-mono text-slate-800 bg-white border border-slate-200 rounded px-1.5 py-0.5 break-all">{problem.code}</code></span>
              <button type="button" onClick={() => setShowCodeBox((v) => !v)} className="min-h-[36px] px-3 rounded-lg border border-slate-300 bg-white font-black text-slate-600 hover:bg-slate-100 cursor-pointer">
                {showCodeBox ? 'Close' : 'Load a code'}
              </button>
            </div>
            {showCodeBox && (
              <div className="space-y-1.5">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={codeInput}
                    onChange={(e) => setCodeInput(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') loadFromCode(); }}
                    placeholder="e.g. succ.3k9x1a"
                    aria-label="Question code"
                    className="flex-1 min-w-0 min-h-[38px] px-2.5 border border-slate-300 rounded-lg font-mono text-xs bg-white"
                  />
                  <button type="button" onClick={loadFromCode} className="min-h-[38px] px-3 rounded-lg bg-slate-800 text-white font-black cursor-pointer shrink-0">Load</button>
                </div>
                <p className="text-[11px] text-slate-500">Teachers: share a code so a whole class gets the identical question.</p>
                {codeError && <p className="text-[11px] text-rose-700 font-bold">{codeError}</p>}
              </div>
            )}
            <p className="text-[11px] text-slate-500">
              {ELEMENT_COUNT} elements, real and made-up successive IE data, and randomised graphs. You have seen {seenCount} different question{seenCount === 1 ? '' : 's'} on this device; repeats are avoided.
            </p>
          </div>
        </div>

        {/* Right: steps */}
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-black tracking-wider text-[#326fa0]">
                Step {Math.min(stepIndex + 1, steps.length)} of {steps.length}
              </span>
              <div className="flex flex-wrap gap-1">
                {steps.map((s, i) => (
                  <span key={i} className={`text-[10px] font-black rounded-full px-2 py-0.5 border ${stepDone[i] === 'correct' || (s.kind === 'write' && writeResult) ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : stepDone[i] === 'revealed' ? 'bg-slate-100 border-slate-200 text-slate-500' : i === stepIndex ? 'bg-blue-50 border-blue-200 text-[#326fa0]' : 'bg-white border-slate-200 text-slate-400'}`}>
                    {s.kind === 'write' ? 'Write it' : `Q${i + 1}`}
                  </span>
                ))}
              </div>
            </div>

            <ol className="space-y-3">
              {steps.map((s, idx) => {
                if (idx > stepIndex) return null;
                const done = stepDone[idx] || (s.kind === 'write' && writeResult);
                return (
                  <li key={idx} className={`p-3 rounded-xl border ${done ? 'border-emerald-200 bg-emerald-50/30' : idx === stepIndex ? 'border-[#326fa0]/40 bg-blue-50/30' : 'border-slate-200 bg-slate-50'}`}>
                    <div className="text-[11px] font-black text-slate-400 mb-1">Step {idx + 1}</div>
                    {s.kind === 'mcq' ? renderMcq(s, idx) : renderWrite(s)}
                  </li>
                );
              })}
            </ol>

            {solved && (
              <div className={`p-3 rounded-xl text-xs font-bold border leading-relaxed ${credited ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-slate-50 text-slate-700 border-slate-200'}`}>
                {credited
                  ? `Question complete! Your written answer scored ${writeResult?.score ?? 0} / ${writeResult?.max ?? 3}. Edit it and re-mark until you hit every point, then try a new question.`
                  : 'Question complete. Mastery credit needs every step answered without reveals and at most one wrong choice. Try a fresh question.'}
              </div>
            )}

            <div className="flex flex-wrap gap-2 pt-1">
              <button type="button" onClick={() => newProblem()} className="min-h-[40px] px-4 bg-slate-800 text-white font-black text-xs rounded-xl shadow-sm hover:bg-slate-700 transition-colors cursor-pointer">
                {solved ? 'Next question →' : 'New question'}
              </button>
              {stepIndex < writeIdx && (
                <button type="button" onClick={revealAll} className="min-h-[40px] px-4 bg-white border border-slate-300 text-slate-600 font-black text-xs rounded-xl hover:bg-slate-50 transition-colors cursor-pointer">
                  Show worked solution
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="bg-white border border-slate-200 rounded-xl p-2.5">
              <div className="text-lg font-black text-emerald-600">{session.solved}</div>
              <div className="text-[11px] font-bold text-slate-500">Solved unaided</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-2.5">
              <div className="text-lg font-black text-slate-700">{session.attempted}</div>
              <div className="text-[11px] font-bold text-slate-500">Questions this session</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-2.5">
              <div className="text-lg font-black text-amber-600">{session.trapsHit}</div>
              <div className="text-[11px] font-bold text-slate-500">Common errors caught</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export { IonisationEnergy };
export default IonisationEnergy;
