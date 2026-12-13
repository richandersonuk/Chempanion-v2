import React, { useState, useRef, useEffect } from 'react';
import { AdaptivePicker } from '../../components/shared/AdaptivePicker';
import RateGraph from '../../components/shared/RateGraph';
import {
  nextProblem,
  buildProblem,
  parseCode,
  checkStep,
  checkTangent,
  screenAngle,
  loadHistory,
  saveHistory,
  fmt,
  TEMPLATES,
} from '../../data/questions/ratesGraphsGenerator';

const MODE_OPTIONS = [
  { value: 'initial', label: 'Initial Rate & Tangents', shortLabel: 'Tangents' },
  { value: 'mean', label: 'Mean Rate from a Graph', shortLabel: 'Mean Rate' },
  { value: 'clock', label: 'Clock Reactions (rate ∝ 1/t)', shortLabel: 'Clock (1/t)' },
  { value: 'order', label: 'Orders from Graphs', shortLabel: 'Orders' },
  { value: 'arrhenius', label: 'Arrhenius Plots', shortLabel: 'Arrhenius' },
];

const HINTS = {
  initial: 'The rate at any instant is the GRADIENT OF A TANGENT drawn to the curve at that time (initial rate: tangent at t = 0). Pick two points far apart on your tangent and use Δy ÷ Δx. Never divide a value read off the curve by the time. Watch the axis units: per minute → ÷ 60 for per second; cm³ → mol with 24 000 cm³ mol⁻¹; use the equation for ratios such as 2H₂O₂ → O₂.',
  mean: 'Mean rate = change in the quantity ÷ time taken, using ONLY the interval asked for. Read the value at the start and the end of the interval, subtract, then divide by (t₂ − t₁). Check any scale factor (e.g. 10⁻²) on the axis.',
  clock: 'In a clock reaction the same fixed amount of product forms before the change is seen, so rate ∝ 1/t. With constant total volume, the volume of a reagent is proportional to its concentration. Compare 1/t values (not times) when a concentration doubles: × 1 → zero order, × 2 → first order, × 4 → second order.',
  order: 'Halving the concentration: rate unchanged → zero order; rate halves → first order; rate quarters → second order. A constant half-life also shows first order. On a rate–concentration graph: horizontal line = zero, straight line through the origin = first, upward curve = second order. k = rate ÷ [X]ⁿ.',
  arrhenius: 'ln k = ln A − Ea/RT is y = mx + c with y = ln k (or ln(1/t)), x = 1/T, gradient = −Ea/R. Use two points far apart ON THE LINE. If the axis says 1/T / 10⁻³ K⁻¹, multiply the axis values by 10⁻³ before dividing. Ea = −gradient × 8.31 J mol⁻¹, then ÷ 1000 for kJ mol⁻¹. Temperatures in kelvin.',
};

const TOTAL_SCENARIOS = TEMPLATES.length;

const formatAnswer = (step) => {
  if (step.kind === 'choice') return step.options[step.answer].label;
  if (step.kind === 'tangent') return 'tangent drawn';
  if (step.display) return step.display;
  if (step.mode === 'dp') return step.answer.toFixed(step.dp);
  if (step.mode === 'int') return String(Math.round(step.answer));
  return fmt(step.answer, 3);
};

const isDone = (fb) => fb?.status === 'correct' || fb?.status === 'revealed';

const RatesFromGraphs = ({ onComplete }) => {
  const [initial] = useState(() => nextProblem('initial'));
  const [mode, setMode] = useState('initial');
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
  const [angles, setAngles] = useState({});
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
    setAngles({});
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
      setCodeError('That code was not recognised. Codes look like rg-initial-gas.1x9k2f.');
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
    const res = steps[idx].kind === 'tangent'
      ? checkTangent(problem.graph, steps[idx], angles[idx] ?? 0)
      : checkStep(steps[idx], raw);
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
      setFeedback((f) => ({ ...f, [idx]: { status: 'wrong', message: res.message || 'Not quite. Check each value you used and try again.', picked: rawOverride } }));
    }
  };

  const pickOption = (idx, optIdx) => {
    setInputs((i) => ({ ...i, [idx]: optIdx }));
    check(idx, optIdx);
  };

  const revealStep = (idx) => {
    setAssisted(true);
    const st = steps[idx];
    if (st.kind === 'tangent') setAngles((a) => ({ ...a, [idx]: Math.round(screenAngle(problem.graph, st.slope) * 2) / 2 }));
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
        {fb.message}
      </div>
    );
  };

  const choiceRow = (idx, st) => {
    const fb = feedback[idx];
    const done = isDone(fb);
    return (
      <div>
        <div className="text-xs font-black text-slate-700 mb-2">{st.prompt}</div>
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
                {isAnswer && <span className="mr-1" aria-label="correct">✓</span>}{opt.label}
              </button>
            );
          })}
        </div>
        {!done && feedbackBox(fb)}
      </div>
    );
  };

  const tangentRow = (idx, st) => {
    const fb = feedback[idx];
    const done = isDone(fb);
    const angle = angles[idx] ?? 0;
    return (
      <div>
        <div className="text-xs font-black text-slate-700 mb-2">{st.prompt}</div>
        {done ? (
          <p className="text-xs font-semibold text-emerald-700">{fb.status === 'revealed' ? 'The correct tangent is now drawn on the graph in orange.' : 'Good tangent. The accurate tangent is drawn on the graph in orange: use it for the next step.'}</p>
        ) : (
          <>
            <p className="text-[11px] text-slate-500 mb-2">Rotate the purple line on the graph (drag its handle or use the slider) until it just touches the curve at the marked point.</p>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="range"
                min="-89"
                max="89"
                step="0.5"
                value={angle}
                disabled={solved}
                onChange={(e) => setAngles((a) => ({ ...a, [idx]: Number(e.target.value) }))}
                aria-label="Tangent angle"
                className="flex-1 min-w-[140px] accent-violet-600 h-10"
              />
              {!solved && (
                <button type="button" onClick={() => check(idx)} className="min-h-[40px] px-4 bg-[#326fa0] text-white font-black text-xs rounded-xl shadow-sm hover:bg-[#255580] transition-colors cursor-pointer shrink-0">
                  Check tangent
                </button>
              )}
            </div>
          </>
        )}
        {!done && feedbackBox(fb)}
      </div>
    );
  };

  const answerRow = (idx, st) => {
    if (st.kind === 'choice') return choiceRow(idx, st);
    if (st.kind === 'tangent') return tangentRow(idx, st);
    const fb = feedback[idx];
    const done = isDone(fb);
    return (
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="text-xs font-black text-slate-700 min-w-0 basis-full sm:basis-auto sm:flex-1" htmlFor={`rg-step-${idx}`}>{st.prompt}</label>
          <div className="flex items-center gap-2 flex-1 sm:flex-none min-w-0">
            <input
              id={`rg-step-${idx}`}
              ref={idx === stepIndex && style === 'guided' ? inputRef : null}
              type="text"
              inputMode="text"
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
        <p key={j} className="text-xs text-slate-600 font-medium leading-relaxed font-mono break-words">{line}</p>
      ))}
      {idx === lastIdx && problem.finalNote && <p className="text-xs text-emerald-700 font-black">{problem.finalNote}</p>}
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

  // Graph overlays: given tangents, tangents revealed once their step is done, and the student's line.
  const graph = problem.graph;
  const visibleTangents = graph
    ? graph.tangents.filter((tg) => tg.after === undefined || showSolution || isDone(feedback[tg.after]))
    : [];
  const activeTangentIdx = graph
    ? steps.findIndex((st, i) => st.kind === 'tangent' && !isDone(feedback[i]) && !showSolution && (style === 'exam' || i === stepIndex))
    : -1;
  const student = activeTangentIdx >= 0 && !solved
    ? { at: steps[activeTangentIdx].at, angle: angles[activeTangentIdx] ?? 0 }
    : null;

  return (
    <div className="applet-container space-y-5" style={{ textTransform: 'none' }}>
      <div className="applet-header !mb-0" style={{ textTransform: 'none' }}>Rates from Graphs</div>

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
              <span className="text-[11px] font-black text-[#326fa0] bg-blue-50 border border-blue-100 rounded-full px-2.5 py-1">{problem.title}</span>
            </div>

            <div className="space-y-2">
              {problem.scenario.map((para, i) => (
                <p key={i} className="text-sm sm:text-base text-slate-700 leading-relaxed">{para}</p>
              ))}
            </div>

            {graph && (
              <RateGraph
                graph={graph}
                visibleTangents={visibleTangents}
                student={student}
                onStudentAngle={(a) => setAngles((prev) => ({ ...prev, [activeTangentIdx]: a }))}
              />
            )}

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
                    placeholder="e.g. rg-arrhenius-k.3k9x1a"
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
              {TOTAL_SCENARIOS} scenario types with randomised reactions, data and graphs. You have seen {seenCount} different question{seenCount === 1 ? '' : 's'} on this device; repeats are avoided.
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

export { RatesFromGraphs };
export default RatesFromGraphs;
