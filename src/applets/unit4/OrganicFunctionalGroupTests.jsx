import React, { useCallback, useState } from 'react';
import { AdaptivePicker, StyledSelect } from '../../components/shared/AdaptivePicker';
import {
  AMBIGUOUS,
  COMPOUND_BY_ID,
  GROUP_TARGETS,
  INFERENCES,
  INFERENCE_ERRORS,
  MODES,
  OBSERVATION_ERRORS,
  QUESTION_BANK_SIZE,
  REAGENT_ERRORS,
  REAGENT_MENU,
  TESTS,
  generateQuestion,
  getResult,
  isPositive,
  mulberry32,
  randomSeed,
} from '../../data/questions/organicTestsData';

const SEEN_KEY = 'chempanion_fg_tests_seen_v1';
const SEEN_LIMIT = 250;

const KMNO4_OBSERVATIONS = {
  purple_colourless: 'Purple solution turns colourless',
  nochange: 'No change: solution stays purple',
  brown_ppt: 'Brown precipitate forms',
};

const REAGENT_LABEL = Object.fromEntries(REAGENT_MENU.map((r) => [r.value, r.label]));

// Mixes the set code and question number into a per-question seed.
const questionSeed = (setCode, n) => {
  let h = (setCode ^ 0x9e3779b9) >>> 0;
  h = Math.imul(h ^ (n + 0x85ebca6b), 0xc2b2ae35) >>> 0;
  return (h ^ (h >>> 13)) >>> 0;
};

// Deterministic shuffle so option order is stable for a given question.
const stableOrder = (keys, salt) => {
  const rng = mulberry32(salt);
  const out = [...keys];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};

const loadSeen = () => {
  try {
    const raw = localStorage.getItem(SEEN_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
};

const saveSeen = (arr) => {
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify(arr.slice(-SEEN_LIMIT)));
  } catch {
    // Storage may be unavailable (private mode); no-repeat tracking then lasts for this visit only.
  }
};

// Draws a question, avoiding keys seen this session and (for random sets) on earlier visits.
// A shared set code ignores earlier visits so every student gets the same sequence.
function drawQuestion(mode, setCode, n, customSet, sessionKeys) {
  const seen = new Set(sessionKeys);
  if (!customSet) loadSeen().forEach((k) => seen.add(k));
  const q = generateQuestion(mode, questionSeed(setCode, n), seen);
  if (q && !customSet) saveSeen([...loadSeen().filter((k) => k !== q.key), q.key]);
  return q;
}

const observationsFor = (reagent) => {
  if (reagent === 'kmno4') return KMNO4_OBSERVATIONS;
  if (reagent === 'iodoform_word') return TESTS.iodoform.observations;
  return TESTS[reagent]?.observations || {};
};

const inferenceOptionsFor = (reagent) => {
  if (reagent === 'kmno4') return ['cc', 'oxidisable', 'aldehyde', 'no_cc'];
  if (reagent === 'iodoform_word') return TESTS.iodoform.inferenceOptions;
  return TESTS[reagent]?.inferenceOptions || [];
};

const observationError = (testId, chosen, answer) =>
  OBSERVATION_ERRORS[`${testId}:${chosen}@${answer}`] || OBSERVATION_ERRORS[`${testId}:${chosen}`] || null;

const inferenceError = (testId, chosen) => INFERENCE_ERRORS[`${chosen}_${testId}`] || null;

const obsText = (testId, resultId) => TESTS[testId]?.observations[resultId] || '';

// ---------------------------------------------------------------------------
// Test-tube visual
// ---------------------------------------------------------------------------
const TUBE_STYLES = {
  'br2:decolour': { liquid: '#f8fafc' },
  'br2:decolour_ppt': { liquid: '#f8fafc', ppt: '#ffffff' },
  'br2:nochange': { liquid: '#f59e0b' },
  'cr2o7:green': { liquid: '#16a34a' },
  'cr2o7:orange': { liquid: '#f97316' },
  'dnph:ppt': { liquid: '#fdba74', ppt: '#ea580c' },
  'dnph:none': { liquid: '#fdba74' },
  'tollens:mirror': { liquid: '#e2e8f0', mirror: true },
  'tollens:none': { liquid: '#f8fafc' },
  'fehling:red': { liquid: '#60a5fa', ppt: '#b91c1c' },
  'fehling:blue': { liquid: '#2563eb' },
  'iodoform:yellowppt': { liquid: '#fef9c3', ppt: '#facc15' },
  'iodoform:none': { liquid: '#fef3c7' },
  'nahco3:fizz': { liquid: '#f8fafc', bubbles: true },
  'nahco3:none': { liquid: '#f8fafc' },
  'fecl3:purple': { liquid: '#7e22ce' },
  'fecl3:none': { liquid: '#fbbf24' },
  'agno3:white': { liquid: '#f8fafc', ppt: '#ffffff' },
  'agno3:cream': { liquid: '#f8fafc', ppt: '#fde68a' },
  'agno3:yellow': { liquid: '#f8fafc', ppt: '#facc15' },
  'agno3:none': { liquid: '#f8fafc' },
  'water:fumes': { liquid: '#f8fafc', fumes: true },
};

function TestTube({ testId, result, label }) {
  const style = TUBE_STYLES[`${testId}:${result}`] || { liquid: '#e0f2fe' };
  return (
    <div className="flex flex-col items-center gap-1 shrink-0">
      <svg viewBox="0 0 100 130" className="w-16 h-24" role="img" aria-label={label || 'Test tube'}>
        {style.fumes && (
          <g fill="#cbd5e1" opacity="0.8">
            <circle cx="42" cy="8" r="5" />
            <circle cx="55" cy="4" r="6" />
            <circle cx="62" cy="11" r="4" />
          </g>
        )}
        <path d="M34 55 L34 95 A16 16 0 0 0 66 95 L66 55 Z" fill={style.liquid} stroke="#cbd5e1" strokeWidth="1" />
        {style.ppt && (
          <path d="M35 90 L35 95 A15 15 0 0 0 65 95 L65 90 Z" fill={style.ppt} stroke="#94a3b8" strokeWidth="0.6" />
        )}
        {style.mirror && (
          <path d="M33 30 L33 95 A17 17 0 0 0 67 95 L67 30" fill="none" stroke="#94a3b8" strokeWidth="4" opacity="0.9" />
        )}
        {style.bubbles && (
          <g fill="none" stroke="#64748b" strokeWidth="1.2">
            <circle cx="44" cy="80" r="2.5" />
            <circle cx="55" cy="70" r="2" />
            <circle cx="50" cy="62" r="2.5" />
            <circle cx="58" cy="86" r="1.8" />
          </g>
        )}
        <path d="M32 15 L32 95 A18 18 0 0 0 68 95 L68 15" fill="none" stroke="#64748b" strokeWidth="3" />
        <ellipse cx="50" cy="15" rx="18" ry="4" fill="none" stroke="#64748b" strokeWidth="2.5" />
      </svg>
      {label && <span className="text-[10px] font-black text-slate-500">{label}</span>}
    </div>
  );
}

function CompoundCard({ compound, tag, hidden = false }) {
  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm space-y-1.5 min-w-0">
      {tag && <span className="text-[10px] font-black tracking-widest text-[#326fa0]">{tag}</span>}
      {hidden ? (
        <p className="text-sm font-black text-slate-800">Unknown organic compound</p>
      ) : (
        <>
          <p className="text-base font-black text-slate-800 break-words">{compound.name}</p>
          <p className="text-sm font-mono text-slate-700 break-words">{compound.formula}</p>
          <p className="text-xs text-slate-500">Molecular formula: <span className="font-mono">{compound.molFormula}</span></p>
        </>
      )}
    </div>
  );
}

function MarkRow({ ok, title, children }) {
  return (
    <li className="flex items-start gap-2">
      <span className="shrink-0">{ok ? '✅' : '❌'}</span>
      <div className="min-w-0 space-y-0.5">
        <p className="font-black">{title}</p>
        {children && <div className="text-xs font-medium leading-relaxed">{children}</div>}
      </div>
    </li>
  );
}

// ---------------------------------------------------------------------------
// Main applet
// ---------------------------------------------------------------------------
export default function OrganicFunctionalGroupTests({ onComplete }) {
  const [mode, setMode] = useState('mixed');
  const [setCode, setSetCode] = useState(() => randomSeed());
  const [customSet, setCustomSet] = useState(false);
  const [qNumber, setQNumber] = useState(1);
  const [sessionKeys, setSessionKeys] = useState([]);
  const [question, setQuestion] = useState(() => drawQuestion('mixed', setCode, 1, false, []));
  const [codeInput, setCodeInput] = useState('');
  const [answers, setAnswers] = useState({});
  const [result, setResult] = useState(null);
  const [showHint, setShowHint] = useState(false);
  const [score, setScore] = useState({ correct: 0, attempted: 0, streak: 0 });

  const qSalt = questionSeed(setCode, qNumber);

  const goTo = ({ nextMode = mode, code = setCode, n = qNumber + 1, custom = customSet, keys = sessionKeys } = {}) => {
    const baseKeys = question && code === setCode ? [...keys, question.key] : keys;
    const q = drawQuestion(nextMode, code, n, custom, baseKeys);
    setAnswers({});
    setResult(null);
    setShowHint(false);
    setMode(nextMode);
    setSetCode(code);
    setCustomSet(custom);
    setQNumber(n);
    setSessionKeys(baseKeys);
    setQuestion(q);
  };

  const nextQuestion = () => goTo();
  const changeMode = (val) => goTo({ nextMode: val });
  const newRandomSet = () => goTo({ code: randomSeed(), n: 1, custom: false, keys: [] });

  const loadSetCode = (e) => {
    e.preventDefault();
    const code = Number.parseInt(codeInput.replace(/\D/g, ''), 10);
    if (!Number.isFinite(code) || code <= 0) return;
    setCodeInput('');
    goTo({ code, n: 1, custom: true, keys: [] });
  };

  const setAnswer = useCallback((field, value) => {
    setResult(null);
    setAnswers((prev) => {
      const next = { ...prev, [field]: value };
      if (field === 'reagent') {
        delete next.observation;
        delete next.inference;
        delete next.obsA;
        delete next.obsB;
      }
      return next;
    });
  }, []);

  if (!question) {
    return (
      <div className="applet-container">
        <p className="text-sm text-slate-600">Could not build a question. Press Next question to try again.</p>
        <button type="button" className="btn btn-primary" onClick={nextQuestion}>Next question</button>
      </div>
    );
  }

  const compound = question.compoundId ? COMPOUND_BY_ID[question.compoundId] : null;

  // -------------------------------------------------------------------------
  // Marking
  // -------------------------------------------------------------------------
  const mark = () => {
    let marks = [];
    let summary = '';
    if (question.mode === 'observe') {
      const { testId, answer } = question;
      const chosen = answers.observation;
      if (!chosen) return setResult({ incomplete: 'Choose an observation first.' });
      const ok = chosen === answer;
      marks = [{
        ok,
        title: ok ? 'Observation correct' : 'Observation incorrect',
        detail: ok
          ? `Inference: ${INFERENCES[TESTS[testId].inferences[answer]]}.`
          : (
            <>
              {observationError(testId, chosen, answer) && <p>{observationError(testId, chosen, answer)}</p>}
              <p>Correct observation: <strong>{obsText(testId, answer)}</strong>. Inference: {INFERENCES[TESTS[testId].inferences[answer]]}.</p>
            </>
          ),
      }];
    }

    if (question.mode === 'infer') {
      const { testId, answer } = question;
      const chosen = answers.inference;
      if (!chosen) return setResult({ incomplete: 'Choose an inference first.' });
      const ok = chosen === answer;
      marks = [{
        ok,
        title: ok ? 'Inference correct' : 'Inference incorrect',
        detail: (
          <>
            {!ok && inferenceError(testId, chosen) && <p>{inferenceError(testId, chosen)}</p>}
            {!ok && <p>Correct inference: <strong>{INFERENCES[answer]}</strong>.</p>}
            <p>The unknown was <strong>{compound.name}</strong> ({compound.formula}).</p>
          </>
        ),
      }];
    }

    if (question.mode === 'exam') {
      const { reagent, observation, inference } = answers;
      if (!reagent || !observation || !inference) return setResult({ incomplete: 'Choose a reagent, an observation and an inference.' });
      const target = GROUP_TARGETS[question.group];
      const realTest = Boolean(TESTS[reagent]);
      const res = realTest ? getResult(compound, reagent) : null;
      const reagentOk = target.tests.includes(reagent) && isPositive(reagent, res);
      let reagentDetail = null;
      if (REAGENT_ERRORS[reagent]) reagentDetail = REAGENT_ERRORS[reagent];
      else if (!reagentOk && realTest && res !== AMBIGUOUS && isPositive(reagent, res)) {
        reagentDetail = `${compound.name} does react with this reagent, but it shows a different functional group, not ${target.label}.`;
      } else if (!reagentOk && realTest && res !== AMBIGUOUS) {
        reagentDetail = `${compound.name} gives a negative result with this reagent (${obsText(reagent, res).toLowerCase()}), so it cannot show ${target.label}.`;
      } else if (!reagentOk) {
        reagentDetail = 'This is not a reliable test for this compound.';
      }
      // Observation: credited if it is what this compound would actually show with the reagent chosen.
      // Naming "iodoform" still allows the observation mark if the right result is given (examiner report).
      const effective = reagent === 'iodoform_word' ? 'iodoform' : reagent;
      const effRes = TESTS[effective] ? getResult(compound, effective) : null;
      const obsOk = effRes && effRes !== AMBIGUOUS && isPositive(effective, effRes) && observation === effRes;
      const infOk = reagentOk && inference === TESTS[reagent].inferences[res];
      const model = target.tests
        .filter((t) => isPositive(t, getResult(compound, t)))
        .map((t) => `${TESTS[t].reagent}: ${obsText(t, getResult(compound, t)).toLowerCase()}; so ${INFERENCES[TESTS[t].inferences[getResult(compound, t)]].charAt(0).toLowerCase()}${INFERENCES[TESTS[t].inferences[getResult(compound, t)]].slice(1)}.`);
      marks = [
        { ok: reagentOk, title: `Reagent: ${REAGENT_LABEL[reagent]}`, detail: reagentOk ? null : reagentDetail },
        {
          ok: obsOk,
          title: `Observation: ${observationsFor(reagent)[observation]}`,
          detail: obsOk ? null : (
            effective && TESTS[effective] && effRes && effRes !== AMBIGUOUS
              ? observationError(effective, observation, effRes) || `With this reagent ${compound.name} would give: ${obsText(effective, effRes).toLowerCase()}.`
              : 'No credit for the observation without a valid reagent.'
          ),
        },
        {
          ok: infOk,
          title: `Inference: ${INFERENCES[inference]}`,
          detail: infOk ? null : (
            inferenceError(effective, inference)
            || (reagentOk ? `Correct inference: ${INFERENCES[TESTS[reagent].inferences[res]]}.` : `The inference must state that ${compound.name} contains ${target.label}.`)
          ),
        },
      ];
      summary = model.length ? `Model answer: ${model.join(' Or: ')}` : '';
    }

    if (question.mode === 'distinguish') {
      const { reagent, obsA, obsB } = answers;
      if (!reagent || !obsA || !obsB) return setResult({ incomplete: 'Choose a reagent and an observation for each compound.' });
      const [a, b] = question.compoundIds.map((id) => COMPOUND_BY_ID[id]);
      const reagentOk = question.validTests.includes(reagent);
      const effective = reagent === 'iodoform_word' ? 'iodoform' : reagent;
      const ra = TESTS[effective] ? getResult(a, effective) : AMBIGUOUS;
      const rb = TESTS[effective] ? getResult(b, effective) : AMBIGUOUS;
      let reagentDetail = REAGENT_ERRORS[reagent] || null;
      if (!reagentOk && !reagentDetail) {
        if (ra !== AMBIGUOUS && ra === rb) reagentDetail = `Both compounds give the same result (${obsText(effective, ra).toLowerCase()}), so this does not tell them apart.`;
        else reagentDetail = 'This is not a reliable test for one of these compounds, so it would not be credited.';
      }
      const okA = ra !== AMBIGUOUS && obsA === ra;
      const okB = rb !== AMBIGUOUS && obsB === rb;
      marks = [
        { ok: reagentOk, title: `Reagent: ${REAGENT_LABEL[reagent]}`, detail: reagentOk ? null : reagentDetail },
        {
          ok: okA,
          title: `${a.name}: ${observationsFor(reagent)[obsA]}`,
          detail: okA ? null : (ra !== AMBIGUOUS ? observationError(effective, obsA, ra) || `Expected: ${obsText(effective, ra)}.` : 'No reliable observation for this compound with that reagent.'),
        },
        {
          ok: okB,
          title: `${b.name}: ${observationsFor(reagent)[obsB]}`,
          detail: okB ? null : (rb !== AMBIGUOUS ? observationError(effective, obsB, rb) || `Expected: ${obsText(effective, rb)}.` : 'No reliable observation for this compound with that reagent.'),
        },
      ];
      summary = `Tests that work for this pair: ${question.validTests.map((t) => TESTS[t].short).join(', ')}.`;
    }

    if (question.mode === 'unknown') {
      const chosen = answers.candidate;
      if (!chosen) return setResult({ incomplete: 'Choose the compound first.' });
      const ok = chosen === compound.id;
      const picked = COMPOUND_BY_ID[chosen];
      const clash = question.tests.find((t) => getResult(picked, t) !== getResult(compound, t));
      marks = [{
        ok,
        title: ok ? `Correct: ${compound.name}` : `Not ${picked.name}`,
        detail: (
          <>
            {!ok && clash && (
              <p>
                {picked.name} would give “{getResult(picked, clash) === AMBIGUOUS ? 'an unreliable result' : obsText(clash, getResult(picked, clash)).toLowerCase()}” with {TESTS[clash].short}, but the unknown gave “{obsText(clash, getResult(compound, clash)).toLowerCase()}”.
              </p>
            )}
            <ul className="list-disc pl-5 space-y-0.5">
              {question.tests.map((t) => (
                <li key={t}>{TESTS[t].short}: {INFERENCES[TESTS[t].inferences[getResult(compound, t)]]}</li>
              ))}
            </ul>
            {!ok && <p>The unknown was <strong>{compound.name}</strong> ({compound.formula}).</p>}
          </>
        ),
      }];
    }

    const allOk = marks.every((m) => m.ok);
    setResult({ marks, allOk, summary });
    setScore((s) => ({ correct: s.correct + (allOk ? 1 : 0), attempted: s.attempted + 1, streak: allOk ? s.streak + 1 : 0 }));
    if (allOk) onComplete?.(question.key);
    return undefined;
  };

  // -------------------------------------------------------------------------
  // Prompt and form per mode
  // -------------------------------------------------------------------------
  const reagentOptions = (question.reagentOptions || []).map((v) => ({ value: v, label: REAGENT_LABEL[v] }));
  const obsOptionsFor = (reagent, salt) => stableOrder(Object.keys(observationsFor(reagent)), salt)
    .map((k) => ({ value: k, label: observationsFor(reagent)[k] }));

  let prompt = null;
  let form = null;
  let leftPanel = null;

  if (question.mode === 'observe') {
    const { testId } = question;
    prompt = <>A few drops of <strong>{compound.name}</strong> are tested with <strong>{TESTS[testId].reagent.toLowerCase()}</strong>. What would you observe?</>;
    leftPanel = (
      <>
        <CompoundCard compound={compound} tag="Compound" />
        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 flex items-center gap-4">
          <TestTube testId={testId} result={result ? question.answer : null} label={result ? 'Result' : 'Before'} />
          <p className="text-xs font-bold text-slate-600">Reagent: {TESTS[testId].reagent}</p>
        </div>
      </>
    );
    form = (
      <StyledSelect
        options={question.options.map((k) => ({ value: k, label: TESTS[testId].observations[k] }))}
        value={answers.observation || ''}
        onChange={(v) => setAnswer('observation', v)}
        placeholder="Choose the observation"
        ariaLabel="Observation"
      />
    );
  }

  if (question.mode === 'infer') {
    const { testId, result: res } = question;
    prompt = <>An unknown organic compound is tested with <strong>{TESTS[testId].reagent.toLowerCase()}</strong>. Observation: <strong>{obsText(testId, res).toLowerCase()}</strong>. What can you infer?</>;
    leftPanel = (
      <>
        <CompoundCard compound={compound} tag="Sample" hidden={!result} />
        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 flex items-center gap-4">
          <TestTube testId={testId} result={res} label="Observed" />
          <div className="text-xs text-slate-700 space-y-1 min-w-0">
            <p><strong>Reagent:</strong> {TESTS[testId].reagent}</p>
            <p><strong>Observation:</strong> {obsText(testId, res)}</p>
          </div>
        </div>
      </>
    );
    form = (
      <StyledSelect
        options={question.options.map((k) => ({ value: k, label: INFERENCES[k] }))}
        value={answers.inference || ''}
        onChange={(v) => setAnswer('inference', v)}
        placeholder="Choose the inference"
        ariaLabel="Inference"
      />
    );
  }

  if (question.mode === 'exam') {
    const target = GROUP_TARGETS[question.group];
    prompt = <>Describe a chemical test to show that <strong>{compound.name}</strong> contains <strong>{target.label}</strong>. Give the reagent(s), the observation and the inference.</>;
    leftPanel = <CompoundCard compound={compound} tag="Compound" />;
    form = (
      <div className="space-y-3">
        <div>
          <label className="block text-xs font-bold text-slate-600 mb-1.5">Reagent(s)</label>
          <StyledSelect options={reagentOptions} value={answers.reagent || ''} onChange={(v) => setAnswer('reagent', v)} placeholder="Choose a reagent" ariaLabel="Reagent" />
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-600 mb-1.5">Observation</label>
          <StyledSelect
            options={answers.reagent ? obsOptionsFor(answers.reagent, qSalt) : []}
            value={answers.observation || ''}
            onChange={(v) => setAnswer('observation', v)}
            placeholder={answers.reagent ? 'Choose the observation' : 'Choose a reagent first'}
            disabled={!answers.reagent}
            ariaLabel="Observation"
          />
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-600 mb-1.5">Inference</label>
          <StyledSelect
            options={answers.reagent ? stableOrder(inferenceOptionsFor(answers.reagent), qSalt + 1).map((k) => ({ value: k, label: INFERENCES[k] })) : []}
            value={answers.inference || ''}
            onChange={(v) => setAnswer('inference', v)}
            placeholder={answers.reagent ? 'Choose the inference' : 'Choose a reagent first'}
            disabled={!answers.reagent}
            ariaLabel="Inference"
          />
        </div>
      </div>
    );
  }

  if (question.mode === 'distinguish') {
    const [a, b] = question.compoundIds.map((id) => COMPOUND_BY_ID[id]);
    prompt = <>Compounds A and B are isomers ({a.molFormula}). Give a chemical test that would distinguish between them, stating what you would see for each.</>;
    leftPanel = (
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-1 lg:grid-cols-2 gap-3">
        <CompoundCard compound={a} tag="Compound A" />
        <CompoundCard compound={b} tag="Compound B" />
      </div>
    );
    const obsOpts = answers.reagent ? obsOptionsFor(answers.reagent, qSalt) : [];
    form = (
      <div className="space-y-3">
        <div>
          <label className="block text-xs font-bold text-slate-600 mb-1.5">Reagent(s)</label>
          <StyledSelect options={reagentOptions} value={answers.reagent || ''} onChange={(v) => setAnswer('reagent', v)} placeholder="Choose a reagent" ariaLabel="Reagent" />
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-600 mb-1.5">Observation with A ({a.name})</label>
          <StyledSelect options={obsOpts} value={answers.obsA || ''} onChange={(v) => setAnswer('obsA', v)} placeholder={answers.reagent ? 'Choose the observation' : 'Choose a reagent first'} disabled={!answers.reagent} ariaLabel="Observation with A" />
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-600 mb-1.5">Observation with B ({b.name})</label>
          <StyledSelect options={obsOpts} value={answers.obsB || ''} onChange={(v) => setAnswer('obsB', v)} placeholder={answers.reagent ? 'Choose the observation' : 'Choose a reagent first'} disabled={!answers.reagent} ariaLabel="Observation with B" />
        </div>
      </div>
    );
  }

  if (question.mode === 'unknown') {
    prompt = <>An unknown organic compound gave the results shown. Which of the four compounds is it?</>;
    leftPanel = (
      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm space-y-2">
        <span className="text-[10px] font-black tracking-widest text-slate-400 block">Test results for the unknown</span>
        {question.tests.map((t) => {
          const r = getResult(compound, t);
          return (
            <div key={t} className="flex items-center gap-3 p-2 rounded-xl border border-slate-100 bg-slate-50/70">
              <TestTube testId={t} result={r} />
              <div className="text-xs text-slate-700 min-w-0">
                <p className="font-black text-slate-600 break-words">{TESTS[t].reagent}</p>
                <p className="break-words">{obsText(t, r)}</p>
              </div>
            </div>
          );
        })}
      </div>
    );
    form = (
      <StyledSelect
        options={question.options.map((id) => ({ value: id, label: `${COMPOUND_BY_ID[id].name}: ${COMPOUND_BY_ID[id].formula}` }))}
        value={answers.candidate || ''}
        onChange={(v) => setAnswer('candidate', v)}
        placeholder="Choose the compound"
        ariaLabel="Unknown compound"
      />
    );
  }

  const hintText = {
    observe: 'List the functional groups in the structure first. Then ask: which of those groups does this reagent react with? If none, the observation is the “no change” option for that reagent. Always give the full colour change (start and end colour) and say “precipitate” when a solid forms.',
    infer: 'Infer the functional group in the organic compound, not the ion or the product formed. Only claim what the test shows: a negative test rules a group out but does not prove a different one.',
    exam: 'Name reagents, not products (the product of the triiodomethane test is not a reagent). Write the full colour change, say whether you see a precipitate or a solution, and finish with the functional group the result shows.',
    distinguish: 'Find a functional group that one isomer has and the other does not. Then choose the WJEC test for that group and predict the result for each compound, including the “no change” one.',
    unknown: 'Work through each test and write down what it rules in or out. Positive tests tell you which groups are present; negative tests remove candidates that have that group.',
  }[question.mode];

  const modeLabel = MODES.find((m) => m.value === question.mode)?.label;

  return (
    <div className="applet-container space-y-5" style={{ textTransform: 'none' }}>
      <div className="applet-header !mb-0">Organic Functional-Group Tests</div>

      <div className="max-w-3xl mx-auto space-y-2">
        <AdaptivePicker
          options={[{ value: 'mixed', label: 'Mixed' }, ...MODES]}
          value={mode}
          onChange={changeMode}
          onRandom={() => changeMode('mixed')}
          isRandomActive={mode === 'mixed'}
          randomLabel="🎲 Mixed"
          collapseBelow="lg"
        />
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11px] font-bold text-slate-500">
          <span>{QUESTION_BANK_SIZE.compounds} compounds · {QUESTION_BANK_SIZE.observe} compound–test pairs · {QUESTION_BANK_SIZE.distinguish} isomer pairs</span>
          <span>Score {score.correct}/{score.attempted} · streak {score.streak}</span>
        </div>
      </div>

      <div className="applet-workbench">
        <div className="applet-workbench-sticky space-y-4">
          {leftPanel}
          <form onSubmit={loadSetCode} className="bg-slate-50 border border-slate-200 rounded-2xl p-3 flex flex-wrap items-center gap-2 text-xs">
            <span className="font-bold text-slate-600">
              Set code <span className="font-mono text-slate-800">{setCode}</span> · Q{qNumber}
              {customSet && <span className="ml-1 text-[#326fa0]">(shared set)</span>}
            </span>
            <input
              type="text"
              inputMode="numeric"
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value)}
              placeholder="Enter a set code"
              aria-label="Set code"
              className="flex-1 min-w-[7rem] min-h-[36px] px-2.5 py-1.5 border border-slate-200 rounded-xl bg-white font-mono"
            />
            <button type="submit" className="min-h-[36px] px-3 py-1.5 bg-white border border-slate-200 rounded-xl font-black text-[#326fa0] hover:border-[#326fa0] cursor-pointer">Load</button>
            <button type="button" onClick={newRandomSet} className="min-h-[36px] px-3 py-1.5 bg-white border border-slate-200 rounded-xl font-black text-slate-600 hover:border-[#326fa0] cursor-pointer">New set</button>
          </form>
        </div>

        <div className="space-y-4">
          <form
            onSubmit={(e) => { e.preventDefault(); mark(); }}
            className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-sm space-y-4"
          >
            <div className="border-b border-slate-100 pb-3 space-y-1">
              <span className="text-[10px] font-black tracking-widest text-[#326fa0]">{modeLabel}</span>
              <p className="text-sm font-bold text-slate-800 leading-relaxed">{prompt}</p>
            </div>
            {form}
            <div className="button-group pt-1">
              <button type="submit" className="btn btn-primary">Check answer</button>
              <button type="button" onClick={nextQuestion} className="btn btn-secondary">Next question &rarr;</button>
            </div>
          </form>

          <div>
            <button
              type="button"
              onClick={() => setShowHint((p) => !p)}
              className="min-h-[40px] px-3.5 py-2 text-xs font-black bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-xl transition-colors cursor-pointer"
            >
              💡 {showHint ? 'Hide Hint' : 'Need a Hint?'}
            </button>
            {showHint && (
              <div className="mt-2 p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-xs font-medium text-amber-950 leading-relaxed">
                {hintText}
              </div>
            )}
          </div>

          {result?.incomplete && (
            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-600">{result.incomplete}</div>
          )}

          {result?.marks && (
            <div className={`p-4 sm:p-5 rounded-2xl border space-y-3 ${result.allOk ? 'bg-emerald-50/90 border-emerald-300 text-emerald-950' : 'bg-rose-50/90 border-rose-300 text-rose-950'}`}>
              <h4 className="text-sm font-black">
                {result.allOk ? 'Correct!' : `${result.marks.filter((m) => m.ok).length}/${result.marks.length} marks`}
              </h4>
              <ul className="space-y-2 text-sm">
                {result.marks.map((m, i) => (
                  <MarkRow key={i} ok={m.ok} title={m.title}>{m.detail}</MarkRow>
                ))}
              </ul>
              {result.summary && <p className="text-xs font-medium leading-relaxed border-t border-black/10 pt-2">{result.summary}</p>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export { OrganicFunctionalGroupTests };
