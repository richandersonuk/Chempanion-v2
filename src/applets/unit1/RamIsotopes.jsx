import React, { useState, useRef, useEffect } from 'react';
import { AdaptivePicker } from '../../components/shared/AdaptivePicker';
import {
  nextProblem,
  buildProblem,
  parseCode,
  checkStep,
  loadHistory,
  saveHistory,
  TEMPLATES,
} from '../../data/questions/ramIsotopesGenerator';

const MODE_OPTIONS = [
  { value: 'ar', label: 'Relative Atomic Mass from Spectra', shortLabel: 'Calculate RAM' },
  { value: 'abundance', label: 'Unknown Abundance or Mass (100 − x)', shortLabel: 'Find Abundance' },
  { value: 'peaks', label: 'Cl & Br Molecular Ion Peaks', shortLabel: 'Cl & Br Peaks' },
];

const HINTS = {
  ar: 'Aᵣ is a WEIGHTED mean: multiply each isotope mass by its abundance, add these up, then divide by the TOTAL abundance (100 only if the abundances are percentages). Your answer must lie between the lightest and heaviest isotope masses, closest to the most abundant one. Protons = electrons + charge for a positive ion; mass number = protons + neutrons. In the spectrometer, ions are formed by bombardment with high-energy electrons and deflected by a magnetic field according to m/z.',
  abundance: 'If one isotope is x %, the other is (100 − x) %. Write Aᵣ × 100 = m₁x + m₂(100 − x), expand the bracket, collect the x terms and solve. With more isotopes, subtract the known abundances from 100 first. To find an unknown isotope mass, take the known isotope\'s contribution away from 100 × Aᵣ and divide by the other abundance.',
  peaks: 'Chlorine is ³⁵Cl : ³⁷Cl = 3 : 1 and bromine is ⁷⁹Br : ⁸¹Br = 1 : 1. Peaks are 2 m/z apart. One halogen atom: two peaks in the isotope ratio. Two halogen atoms: three peaks, a² : 2ab : b² (the mixed peak forms two ways), so Cl₂ gives 9 : 6 : 1 and Br₂ gives 1 : 2 : 1. Always say WHICH isotopes are in a peak and include the + charge.',
};

/** Bar-chart mass spectrum (SVG text only, no HTML inside the SVG). */
const MassSpectrum = ({ spectrum }) => {
  const bars = spectrum.bars;
  const W = 340;
  const Hh = 190;
  const padL = 40;
  const padR = 12;
  const padT = 22;
  const padB = 38;
  const lo = Math.min(...bars.map((b) => b.mz)) - 1.5;
  const hi = Math.max(...bars.map((b) => b.mz)) + 1.5;
  const maxH = Math.max(...bars.map((b) => b.h));
  const top = maxH <= 100 && maxH > 50 ? 100 : Math.ceil(maxH / 10) * 10;
  const x = (mz) => padL + ((mz - lo) / (hi - lo)) * (W - padL - padR);
  const y = (h) => Hh - padB - (h / top) * (Hh - padT - padB);
  const ticks = [0, top / 2, top];
  const barW = Math.max(4, Math.min(14, ((W - padL - padR) / (hi - lo)) * 0.35));
  return (
    <figure className="m-0">
      <svg viewBox={`0 0 ${W} ${Hh}`} className="w-full h-auto max-w-md mx-auto block" role="img" aria-label={`Mass spectrum: ${bars.map((b) => `m/z ${b.mz} height ${b.label}`).join(', ')}`}>
        <line x1={padL} y1={padT - 6} x2={padL} y2={Hh - padB} stroke="#94a3b8" strokeWidth="1.2" />
        <line x1={padL} y1={Hh - padB} x2={W - padR} y2={Hh - padB} stroke="#94a3b8" strokeWidth="1.2" />
        {ticks.map((tk) => (
          <g key={tk}>
            <line x1={padL - 4} y1={y(tk)} x2={W - padR} y2={y(tk)} stroke="#e2e8f0" strokeWidth="0.8" />
            <text x={padL - 6} y={y(tk) + 4} textAnchor="end" fontSize="11" fill="#64748b">{tk}</text>
          </g>
        ))}
        {bars.map((b) => (
          <g key={b.mz}>
            <rect x={x(b.mz) - barW / 2} y={y(b.h)} width={barW} height={Math.max(0.5, y(0) - y(b.h))} fill="#326fa0" rx="1.5" />
            <text x={x(b.mz)} y={y(b.h) - 5} textAnchor="middle" fontSize="12" fontWeight="700" fill="#0f172a">{b.label}</text>
            <text x={x(b.mz)} y={Hh - padB + 15} textAnchor="middle" fontSize="12" fill="#334155">{b.mz}</text>
          </g>
        ))}
        <text x={(padL + W - padR) / 2} y={Hh - 6} textAnchor="middle" fontSize="12" fontWeight="700" fill="#475569">m/z</text>
        <text x={12} y={(padT + Hh - padB) / 2} textAnchor="middle" fontSize="11" fontWeight="700" fill="#475569" transform={`rotate(-90 12 ${(padT + Hh - padB) / 2})`}>{spectrum.yLabel}</text>
      </svg>
      {spectrum.note && <figcaption className="text-[11px] text-slate-500 text-center mt-1">{rich(spectrum.note)}</figcaption>}
    </figure>
  );
};

/** Render Aᵣ with a proper HTML subscript (the Unicode ᵣ is unclear in many fonts). */
const rich = (text) => {
  if (typeof text !== 'string' || !text.includes('Aᵣ')) return text;
  return text.split('Aᵣ').map((part, i) => (
    <React.Fragment key={i}>{i > 0 && <>A<sub>r</sub></>}{part}</React.Fragment>
  ));
};

const TOTAL_SCENARIOS = TEMPLATES.length;

const formatAnswer = (step) => {
  if (step.kind === 'choice') return step.options[step.answer].label;
  return step.display;
};

const isDone = (fb) => fb?.status === 'correct' || fb?.status === 'revealed';

const RamIsotopes = ({ onComplete }) => {
  const [initial] = useState(() => nextProblem('ar'));
  const [mode, setMode] = useState('ar');
  const [isMixed, setIsMixed] = useState(false);
  const [style, setStyle] = useState('guided'); // 'guided' | 'exam'
  const [problem, setProblem] = useState(initial.problem);
  const [stepIndex, setStepIndex] = useState(0);
  const [inputs, setInputs] = useState({});
  const [feedback, setFeedback] = useState({});
  const [attempts, setAttempts] = useState({});
  const [showSolution, setShowSolution] = useState(false);
  const [solved, setSolved] = useState(false);
  const [assisted, setAssisted] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [codeInput, setCodeInput] = useState('');
  const [codeError, setCodeError] = useState('');
  const [showCodeBox, setShowCodeBox] = useState(false);
  const [session, setSession] = useState({ solved: 0, attempted: 1, trapsHit: 0 });
  const [seenCount, setSeenCount] = useState(initial.history.sigs.length);
  const inputRef = useRef(null);

  useEffect(() => {
    if (inputRef.current && stepIndex > 0) inputRef.current.focus({ preventScroll: true });
  }, [stepIndex]);

  const resetForProblem = (p) => {
    setProblem(p);
    setStepIndex(0);
    setInputs({});
    setFeedback({});
    setAttempts({});
    setShowSolution(false);
    setSolved(false);
    setAssisted(false);
    setShowHint(false);
    setCodeError('');
  };

  const newProblem = (targetMode = isMixed ? 'mixed' : mode) => {
    const { problem: p, history } = nextProblem(targetMode);
    setSeenCount(history.sigs.length);
    setSession((s) => ({ ...s, attempted: s.attempted + 1 }));
    resetForProblem(p);
  };

  const loadFromCode = () => {
    const parsed = parseCode(codeInput);
    const p = parsed ? buildProblem(parsed.templateId, parsed.seed) : null;
    if (!p) {
      setCodeError('That code was not recognised. Codes look like ab-two.1x9k2f.');
      return;
    }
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

  const steps = problem.steps;
  const lastIdx = steps.length - 1;

  const finish = (wasAssisted) => {
    setSolved(true);
    if (!wasAssisted) {
      setSession((s) => ({ ...s, solved: s.solved + 1 }));
      onComplete?.(problem.code);
    }
  };

  const afterCorrect = (idx, nextFeedback) => {
    if (style === 'exam') {
      const allDone = steps.every((_, i) => isDone(nextFeedback[i]));
      if (allDone) {
        setShowSolution(true);
        finish(assisted);
      }
    } else if (idx === lastIdx) {
      finish(assisted);
    } else {
      setStepIndex(idx + 1);
    }
  };

  const check = (idx, rawOverride) => {
    const raw = rawOverride ?? inputs[idx];
    const res = checkStep(steps[idx], raw);
    if (res.status === 'invalid') {
      setFeedback((f) => ({ ...f, [idx]: { status: 'invalid', message: res.message } }));
      return;
    }
    setAttempts((a) => ({ ...a, [idx]: (a[idx] || 0) + 1 }));
    if (res.status === 'correct') {
      const next = { ...feedback, [idx]: { status: 'correct' } };
      setFeedback(next);
      afterCorrect(idx, next);
    } else if (res.status === 'trap') {
      setSession((s) => ({ ...s, trapsHit: s.trapsHit + 1 }));
      setFeedback((f) => ({ ...f, [idx]: { status: 'trap', message: res.message, picked: rawOverride } }));
    } else {
      setFeedback((f) => ({ ...f, [idx]: { status: 'wrong', message: 'Not quite. Check each value you used and try again.', picked: rawOverride } }));
    }
  };

  const pickOption = (idx, optIdx) => {
    setInputs((i) => ({ ...i, [idx]: optIdx }));
    check(idx, optIdx);
  };

  const revealStep = (idx) => {
    setAssisted(true);
    const st = steps[idx];
    setInputs((i) => ({ ...i, [idx]: st.kind === 'choice' ? st.answer : formatAnswer(st) }));
    const next = { ...feedback, [idx]: { status: 'revealed' } };
    setFeedback(next);
    if (style === 'exam') {
      if (steps.every((_, i) => isDone(next[i]))) { setShowSolution(true); setSolved(true); }
    } else if (idx === lastIdx) {
      setSolved(true);
    } else {
      setStepIndex(idx + 1);
    }
  };

  const revealAll = () => {
    setAssisted(true);
    setShowSolution(true);
    if (!solved) setSolved(true);
  };

  const switchStyle = (s) => {
    if (s === style) return;
    setStyle(s);
    resetForProblem(problem);
  };

  const feedbackBox = (fb) => {
    if (!fb || !fb.message) return null;
    const cls = fb.status === 'trap'
      ? 'bg-amber-50 text-amber-900 border-amber-300'
      : fb.status === 'invalid'
        ? 'bg-slate-50 text-slate-700 border-slate-200'
        : 'bg-rose-50 text-rose-700 border-rose-200';
    return (
      <div className={`mt-2 p-3 rounded-xl text-xs font-semibold border leading-relaxed ${cls}`} role="status">
        {fb.status === 'trap' && <strong className="font-black block mb-0.5">⚠️ Common exam error</strong>}
        {rich(fb.message)}
      </div>
    );
  };

  const choiceRow = (idx, st) => {
    const fb = feedback[idx];
    const done = isDone(fb);
    return (
      <div>
        <div className="text-xs font-black text-slate-700 mb-2">{rich(st.prompt)}</div>
        <div className="grid gap-2" role="group" aria-label={st.prompt}>
          {st.options.map((opt, oi) => {
            const isAnswer = done && oi === st.answer;
            const wasWrong = !done && fb?.picked === oi;
            return (
              <button
                key={oi}
                type="button"
                disabled={done || solved}
                onClick={() => pickOption(idx, oi)}
                className={`min-h-[40px] text-left px-3 py-2 rounded-xl border text-xs sm:text-sm font-semibold leading-snug transition-colors ${
                  isAnswer
                    ? 'border-emerald-400 bg-emerald-50 text-emerald-800'
                    : wasWrong
                      ? 'border-amber-300 bg-amber-50 text-amber-900'
                      : done || solved
                        ? 'border-slate-200 bg-white text-slate-400'
                        : 'border-slate-300 bg-white text-slate-700 hover:border-[#326fa0] hover:bg-blue-50/40 cursor-pointer'
                }`}
              >
                {isAnswer && <span className="mr-1" aria-label="correct">✓</span>}{rich(opt.label)}
              </button>
            );
          })}
        </div>
        {!done && feedbackBox(fb)}
      </div>
    );
  };

  const answerRow = (idx, st) => {
    if (st.kind === 'choice') return choiceRow(idx, st);
    const fb = feedback[idx];
    const done = isDone(fb);
    return (
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="text-xs font-black text-slate-700 min-w-0 basis-full sm:basis-auto sm:flex-1" htmlFor={`ram-step-${idx}`}>{rich(st.prompt)}</label>
          <div className="flex items-center gap-2 flex-1 sm:flex-none min-w-0">
            <input
              id={`ram-step-${idx}`}
              ref={idx === stepIndex && style === 'guided' ? inputRef : null}
              type="text"
              inputMode="decimal"
              autoComplete="off"
              value={inputs[idx] ?? ''}
              disabled={done || solved}
              onChange={(e) => setInputs((i) => ({ ...i, [idx]: e.target.value }))}
              onKeyDown={(e) => { if (e.key === 'Enter') check(idx); }}
              placeholder="answer"
              className={`w-full sm:w-32 min-h-[40px] px-3 py-1.5 border rounded-lg font-mono font-bold text-sm text-center bg-white ${done ? (fb.status === 'revealed' ? 'border-slate-300 text-slate-500' : 'border-emerald-400 text-emerald-700 bg-emerald-50') : 'border-slate-300'}`}
            />
            {st.unit && <span className="text-xs font-bold text-slate-500 whitespace-nowrap">{st.unit}</span>}
            {!done && !solved && (
              <button type="button" onClick={() => check(idx)} className="min-h-[40px] px-4 bg-[#326fa0] text-white font-black text-xs rounded-xl shadow-sm hover:bg-[#255580] transition-colors cursor-pointer shrink-0">
                Check
              </button>
            )}
            {fb?.status === 'correct' && <span className="text-emerald-600 font-black text-sm" aria-label="correct">✓</span>}
          </div>
        </div>
        {!done && feedbackBox(fb)}
      </div>
    );
  };

  const workingBlock = (st, idx) => (
    <div className="mt-2 pl-3 border-l-2 border-[#326fa0]/30 space-y-0.5">
      {st.working.map((line, j) => (
        <p key={j} className="text-xs text-slate-600 font-medium leading-relaxed font-mono break-words">{rich(line)}</p>
      ))}
      {idx === lastIdx && problem.finalNote && <p className="text-xs text-emerald-700 font-black">{rich(problem.finalNote)}</p>}
    </div>
  );

  const stepCard = (st, idx) => {
    const fb = feedback[idx];
    const done = isDone(fb);
    const active = style === 'exam' || idx === stepIndex;
    return (
      <li key={idx} className={`p-3 rounded-xl border ${done ? 'border-emerald-200 bg-emerald-50/40' : active ? 'border-[#326fa0]/40 bg-blue-50/30' : 'border-slate-200 bg-slate-50'}`}>
        <div className="text-[11px] font-black text-slate-400 mb-1">{style === 'exam' ? `Part ${idx + 1}` : `Step ${idx + 1}`}</div>
        {answerRow(idx, st)}
        {((style === 'guided' && done) || showSolution) && workingBlock(st, idx)}
        {!done && !solved && (attempts[idx] || 0) >= 2 && (
          <button type="button" onClick={() => revealStep(idx)} className="mt-2 min-h-[36px] px-3 rounded-lg border border-slate-300 bg-white text-xs font-black text-slate-600 hover:bg-slate-100 cursor-pointer">
            Show this {style === 'exam' ? 'part' : 'step'}
          </button>
        )}
      </li>
    );
  };

  const finalStep = steps[lastIdx];

  return (
    <div className="applet-container space-y-5" style={{ textTransform: 'none' }}>
      <div className="applet-header !mb-0" style={{ textTransform: 'none' }}>Relative Atomic Mass &amp; Isotopes</div>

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
        {/* Left: scenario, data, hint, question code */}
        <div className="applet-workbench-sticky space-y-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-black text-[#326fa0] bg-blue-50 border border-blue-100 rounded-full px-2.5 py-1">{rich(problem.title)}</span>
              {problem.level && <span className="text-[11px] font-black text-purple-800 bg-purple-50 border border-purple-200 rounded-full px-2.5 py-1">{problem.level}</span>}
            </div>

            <div className="space-y-2">
              {problem.scenario.map((para, i) => (
                <p key={i} className="text-sm sm:text-base text-slate-700 leading-relaxed">{rich(para)}</p>
              ))}
            </div>

            {problem.spectrum && <MassSpectrum spectrum={problem.spectrum} />}

            {problem.table && (
              <div className="overflow-x-auto -mx-1 px-1">
                <table className="w-full text-xs sm:text-sm border-collapse">
                  <thead>
                    <tr>
                      {problem.table.headers.map((h, i) => (
                        <th key={i} className="border border-slate-200 bg-slate-50 px-2 py-1.5 font-black text-slate-700 text-center whitespace-nowrap">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {problem.table.rows.map((row, r) => (
                      <tr key={r}>
                        {row.map((cell, c) => (
                          <td key={c} className={`border border-slate-200 px-2 py-1.5 text-center ${c === 0 ? 'font-black text-slate-700' : 'font-mono text-slate-700'}`}>{cell}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <p className="text-sm sm:text-base font-black text-slate-800 leading-relaxed">{rich(problem.question)}</p>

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
                  <strong className="font-black text-amber-900">Method: </strong>{rich(HINTS[problem.mode])}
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
                    placeholder="e.g. pk-diatomic.3k9x1a"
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
              {TOTAL_SCENARIOS} scenario types with randomised isotope abundances, spectra and halogen compounds. You have seen {seenCount} different question{seenCount === 1 ? '' : 's'} on this device; repeats are avoided.
            </p>
          </div>
        </div>

        {/* Right: answer steps */}
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-black tracking-wider text-[#326fa0]">
                {style === 'guided' ? `Guided: step ${Math.min(stepIndex + 1, steps.length)} of ${steps.length}` : `Exam style: ${steps.length} parts, answer in any order`}
              </span>
              <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5" role="group" aria-label="Answer style">
                {[['guided', 'Guided steps'], ['exam', 'Exam style']].map(([val, lab]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => switchStyle(val)}
                    aria-pressed={style === val}
                    className={`min-h-[36px] px-3 rounded-lg text-xs font-black transition-colors cursor-pointer ${style === val ? 'bg-white text-slate-800 shadow-sm border border-slate-200' : 'text-slate-500'}`}
                  >
                    {lab}
                  </button>
                ))}
              </div>
            </div>

            <ol className="space-y-3">
              {steps.map((st, idx) => {
                if (style === 'guided' && idx > stepIndex && !showSolution) return null;
                return stepCard(st, idx);
              })}
            </ol>

            <p className="text-[11px] text-slate-500">Give numerical answers to the number of decimal places asked. Do not round part-way through.</p>

            {solved && (
              <div className={`p-3 rounded-xl text-xs font-bold border leading-relaxed ${assisted ? 'bg-slate-50 text-slate-700 border-slate-200' : 'bg-emerald-50 text-emerald-700 border-emerald-200'}`}>
                {assisted
                  ? 'Solution shown. Try a fresh question to earn mastery credit.'
                  : `Correct! ${finalStep.kind === 'choice' ? 'Well reasoned.' : `Final answer: ${formatAnswer(finalStep)}${finalStep.unit ? ` ${finalStep.unit}` : ''}.`} ${style === 'exam' ? 'Compare your method with the worked solution.' : ''}`}
              </div>
            )}

            <div className="flex flex-wrap gap-2 pt-1">
              <button type="button" onClick={() => newProblem()} className="min-h-[40px] px-4 bg-slate-800 text-white font-black text-xs rounded-xl shadow-sm hover:bg-slate-700 transition-colors cursor-pointer">
                {solved ? 'Next question →' : 'New question'}
              </button>
              {!showSolution && (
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

export { RamIsotopes };
export default RamIsotopes;
