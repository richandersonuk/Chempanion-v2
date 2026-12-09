import React, { useState } from 'react';
import { AdaptivePicker } from '../../components/shared/AdaptivePicker';
import {
  nextProblem,
  buildProblem,
  parseCode,
  checkEquation,
  correctEquationString,
  formatSide,
  loadHistory,
  saveHistory,
  TOTAL_REACTIONS,
} from '../../data/questions/ionicEquationsGenerator';

const MODE_OPTIONS = [
  { value: 'precipitation', label: 'Precipitation Reactions', shortLabel: 'Precipitation' },
  { value: 'acidbase', label: 'Acids, Bases & Carbonates', shortLabel: 'Acids & Bases' },
  { value: 'redox', label: 'Displacement & Redox', shortLabel: 'Redox' },
];

const HINTS = {
  precipitation: 'Split both solutions into their ions. Swap partners and use the solubility rules: all nitrates and all sodium, potassium and ammonium compounds are soluble. The insoluble pair forms the precipitate; every other ion is a spectator. Only the two reacting ions go on the left, and only the solid goes on the right.',
  acidbase: 'Strong acids (HCl, HNO₃, H₂SO₄) are written as H⁺(aq); weak acids such as ethanoic acid stay as molecules. Insoluble solids are written in full with (s). Carbonates give CO₂(g) + H₂O(l), never H₂CO₃. Leave out the spectator ions.',
  redox: 'Decide whether a reaction happens (reactivity series; oxidising power Cl₂ > Br₂ > I₂). Write the species that change, leave out spectators, then balance the CHARGE as well as the atoms. Halogens and hydrogen are diatomic.',
};

const STATES = ['s', 'l', 'g', 'aq'];

const freshEquationState = () => ({
  terms: [],
  addSide: 'left',
  saysNone: false,
  eqResult: null,
  eqAttempts: 0,
  eqDone: false,
});

const IonicEquations = ({ onComplete }) => {
  const [mode, setMode] = useState('precipitation');
  const [isMixed, setIsMixed] = useState(false);
  const [problem, setProblem] = useState(() => nextProblem('precipitation').problem);
  const [obsChoice, setObsChoice] = useState(null);
  const [obsStatus, setObsStatus] = useState(null); // null | 'wrong' | 'correct' | 'revealed'
  const [obsAttempts, setObsAttempts] = useState(0);
  const [eq, setEq] = useState(freshEquationState);
  const [showSolution, setShowSolution] = useState(false);
  const [assisted, setAssisted] = useState(false);
  const [credited, setCredited] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [codeInput, setCodeInput] = useState('');
  const [codeError, setCodeError] = useState('');
  const [showCodeBox, setShowCodeBox] = useState(false);
  const [session, setSession] = useState({ solved: 0, attempted: 1, trapsHit: 0 });
  const [seenCount, setSeenCount] = useState(() => loadHistory().sigs.length);

  const byId = Object.fromEntries(problem.species.map((s) => [s.id, s]));

  const resetForProblem = (p) => {
    setProblem(p);
    setObsChoice(null);
    setObsStatus(null);
    setObsAttempts(0);
    setEq(freshEquationState());
    setShowSolution(false);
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

  const loadFromCode = () => {
    const parsed = parseCode(codeInput);
    if (!parsed) {
      setCodeError('That code was not recognised. Codes look like ppt.1x9k2f.');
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

  const maybeCredit = (obsOk, eqOk) => {
    if (obsOk && eqOk && !assisted && !credited) {
      setCredited(true);
      setSession((s) => ({ ...s, solved: s.solved + 1 }));
      onComplete?.(problem.code);
    }
  };

  /* ---------- Observation ---------- */
  const checkObservation = () => {
    if (!obsChoice) return;
    if (obsChoice === problem.observation.answer) {
      setObsStatus('correct');
      maybeCredit(true, eq.eqDone && eq.eqResult?.correct);
    } else {
      setObsStatus('wrong');
      setObsAttempts((n) => n + 1);
    }
  };
  const revealObservation = () => {
    setAssisted(true);
    setObsChoice(problem.observation.answer);
    setObsStatus('revealed');
  };

  /* ---------- Equation builder ---------- */
  const updateEq = (patch) => setEq((e) => ({ ...e, ...patch, eqResult: patch.eqResult !== undefined ? patch.eqResult : null }));
  const addTerm = (id) => {
    if (eq.eqDone || eq.terms.some((t) => t.id === id)) return;
    updateEq({ terms: [...eq.terms, { id, side: eq.addSide, coef: 1, state: null }], saysNone: false });
  };
  const removeTerm = (id) => updateEq({ terms: eq.terms.filter((t) => t.id !== id) });
  const setTerm = (id, patch) => updateEq({ terms: eq.terms.map((t) => (t.id === id ? { ...t, ...patch } : t)) });
  const moveTerm = (id) => setTerm(id, { side: eq.terms.find((t) => t.id === id).side === 'left' ? 'right' : 'left' });

  const checkEq = () => {
    const res = checkEquation(problem, eq.terms, eq.saysNone);
    const trap = res.issues.some((i) => i.kind === 'trap' || i.kind === 'state');
    if (trap) setSession((s) => ({ ...s, trapsHit: s.trapsHit + 1 }));
    setEq((e) => ({ ...e, eqResult: res, eqAttempts: e.eqAttempts + 1, eqDone: res.correct }));
    if (res.correct) maybeCredit(obsStatus === 'correct', true);
  };

  const revealAll = () => {
    setAssisted(true);
    setShowSolution(true);
    if (!obsStatus || obsStatus === 'wrong') {
      setObsChoice(problem.observation.answer);
      setObsStatus('revealed');
    }
  };

  const left = eq.terms.filter((t) => t.side === 'left');
  const right = eq.terms.filter((t) => t.side === 'right');
  const preview = eq.saysNone
    ? 'No reaction'
    : `${left.length ? formatSide(left, byId, false) : '…'} → ${right.length ? formatSide(right, byId, false) : '…'}`;
  const previewWithStates = (terms) => terms.map((t) => {
    const s = byId[t.id];
    return `${t.coef > 1 ? t.coef : ''}${s.f}${t.state ? `(${t.state})` : ''}`;
  }).join(' + ');

  const allDone = (obsStatus === 'correct' || obsStatus === 'revealed') && (eq.eqDone || showSolution);

  const termRow = (t) => {
    const s = byId[t.id];
    const locked = eq.eqDone || showSolution;
    return (
      <li key={t.id} className="flex flex-wrap items-center gap-1.5 p-2 rounded-xl border border-slate-200 bg-white">
        <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50" role="group" aria-label={`Balancing number for ${s.f}`}>
          <button type="button" disabled={locked || t.coef <= 1} onClick={() => setTerm(t.id, { coef: t.coef - 1 })} className="w-9 min-h-[36px] font-black text-slate-600 disabled:opacity-30 cursor-pointer" aria-label="Decrease">−</button>
          <span className="w-6 text-center font-mono font-black text-slate-800">{t.coef}</span>
          <button type="button" disabled={locked || t.coef >= 6} onClick={() => setTerm(t.id, { coef: t.coef + 1 })} className="w-9 min-h-[36px] font-black text-slate-600 disabled:opacity-30 cursor-pointer" aria-label="Increase">+</button>
        </div>
        <span className="font-mono font-black text-base text-slate-800 px-1 min-w-[3.5rem]">{s.f}</span>
        <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5" role="group" aria-label={`State symbol for ${s.f}`}>
          {STATES.map((st) => (
            <button
              key={st}
              type="button"
              disabled={locked}
              aria-pressed={t.state === st}
              onClick={() => setTerm(t.id, { state: t.state === st ? null : st })}
              className={`min-w-[36px] min-h-[36px] px-1 rounded-md text-xs font-black font-mono transition-colors cursor-pointer ${t.state === st ? 'bg-[#326fa0] text-white' : 'text-slate-500 hover:bg-white'}`}
            >
              ({st})
            </button>
          ))}
        </div>
        {!locked && (
          <div className="flex gap-1 ml-auto">
            <button type="button" onClick={() => moveTerm(t.id)} className="min-h-[36px] px-2 rounded-lg border border-slate-200 text-[11px] font-black text-slate-500 hover:bg-slate-50 cursor-pointer" title="Move to the other side">⇄</button>
            <button type="button" onClick={() => removeTerm(t.id)} className="min-h-[36px] w-9 rounded-lg border border-slate-200 text-sm font-black text-rose-600 hover:bg-rose-50 cursor-pointer" aria-label={`Remove ${s.f}`}>×</button>
          </div>
        )}
      </li>
    );
  };

  const issueBox = (res) => {
    if (!res) return null;
    if (res.correct) {
      return (
        <div className="p-3 rounded-xl text-xs font-bold border bg-emerald-50 text-emerald-800 border-emerald-200 leading-relaxed">
          ✓ Correct! {problem.noReaction ? 'There is no reaction, so there is no equation to write.' : correctEquationString(problem)}
          {res.note && <span className="block mt-1 font-semibold text-emerald-700">{res.note}</span>}
        </div>
      );
    }
    return (
      <div className="space-y-2">
        {res.issues.map((iss, i) => (
          <div key={i} className={`p-3 rounded-xl text-xs font-semibold border leading-relaxed ${iss.kind === 'trap' ? 'bg-amber-50 text-amber-900 border-amber-300' : iss.kind === 'state' ? 'bg-sky-50 text-sky-900 border-sky-200' : 'bg-rose-50 text-rose-700 border-rose-200'}`}>
            {iss.kind === 'trap' && <strong className="font-black block mb-0.5">⚠️ Common exam error</strong>}
            {iss.kind === 'state' && <strong className="font-black block mb-0.5">State symbols</strong>}
            {iss.text}
          </div>
        ))}
      </div>
    );
  };

  const available = problem.species.filter((s) => !eq.terms.some((t) => t.id === s.id));
  const locked = eq.eqDone || showSolution;

  return (
    <div className="applet-container space-y-5" style={{ textTransform: 'none' }}>
      <div className="applet-header !mb-0" style={{ textTransform: 'none' }}>Ionic Equations</div>

      <AdaptivePicker
        label="Choose Reaction Type"
        options={MODE_OPTIONS}
        value={mode}
        onChange={(val) => { setMode(val); setIsMixed(false); newProblem(val); }}
        onRandom={() => { setIsMixed(true); newProblem('mixed'); }}
        isRandomActive={isMixed}
        randomLabel="Mixed 🎲"
        collapseBelow="md"
      />

      <div className="applet-workbench">
        {/* Left: scenario, hint, code */}
        <div className="applet-workbench-sticky space-y-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-black text-[#326fa0] bg-blue-50 border border-blue-100 rounded-full px-2.5 py-1">{MODE_OPTIONS.find((m) => m.value === problem.mode)?.shortLabel}</span>
              {problem.level === 'A2' && <span className="text-[11px] font-black text-purple-800 bg-purple-50 border border-purple-200 rounded-full px-2.5 py-1">A2 extension</span>}
            </div>
            {problem.scenario.map((para, i) => (
              <p key={i} className="text-base sm:text-lg font-bold text-slate-800 leading-relaxed">{para}</p>
            ))}
            <ol className="text-sm text-slate-700 leading-relaxed space-y-1 list-none">
              <li><strong className="font-black">(a)</strong> State what you would observe.</li>
              <li><strong className="font-black">(b)</strong> Write the ionic equation for the reaction, including state symbols. If no reaction takes place, say so.</li>
            </ol>

            <div className="flex flex-col items-start pt-1">
              <button
                type="button"
                onClick={() => setShowHint((prev) => !prev)}
                className="min-h-[36px] px-3.5 py-1.5 rounded-full bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-black transition-colors cursor-pointer"
              >
                💡 {showHint ? 'Hide Hint' : 'Need a Hint?'}
              </button>
              {showHint && (
                <div className="mt-2.5 w-full p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs font-medium text-amber-950 text-left leading-relaxed space-y-1.5">
                  <p><strong className="font-black text-amber-900">Method: </strong>{HINTS[problem.mode]}</p>
                  <p><strong className="font-black text-amber-900">Formulae: </strong>{problem.formulas.join('; ')}.</p>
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
                    placeholder="e.g. metal.3k9x1a"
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
              Over {Math.floor(TOTAL_REACTIONS / 100) * 100} different reagent pairs. You have seen {seenCount} different reaction{seenCount === 1 ? '' : 's'} on this device; repeats are avoided.
            </p>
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

        {/* Right: answers */}
        <div className="space-y-4">
          {/* (a) Observation */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-sm space-y-3">
            <div className="text-xs font-black text-slate-700">(a) Observation</div>
            <div className="space-y-2" role="radiogroup" aria-label="Observation">
              {problem.observation.options.map((opt) => {
                const chosen = obsChoice === opt;
                const done = obsStatus === 'correct' || obsStatus === 'revealed';
                const isAns = opt === problem.observation.answer;
                return (
                  <button
                    key={opt}
                    type="button"
                    role="radio"
                    aria-checked={chosen}
                    disabled={done}
                    onClick={() => { setObsChoice(opt); if (obsStatus === 'wrong') setObsStatus(null); }}
                    className={`w-full text-left min-h-[40px] px-3 py-2 rounded-xl border text-sm font-semibold transition-colors cursor-pointer ${done && isAns ? 'border-emerald-400 bg-emerald-50 text-emerald-800' : chosen ? 'border-[#326fa0] bg-blue-50 text-slate-800' : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'}`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
            {obsStatus !== 'correct' && obsStatus !== 'revealed' && (
              <div className="flex flex-wrap gap-2">
                <button type="button" disabled={!obsChoice} onClick={checkObservation} className="min-h-[40px] px-4 bg-[#326fa0] text-white font-black text-xs rounded-xl shadow-sm hover:bg-[#255580] disabled:opacity-40 transition-colors cursor-pointer">Check observation</button>
                {obsAttempts >= 2 && (
                  <button type="button" onClick={revealObservation} className="min-h-[40px] px-3 rounded-xl border border-slate-300 bg-white text-xs font-black text-slate-600 hover:bg-slate-100 cursor-pointer">Show answer</button>
                )}
              </div>
            )}
            {obsStatus === 'wrong' && <div className="p-3 rounded-xl text-xs font-semibold border bg-rose-50 text-rose-700 border-rose-200">Not quite. Think about what forms (a solid, a gas, a colour change) and its colour.</div>}
            {obsStatus === 'correct' && <div className="p-3 rounded-xl text-xs font-bold border bg-emerald-50 text-emerald-800 border-emerald-200">✓ Correct observation.</div>}
          </div>

          {/* (b) Equation builder */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-sm space-y-4">
            <div className="text-xs font-black text-slate-700">(b) Ionic equation</div>

            <div className="p-3 rounded-xl bg-slate-900 text-white font-mono text-sm sm:text-base font-bold break-words min-h-[48px] leading-relaxed">
              {eq.saysNone ? 'No reaction' : (
                <>
                  {left.length ? previewWithStates(left) : <span className="text-slate-500">reactants</span>}
                  <span className="mx-2 text-sky-300">→</span>
                  {right.length ? previewWithStates(right) : <span className="text-slate-500">products</span>}
                </>
              )}
            </div>
            <span className="sr-only">{preview}</span>

            {!locked && (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-black text-slate-500">Tap a species to add it to:</span>
                  <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5" role="group" aria-label="Side to add to">
                    {[['left', 'Reactants (left)'], ['right', 'Products (right)']].map(([val, lab]) => (
                      <button
                        key={val}
                        type="button"
                        aria-pressed={eq.addSide === val}
                        onClick={() => setEq((e) => ({ ...e, addSide: val }))}
                        className={`min-h-[36px] px-3 rounded-lg text-xs font-black transition-colors cursor-pointer ${eq.addSide === val ? 'bg-white text-slate-800 shadow-sm border border-slate-200' : 'text-slate-500'}`}
                      >
                        {lab}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2" aria-label="Species palette">
                  {available.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => addTerm(s.id)}
                      className="min-h-[40px] min-w-[48px] px-3 rounded-xl border border-slate-300 bg-slate-50 hover:bg-blue-50 hover:border-[#326fa0] font-mono font-black text-sm text-slate-800 transition-colors cursor-pointer"
                    >
                      {s.f}
                    </button>
                  ))}
                </div>
              </>
            )}

            {[['left', 'Reactants', left], ['right', 'Products', right]].map(([side, lab, list]) => (
              list.length > 0 && (
                <div key={side} className="space-y-1.5">
                  <div className="text-[11px] font-black text-slate-400">{lab}: balancing number, species, state symbol</div>
                  <ul className="space-y-1.5">{list.map(termRow)}</ul>
                </div>
              )
            ))}

            {!locked && (
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={checkEq} disabled={!eq.terms.length && !eq.saysNone} className="min-h-[40px] px-4 bg-[#326fa0] text-white font-black text-xs rounded-xl shadow-sm hover:bg-[#255580] disabled:opacity-40 transition-colors cursor-pointer">
                  Check equation
                </button>
                <button
                  type="button"
                  aria-pressed={eq.saysNone}
                  onClick={() => updateEq({ saysNone: !eq.saysNone, terms: eq.saysNone ? eq.terms : [] })}
                  className={`min-h-[40px] px-3 rounded-xl border text-xs font-black transition-colors cursor-pointer ${eq.saysNone ? 'border-slate-700 bg-slate-800 text-white' : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'}`}
                >
                  {eq.saysNone ? '✓ No reaction (selected)' : 'No reaction'}
                </button>
                {eq.terms.length > 0 && (
                  <button type="button" onClick={() => updateEq({ terms: [] })} className="min-h-[40px] px-3 rounded-xl border border-slate-300 bg-white text-xs font-black text-slate-500 hover:bg-slate-50 cursor-pointer">Clear</button>
                )}
              </div>
            )}

            {issueBox(eq.eqResult)}

            {showSolution && (
              <div className="space-y-2">
                <div className="text-[11px] font-black text-slate-500">Worked solution</div>
                <ol className="space-y-1.5 pl-3 border-l-2 border-[#326fa0]/30">
                  {problem.solution.map((line, i) => (
                    <li key={i} className="text-xs text-slate-700 font-medium leading-relaxed">{line}</li>
                  ))}
                </ol>
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 font-mono text-sm font-black text-emerald-800 break-words">{correctEquationString(problem)}</div>
                <p className="text-xs text-slate-600"><strong className="font-black">Observation:</strong> {problem.observation.answer}</p>
              </div>
            )}

            {allDone && (
              <div className={`p-3 rounded-xl text-xs font-bold border leading-relaxed ${credited ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-slate-50 text-slate-700 border-slate-200'}`}>
                {credited ? 'Both parts correct. Great work!' : 'Solution shown. Try a fresh question to earn mastery credit.'}
              </div>
            )}

            <div className="flex flex-wrap gap-2 pt-1">
              <button type="button" onClick={() => newProblem()} className="min-h-[40px] px-4 bg-slate-800 text-white font-black text-xs rounded-xl shadow-sm hover:bg-slate-700 transition-colors cursor-pointer">
                {allDone ? 'Next question →' : 'New question'}
              </button>
              {!showSolution && (eq.eqAttempts >= 1 || obsAttempts >= 1) && (
                <button type="button" onClick={revealAll} className="min-h-[40px] px-4 bg-white border border-slate-300 text-slate-600 font-black text-xs rounded-xl hover:bg-slate-50 transition-colors cursor-pointer">
                  Show worked solution
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export { IonicEquations };
export default IonicEquations;
