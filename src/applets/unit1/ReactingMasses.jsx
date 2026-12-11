import React, { useState, useEffect, useCallback, useRef } from 'react';
import ScientificInput from '../../components/shared/ScientificInput';
import { AdaptivePicker } from '../../components/shared/AdaptivePicker';
import {
  MODES,
  MOLAR_VOLUME,
  arStr,
  checkValue,
  decodeCode,
  generateFresh,
  generateQuestion,
  loadHistory,
  poolSize,
  rememberQuestion,
  saveHistory,
  sf,
} from '../../data/questions/reactingMassesData';

const MODE_OPTIONS = MODES.map(({ value, label, shortLabel }) => ({ value, label, shortLabel }));
const MODE_VALUES = MODES.map((m) => m.value);

const HINTS = {
  mass: 'Mass → moles (n = m ÷ Mᵣ) → use the mole ratio from the balanced equation → moles → mass (m = n × Mᵣ). Convert kg or tonnes to grams before finding moles, and convert back only at the end. The balancing number goes in the ratio, never inside the Mᵣ.',
  yield: '% yield compares the ACTUAL mass of a product with the THEORETICAL (maximum) mass of the same product. Find the theoretical mass using moles and the mole ratio first; never divide a product mass by a reactant mass. A yield below 100% means less product, or more starting material needed.',
  atom: 'Atom economy = (Mᵣ of desired product × its coefficient) ÷ (total Mᵣ of all reactants × their coefficients) × 100. Multiply every Mᵣ by its balancing number, include any water of crystallisation, and count every hydrogen on a benzene ring.',
  limiting: 'Find the moles of each reactant, then divide each by its coefficient in the equation. The smaller result is the limiting reagent; it fixes how much product can form. The other reactant is in excess.',
  gas: 'For gases, n = volume ÷ molar volume. Use 24.0 dm³ mol⁻¹ at room temperature and pressure and 22.4 dm³ mol⁻¹ at 273 K and 1 atm. Convert cm³ to dm³ (÷ 1000) or m³ to dm³ (× 1000) first, then use the mole ratio as usual.',
};

const parseAnswer = (coeff, exp) => {
  const c = parseFloat(coeff);
  if (Number.isNaN(c)) return NaN;
  const e = exp === '' || exp === undefined ? 0 : parseInt(exp, 10);
  return c * Math.pow(10, Number.isNaN(e) ? 0 : e);
};

export const ReactingMasses = ({ onComplete }) => {
  const [mode, setMode] = useState('mass');
  const [isRandom, setIsRandom] = useState(false);
  const [question, setQuestion] = useState(null);
  const [coeff, setCoeff] = useState('');
  const [exp, setExp] = useState('');
  const [limitingPick, setLimitingPick] = useState(null);
  const [feedback, setFeedback] = useState({ type: '', title: '', message: '' });
  const [attempts, setAttempts] = useState(0);
  const [solved, setSolved] = useState(false);
  const [showSolution, setShowSolution] = useState(false);
  const [solutionRevealedEarly, setSolutionRevealedEarly] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [codeInput, setCodeInput] = useState('');
  const [codeError, setCodeError] = useState('');
  const [copied, setCopied] = useState(false);
  const [stats, setStats] = useState({ correct: 0, streak: 0, trapsSpotted: 0 });
  const historyRef = useRef(null);

  const resetAttemptState = () => {
    setCoeff('');
    setExp('');
    setLimitingPick(null);
    setFeedback({ type: '', title: '', message: '' });
    setAttempts(0);
    setSolved(false);
    setShowSolution(false);
    setSolutionRevealedEarly(false);
    setShowHint(false);
    setCopied(false);
  };

  const loadQuestion = useCallback((q) => {
    if (!historyRef.current) historyRef.current = loadHistory();
    historyRef.current = rememberQuestion(historyRef.current, q);
    saveHistory(historyRef.current);
    setQuestion(q);
    resetAttemptState();
  }, []);

  const nextQuestion = useCallback((targetMode, random) => {
    if (!historyRef.current) historyRef.current = loadHistory();
    const m = random ? MODE_VALUES[Math.floor(Math.random() * MODE_VALUES.length)] : targetMode;
    setMode(m);
    loadQuestion(generateFresh(m, historyRef.current));
  }, [loadQuestion]);

  useEffect(() => {
    nextQuestion('mass', false);
  }, [nextQuestion]);

  const handleModeChange = (val) => {
    setIsRandom(false);
    nextQuestion(val, false);
  };

  const handleRandom = () => {
    setIsRandom(true);
    nextQuestion(null, true);
  };

  const handleNext = () => nextQuestion(mode, isRandom);

  const handleLoadCode = () => {
    const decoded = decodeCode(codeInput);
    if (!decoded) {
      setCodeError('That code was not recognised. Codes look like Y-1a2b3c.');
      return;
    }
    setCodeError('');
    setIsRandom(false);
    setMode(decoded.mode);
    loadQuestion(generateQuestion(decoded.mode, decoded.seed));
    setCodeInput('');
  };

  const handleCopyCode = async () => {
    if (!question) return;
    try {
      await navigator.clipboard.writeText(question.code);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  const checkAnswer = () => {
    if (!question || solved) return;
    const isLimiting = Boolean(question.limiting);
    if (isLimiting && !limitingPick) {
      setFeedback({ type: 'error', title: 'Choose the limiting reagent', message: 'Select which reactant is limiting before checking your answer.' });
      return;
    }
    const value = parseAnswer(coeff, exp);
    if (Number.isNaN(value)) {
      setFeedback({ type: 'error', title: 'Enter a number', message: 'Type your numerical answer in the box (use ×10ˣ for standard form).' });
      return;
    }

    const nextAttempts = attempts + 1;
    setAttempts(nextAttempts);
    const result = checkValue(question, value);
    const limitingOk = !isLimiting || limitingPick === question.limiting.correct;

    if (result.status === 'correct' && limitingOk) {
      setSolved(true);
      setShowSolution(true);
      setStats((s) => ({ ...s, correct: s.correct + 1, streak: s.streak + 1 }));
      setFeedback({
        type: 'success',
        title: nextAttempts === 1 ? 'Correct, first time!' : 'Correct!',
        message: solutionRevealedEarly
          ? 'Well done. This one does not count towards mastery because the worked solution was opened first; try the next question unaided.'
          : 'Compare your working with the mark-scheme style solution below.',
      });
      if (!solutionRevealedEarly) onComplete?.(question.code);
      return;
    }

    setStats((s) => ({ ...s, streak: 0, trapsSpotted: s.trapsSpotted + (result.status === 'trap' ? 1 : 0) }));

    if (!limitingOk && result.status === 'correct') {
      setFeedback({
        type: 'error',
        title: 'Check your limiting reagent',
        message: 'Your number is right, but you picked the wrong limiting reagent. Divide the moles of each reactant by its coefficient: the smaller value is limiting.',
      });
      return;
    }

    const limitingNote = isLimiting && !limitingOk
      ? ' Also check your choice of limiting reagent: divide each amount in moles by its coefficient and compare.'
      : '';

    if (result.status === 'trap') {
      setFeedback({ type: 'trap', title: 'Examiner trap spotted', message: `${result.message}${limitingNote}` });
    } else {
      setFeedback({
        type: 'error',
        title: 'Not quite',
        message: `Check each stage: units converted to g (or dm³), Mᵣ values, the mole ratio, and the final unit (${question.unit}). Answers within 1.5% of the accepted value are marked correct.${limitingNote}${nextAttempts >= 2 ? ' You can open the worked solution if you are stuck.' : ''}`,
      });
    }
  };

  const revealSolution = () => {
    if (!solved) setSolutionRevealedEarly(true);
    setShowSolution(true);
  };

  if (!question) return null;

  const activeMode = MODES.find((m) => m.value === question.mode);
  const feedbackClass = {
    success: 'bg-emerald-50 text-emerald-900 border-emerald-200',
    trap: 'bg-amber-50 text-amber-950 border-amber-300',
    error: 'bg-rose-50 text-rose-900 border-rose-200',
  }[feedback.type] || '';

  return (
    <div className="applet-container space-y-5" style={{ textTransform: 'none' }}>
      <div className="applet-header !mb-0">Reacting Masses, Yield &amp; Atom Economy</div>

      <AdaptivePicker
        label="Choose Practice Mode"
        options={MODE_OPTIONS}
        value={isRandom ? 'random' : mode}
        onChange={handleModeChange}
        onRandom={handleRandom}
        isRandomActive={isRandom}
        randomLabel="Mixed 🎲"
        collapseBelow="md"
      />

      <div className="applet-workbench">
        {/* Left: question */}
        <div className="applet-workbench-sticky space-y-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
              <span className="text-[10px] font-black tracking-widest text-slate-400">
                {activeMode?.label}{question.scale === 'industrial' ? ' · Industrial scale' : ''}
              </span>
              <button
                type="button"
                onClick={handleCopyCode}
                title="Copy this question code to share or revisit it"
                className="text-xs font-mono font-bold px-2.5 py-1 min-h-[32px] rounded-full bg-blue-50 text-[#326fa0] border border-blue-200 hover:bg-blue-100 cursor-pointer"
              >
                {copied ? 'Copied ✓' : `Code ${question.code}`}
              </button>
            </div>

            <div className="w-full overflow-x-auto">
              <div className="inline-block min-w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono text-[13px] sm:text-sm font-bold text-slate-800 whitespace-normal break-words">
                {question.equation}
              </div>
            </div>

            <p className="text-sm sm:text-base text-slate-800 leading-relaxed">{question.text}</p>

            <div className="space-y-1.5">
              <span className="block text-[10px] font-black tracking-widest text-slate-400">Data</span>
              <div className="flex flex-wrap gap-1.5">
                {question.arValues.map(({ el }) => (
                  <span key={el} className="text-[11px] font-mono font-bold px-2 py-1 rounded-lg bg-slate-100 border border-slate-200 text-slate-700">
                    {el} = {arStr(el)}
                  </span>
                ))}
                {question.mode === 'gas' && (
                  <span className="text-[11px] font-mono font-bold px-2 py-1 rounded-lg bg-sky-50 border border-sky-200 text-sky-800">
                    Molar volume: {MOLAR_VOLUME.rtp.value.toFixed(1)} dm³ mol⁻¹ (RTP), {MOLAR_VOLUME.stp.value.toFixed(1)} dm³ mol⁻¹ (273 K, 1 atm)
                  </span>
                )}
              </div>
            </div>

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
                  <strong className="font-black text-amber-900">Method: </strong>
                  {HINTS[question.mode]}
                </div>
              )}
            </div>
          </div>

        </div>

        {/* Right: answer & feedback */}
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-sm space-y-4">
            {question.limiting && (
              <div className="space-y-2">
                <span className="text-[10px] font-black tracking-widest text-slate-400 block">Part (a): Which reactant is limiting?</span>
                <div className="flex flex-wrap gap-2">
                  {question.limiting.options.map((opt) => {
                    const selected = limitingPick === opt.f;
                    return (
                      <button
                        key={opt.f}
                        type="button"
                        disabled={solved}
                        onClick={() => setLimitingPick(opt.f)}
                        className={`min-h-[40px] px-4 py-2 rounded-xl border text-sm font-bold transition-colors cursor-pointer ${
                          selected ? 'bg-[#326fa0] border-[#326fa0] text-white' : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {opt.pretty} <span className={`text-xs font-medium ${selected ? 'text-blue-100' : 'text-slate-500'}`}>({opt.name})</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <span className="text-[10px] font-black tracking-widest text-slate-400 block">
              {question.limiting ? 'Part (b): Calculate' : 'Your answer'} (3 significant figures)
            </span>
            <div className="w-full flex flex-row items-center justify-center flex-wrap gap-2 px-3 sm:px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl">
              <ScientificInput
                value={coeff}
                exponent={exp}
                onValueChange={setCoeff}
                onExponentChange={setExp}
                label={question.label}
                status={feedback.type === 'success' ? 'success' : feedback.type ? 'error' : ''}
                className="!w-auto"
              />
              <span className="text-sm font-bold text-slate-500 select-none">{question.unit}</span>
            </div>

            <div className="button-group">
              <button type="button" className="btn btn-primary" onClick={checkAnswer} disabled={solved}>Check Answer</button>
              <button type="button" className="btn btn-secondary" onClick={revealSolution} disabled={showSolution}>Worked Solution</button>
              <button type="button" className="btn btn-secondary" onClick={handleNext}>Next Question &rarr;</button>
            </div>
          </div>

          {feedback.message && (
            <div className={`p-3.5 rounded-2xl border text-left ${feedbackClass}`}>
              <div className="text-sm font-black mb-1">
                {feedback.type === 'success' ? '✅ ' : feedback.type === 'trap' ? '⚠️ ' : '❌ '}{feedback.title}
              </div>
              <p className="text-xs sm:text-sm font-semibold leading-relaxed">{feedback.message}</p>
            </div>
          )}

          {showSolution && (
            <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-sm space-y-3 text-left">
              <span className="text-[10px] font-black tracking-widest text-slate-400 block">Worked Solution</span>
              <ol className="list-decimal pl-5 space-y-1.5 text-xs sm:text-sm text-slate-800 leading-relaxed">
                {question.steps.map((step, i) => (
                  <li key={i} className="break-words">{step}</li>
                ))}
              </ol>
              <div className="px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-sm font-black text-emerald-900">
                Answer: {question.final}
              </div>
              {question.traps.length > 0 && (
                <details className="text-xs text-slate-600">
                  <summary className="cursor-pointer font-bold text-slate-700 min-h-[32px] flex items-center">Common wrong answers examiners see on this question</summary>
                  <ul className="mt-1.5 space-y-1.5 pl-1">
                    {question.traps.slice(0, 6).map((t, i) => (
                      <li key={i} className="leading-relaxed">
                        <span className="font-mono font-bold text-slate-800">{sf(t.value)} {question.unit}</span>: {t.message}
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </div>
          )}

          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-slate-600">
              <span>Solved this session: {stats.correct}</span>
              <span>Streak: {stats.streak}</span>
              <span>Traps caught: {stats.trapsSpotted}</span>
            </div>
            <p className="text-[11px] text-slate-500 leading-relaxed">
              Every question is generated at random from {poolSize(question.mode)} reactions in this mode with fresh quantities and units, and recently seen reactions are held back. Share a code with a classmate or teacher to give them exactly the same question.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={codeInput}
                onChange={(e) => { setCodeInput(e.target.value); setCodeError(''); }}
                onKeyDown={(e) => { if (e.key === 'Enter') handleLoadCode(); }}
                placeholder="Enter a question code"
                aria-label="Question code"
                className="flex-1 min-w-0 px-3 py-2 min-h-[36px] text-xs font-mono font-bold border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-[#326fa0]"
              />
              <button
                type="button"
                onClick={handleLoadCode}
                className="px-3 py-2 min-h-[36px] text-xs font-black rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                Load
              </button>
            </div>
            {codeError && <p className="text-[11px] font-bold text-rose-700">{codeError}</p>}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ReactingMasses;
