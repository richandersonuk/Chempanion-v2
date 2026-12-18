import './App.css';
import React, { useState, useEffect, useTransition, useRef, Suspense } from 'react';
import { Logo, HeaderBrand } from './components/shared/Branding';
import DataBooklet from './components/shared/DataBooklet';
import ScientificCalculator from './components/shared/ScientificCalculator';
import ErrorBoundary from './components/shared/ErrorBoundary';
import { howToGuides } from './data/howToGuides';
import { SORTED_APPLETS, MAIN_UNITS, WJEC_UNIT_TITLES, belongsToUnitSection } from './data/appletRegistry';
import { useProgress } from './hooks/useProgress';

const MiniNetworkMoleculeIcon = () => (
  <span
    className="relative w-6 h-6 rounded-full bg-slate-900 border border-sky-300/50 shadow-inner flex items-center justify-center shrink-0 overflow-visible transition-transform duration-300 group-hover:scale-110"
    aria-hidden="true"
  >
    <svg
      viewBox="0 0 36 36"
      className="w-5 h-5 animate-[spin_26s_linear_infinite]"
      aria-hidden="true"
    >
      <g stroke="rgba(186,230,253,0.75)" strokeWidth="1.4" strokeLinecap="round">
        <line x1="18" y1="18" x2="18" y2="7.5" />
        <line x1="18" y1="18" x2="28" y2="14.8" />
        <line x1="18" y1="18" x2="24.2" y2="26.5" />
        <line x1="18" y1="18" x2="11.8" y2="26.5" />
        <line x1="18" y1="18" x2="8" y2="14.8" />
      </g>
      <circle cx="18" cy="7.5" r="3" fill="#326fa0" stroke="#e0f2fe" strokeWidth="0.6" />
      <circle cx="28" cy="14.8" r="3" fill="#0d9488" stroke="#e0f2fe" strokeWidth="0.6" />
      <circle cx="24.2" cy="26.5" r="3" fill="#7c3aed" stroke="#e0f2fe" strokeWidth="0.6" />
      <circle cx="11.8" cy="26.5" r="3" fill="#d97706" stroke="#e0f2fe" strokeWidth="0.6" />
      <circle cx="8" cy="14.8" r="3" fill="#059669" stroke="#e0f2fe" strokeWidth="0.6" />
      <circle cx="18" cy="18" r="3.6" fill="#93c5fd" stroke="#ffffff" strokeWidth="0.7" />
    </svg>
  </span>
);

// Resolve initial applet ID from URL (?applet=<id> or #<id>)
const getAppletFromLocation = () => {
  if (typeof window === 'undefined') return 'dashboard';
  const params = new URLSearchParams(window.location.search);
  const queryApplet = params.get('applet');
  if (queryApplet && SORTED_APPLETS.some(a => a.id === queryApplet && !a.isExternal)) {
    return queryApplet;
  }
  const hashApplet = window.location.hash.replace(/^#/, '');
  if (hashApplet && SORTED_APPLETS.some(a => a.id === hashApplet && !a.isExternal)) {
    return hashApplet;
  }
  return 'dashboard';
};

// --- PLATFORM UPDATES ---
// Rik (Dec 2026): list the four most recent applets (replace, don't append).
// At most MAX_NAMED_UPDATES are named; any more are summarised as ", and more."
const SITE_URL = 'https://chempanion.uk';
// Ids not yet in the registry are skipped, so sibling applets can be listed before they merge.
// Most recent first: Photochlorination lab (external), then gap applets #10, #9 and #8 (Dec 2026).
const LATEST_UPDATE_IDS = ['photochlorination-lab', 'ram-isotopes', 'rates-graphs', 'photon-spectra'];
const MAX_NAMED_UPDATES = 4;

const LatestUpdatesText = ({ onNavigate }) => {
  const items = LATEST_UPDATE_IDS
    .map((id) => SORTED_APPLETS.find((a) => a.id === id))
    .filter(Boolean);
  const shown = items.slice(0, MAX_NAMED_UPDATES);
  const more = items.length > MAX_NAMED_UPDATES;
  return (
    <>
      Latest Updates: Added{' '}
      {shown.map((a, i) => (
        <React.Fragment key={a.id}>
          {i > 0 && (i === shown.length - 1 && !more ? ' and ' : ', ')}
          <a
            href={a.isExternal ? a.url : `${SITE_URL}/?applet=${a.id}`}
            {...(a.isExternal
              ? { target: '_blank', rel: 'noopener noreferrer' }
              : { onClick: (e) => { e.preventDefault(); onNavigate(a.id); } })}
            className="font-black text-[#326fa0] underline decoration-[#326fa0]/40 underline-offset-2 hover:decoration-[#326fa0]"
          >
            {a.label}
          </a>
        </React.Fragment>
      ))}
      {more ? ', and more.' : ' randomised practice.'}
    </>
  );
};

// --- WJEC HOW-TO & EXAM METHOD GUIDE MODAL ---
const GUIDE_TABS = [
  { id: 'applet', label: '🕹️ Applet Guide' },
  { id: 'exam', label: '📐 Exam Method' },
  { id: 'example', label: '📝 Worked Example' },
  { id: 'pitfalls', label: '⚠️ Examiner Pitfalls' },
];

const HowToGuideModal = ({ isOpen, onClose, appletId, onOpenDataBooklet, onOpenCalculator }) => {
  const [activeTab, setActiveTab] = useState('applet');

  useEffect(() => {
    setActiveTab('applet');
  }, [isOpen, appletId]);

  if (!isOpen) return null;
  const currentGuide = howToGuides[appletId];
  if (!currentGuide) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-sm transition-all animate-fade-in"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-[95vw] max-w-3xl overflow-hidden flex flex-col max-h-[88vh] animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-amber-500 to-amber-600 p-4 sm:p-5 flex items-start justify-between gap-3 text-white shrink-0">
          <div className="flex items-start gap-3 min-w-0">
            <span className="text-2xl shrink-0 mt-0.5">💡</span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 mb-0.5">
                <span className="text-[10px] font-black tracking-widest bg-white/20 px-2 py-0.5 rounded-full">
                  {currentGuide.unit}
                </span>
                <span className="text-[10px] font-black tracking-wider opacity-90">
                  Applet &amp; WJEC Exam Guide
                </span>
              </div>
              <h3 className="font-black text-base sm:text-lg leading-tight truncate">
                {currentGuide.title}
              </h3>
              <p className="text-xs text-amber-50 font-medium mt-1 leading-snug">
                {currentGuide.summary}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close guide"
            className="w-10 h-10 shrink-0 flex items-center justify-center bg-black/15 hover:bg-black/25 rounded-full font-black text-lg transition-colors cursor-pointer"
          >
            &times;
          </button>
        </div>

        {/* Tab Strip */}
        <div className="bg-slate-50 border-b border-slate-200 px-3 sm:px-5 pt-2.5 pb-2 sm:pb-0 grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-1.5 shrink-0">
          {GUIDE_TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[38px] px-3 py-2 rounded-xl sm:rounded-b-none sm:rounded-t-xl text-xs font-extrabold whitespace-nowrap border sm:border-b-0 transition-all cursor-pointer text-center ${
                  isActive
                    ? 'bg-white text-slate-900 border-slate-200 shadow-xs sm:shadow-[0_1px_0_0_white]'
                    : 'bg-transparent text-slate-500 border-transparent hover:text-slate-800 hover:bg-slate-100/70'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Active Tab Content */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-4 text-left text-xs sm:text-sm text-slate-700 leading-relaxed flex-1">
          {activeTab === 'applet' && (
            <div className="space-y-3">
              <div className="text-[11px] font-black tracking-widest text-amber-600">
                Using the Interactive Applet
              </div>
              <ol className="space-y-2.5">
                {currentGuide.appletSteps.map((step, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-3 bg-amber-50/50 border border-amber-100 rounded-2xl p-3.5"
                  >
                    <span className="w-6 h-6 rounded-full bg-amber-500 text-white font-black text-xs flex items-center justify-center shrink-0 mt-0.5">
                      {idx + 1}
                    </span>
                    <div className="text-slate-700 font-medium [&_code]:bg-amber-100/80 [&_code]:text-amber-950 [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:rounded [&_code]:font-mono [&_code]:text-[11px]">
                      {step}
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          )}

          {activeTab === 'exam' && (
            <div className="space-y-4">
              <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4 space-y-2">
                <div className="text-[11px] font-black tracking-widest text-blue-600">
                  Key Equations &amp; Core Rules
                </div>
                <div className="space-y-1.5">
                  {currentGuide.examMethod.formulas.map((formula, idx) => (
                    <div
                      key={idx}
                      className="font-mono text-xs sm:text-[13px] font-bold text-blue-950 bg-white/85 border border-blue-100 rounded-xl px-3 py-2"
                    >
                      {formula}
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-2.5">
                <div className="text-[11px] font-black tracking-widest text-slate-500">
                  Step-by-Step WJEC Exam Strategy
                </div>
                <ol className="space-y-2">
                  {currentGuide.examMethod.steps.map((step, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-3 bg-slate-50 border border-slate-200/80 rounded-2xl p-3.5"
                    >
                      <span className="w-6 h-6 rounded-lg bg-[#326fa0] text-white font-black text-xs flex items-center justify-center shrink-0 mt-0.5">
                        {idx + 1}
                      </span>
                      <span className="font-medium text-slate-700">{step}</span>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          )}

          {activeTab === 'example' && (
            <div className="space-y-4">
              <div className="bg-indigo-50 border border-indigo-200 rounded-2xl p-4">
                <div className="text-[11px] font-black tracking-widest text-indigo-600 mb-1.5">
                  Representative Exam Question
                </div>
                <p className="font-bold text-indigo-950 text-xs sm:text-sm leading-relaxed">
                  {currentGuide.workedExample.question}
                </p>
              </div>

              <div className="space-y-2">
                <div className="text-[11px] font-black tracking-widest text-slate-500">
                  Method &amp; Full ECF Working
                </div>
                <ol className="space-y-2">
                  {currentGuide.workedExample.steps.map((step, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-3 bg-slate-50 border border-slate-200/80 rounded-2xl p-3.5"
                    >
                      <span className="px-2 py-0.5 rounded-md bg-slate-200 text-slate-700 font-black text-[11px] shrink-0 mt-0.5">
                        Step {idx + 1}
                      </span>
                      <span className="font-medium text-slate-700">{step}</span>
                    </li>
                  ))}
                </ol>
              </div>

              <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span className="text-[11px] font-black tracking-widest text-emerald-700">
                  Final Mark-Scheme Answer
                </span>
                <span className="font-mono font-black text-sm text-emerald-950 bg-white px-3 py-1.5 rounded-xl border border-emerald-200">
                  {currentGuide.workedExample.answer}
                </span>
              </div>
            </div>
          )}

          {activeTab === 'pitfalls' && (
            <div className="space-y-4">
              <div className="space-y-2">
                <div className="text-[11px] font-black tracking-widest text-rose-600">
                  Common Examiner Pitfalls
                </div>
                <ul className="space-y-2">
                  {currentGuide.examinerTips.pitfalls.map((pitfall, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2.5 bg-rose-50 border border-rose-200/80 rounded-2xl p-3.5 text-rose-950 font-semibold"
                    >
                      <span className="text-rose-600 shrink-0 mt-0.5">✕</span>
                      <span>{pitfall}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-4 space-y-2">
                <div className="text-[11px] font-black tracking-widest text-emerald-700">
                  Quick Mark-Scheme Checklist
                </div>
                <ul className="space-y-1.5">
                  {currentGuide.examinerTips.checklist.map((item, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2.5 text-emerald-950 font-semibold text-xs sm:text-sm"
                    >
                      <span className="text-emerald-600 font-black shrink-0">✓</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="bg-slate-50 px-5 sm:px-6 py-3.5 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            {onOpenDataBooklet && (
              <button
                type="button"
                onClick={onOpenDataBooklet}
                className="px-3.5 py-2 bg-white hover:bg-blue-50 text-[#326fa0] border border-slate-200 hover:border-blue-300 font-black text-xs tracking-wider rounded-xl shadow-xs transition-colors cursor-pointer"
              >
                📚 Data Booklet
              </button>
            )}
            {onOpenCalculator && (
              <button
                type="button"
                onClick={onOpenCalculator}
                className="px-3.5 py-2 bg-white hover:bg-emerald-50 text-emerald-700 border border-slate-200 hover:border-emerald-300 font-black text-xs tracking-wider rounded-xl shadow-xs transition-colors cursor-pointer"
              >
                🧮 Calculator
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 bg-slate-800 hover:bg-slate-900 text-white font-black text-xs tracking-wider rounded-xl shadow-sm transition-colors cursor-pointer"
          >
            Got It ✓
          </button>
        </div>
      </div>
    </div>
  );
};

export default function App() {
  const [currentApplet, setCurrentApplet] = useState(getAppletFromLocation);
  const [isDataBookletOpen, setIsDataBookletOpen] = useState(false);
  const [isCalculatorOpen, setIsCalculatorOpen] = useState(false);
  const [topFloatingTool, setTopFloatingTool] = useState('calculator');
  const [isHowToGuideOpen, setIsHowToGuideOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [quickJumpOpen, setQuickJumpOpen] = useState(false);
  const [mobileUpdatesOpen, setMobileUpdatesOpen] = useState(false);
  const quickJumpRef = useRef(null);
  const [isPending, startTransition] = useTransition();
  const { progress, recordSuccess } = useProgress();

  const [categoryStates, setCategoryStates] = useState(() => {
    const defaults = { 'Unit 1': true, 'Unit 2': true, 'Unit 3': true, 'Unit 4': true, 'Synoptic': true };
    const saved = localStorage.getItem('wjec_companion_collapsed_units');
    if (saved) {
      try { return { ...defaults, ...JSON.parse(saved) }; } catch (e) { console.error(e); }
    }
    return defaults;
  });

  useEffect(() => {
    localStorage.setItem('wjec_companion_collapsed_units', JSON.stringify(categoryStates));
  }, [categoryStates]);

  // Listen to browser back/forward navigation and hash changes
  useEffect(() => {
    const handleLocationChange = () => {
      const nextApplet = getAppletFromLocation();
      startTransition(() => {
        setCurrentApplet(nextApplet);
      });
    };
    window.addEventListener('popstate', handleLocationChange);
    window.addEventListener('hashchange', handleLocationChange);
    return () => {
      window.removeEventListener('popstate', handleLocationChange);
      window.removeEventListener('hashchange', handleLocationChange);
    };
  }, []);

  useEffect(() => {
    if (!quickJumpOpen) return undefined;
    const handlePointerDown = (e) => {
      if (quickJumpRef.current && !quickJumpRef.current.contains(e.target)) {
        setQuickJumpOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setQuickJumpOpen(false);
    };
    document.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [quickJumpOpen]);

  const toggleCategory = (unitName) => {
    setCategoryStates(prev => ({ ...prev, [unitName]: !prev[unitName] }));
  };

  const handleNav = (id) => {
    const url = new URL(window.location.href);
    url.hash = '';
    if (id === 'dashboard') {
      url.searchParams.delete('applet');
    } else {
      url.searchParams.set('applet', id);
    }
    window.history.pushState({ applet: id }, '', url.toString());

    startTransition(() => {
      setCurrentApplet(id);
      setMobileMenuOpen(false);
      setQuickJumpOpen(false);
    });
    window.scrollTo(0, 0);
  };

  const activeAppletObj = SORTED_APPLETS.find(a => a.id === currentApplet);
  const ActiveComponent = activeAppletObj ? activeAppletObj.component : null;

  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-900 flex flex-col">
      {/* Header Banner */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-50 shadow-sm">
        <div className="max-w-[82rem] mx-auto px-3 sm:px-4 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-4">
          <button onClick={() => handleNav('dashboard')} className="hover:opacity-80 transition-opacity text-left cursor-pointer min-w-0">
            <HeaderBrand />
          </button>

          <nav className="hidden md:flex items-center gap-1.5 lg:gap-2">
            <button 
              onClick={() => handleNav('dashboard')}
              className={`px-2.5 lg:px-3 py-2 text-xs font-bold rounded-xl transition-all cursor-pointer whitespace-nowrap ${currentApplet === 'dashboard' ? 'bg-blue-50 text-[#326fa0]' : 'text-slate-500 hover:bg-slate-100'}`}
            >
              Home Dashboard
            </button>
            <div ref={quickJumpRef} className="relative">
              <button
                type="button"
                aria-expanded={quickJumpOpen}
                onClick={() => setQuickJumpOpen((prev) => !prev)}
                className={`px-2.5 lg:px-3 py-2 text-xs font-bold rounded-xl flex items-center gap-1 cursor-pointer transition-all whitespace-nowrap ${
                  quickJumpOpen ? 'bg-blue-50 text-[#326fa0]' : 'text-slate-500 hover:bg-slate-100'
                }`}
              >
                Quick Jump <span className="hidden lg:inline">Menu</span> <span className={`transition-transform duration-150 ${quickJumpOpen ? 'rotate-180' : ''}`}>▾</span>
              </button>
              <div
                className={`absolute right-0 top-full mt-1 w-64 bg-white border border-slate-200 rounded-xl shadow-xl max-h-96 overflow-y-auto p-2 transition-all duration-100 ease-out z-50 space-y-1 ${
                  quickJumpOpen
                    ? 'opacity-100 scale-100 pointer-events-auto'
                    : 'opacity-0 pointer-events-none scale-95 origin-top-right'
                }`}
              >
                {MAIN_UNITS.map(unitRow => {
                  const unitApplets = SORTED_APPLETS.filter(a => belongsToUnitSection(a, unitRow));
                  if (unitApplets.length === 0) return null;
                  const isCatOpen = categoryStates[unitRow] ?? true;
                  return (
                    <div key={unitRow} className="border border-slate-100/80 rounded-lg bg-slate-50/50 overflow-hidden">
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); toggleCategory(unitRow); }}
                        className="w-full flex items-center justify-between px-2.5 py-1.5 bg-slate-100/50 hover:bg-slate-100 text-[10px] font-black text-slate-500 tracking-wide transition-colors cursor-pointer"
                      >
                        <span>{unitRow === 'Synoptic' ? 'Synoptic & Cross-Unit Labs' : unitRow}</span>
                        <span className="text-[9px] text-slate-400 font-bold">{isCatOpen ? 'Hide' : 'Show'}</span>
                      </button>
                      {isCatOpen && (
                        <div className="p-0.5 bg-white space-y-0.5">
                          {unitApplets.map(app => (
                            app.isExternal ? (
                              <a
                                key={app.id}
                                href={app.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="w-full text-left px-2.5 py-1.5 text-xs font-bold bg-slate-700 border border-slate-600 text-white hover:bg-slate-800 flex items-center justify-between rounded-md transition-colors"
                              >
                                <div className="flex items-center gap-2.5">
                                  <span>{app.icon}</span>
                                  <span>{app.short}</span>
                                </div>
                                <svg className="w-3 h-3 text-slate-300" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"></path></svg>
                              </a>
                            ) : (
                              <button
                                key={app.id}
                                onClick={() => handleNav(app.id)}
                                className="w-full text-left px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 flex items-center justify-between gap-2 rounded-md cursor-pointer"
                              >
                                <div className="flex items-center gap-2.5 truncate">
                                  <span>{app.icon}</span>
                                  <span className="truncate">{app.short}</span>
                                </div>
                                {(progress[app.id]?.count || 0) > 0 && (
                                  <span className="text-[9px] font-black text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded-full shrink-0">
                                    ✓ {progress[app.id].count}
                                  </span>
                                )}
                              </button>
                            )
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
            <button
              type="button"
              onClick={(e) => window.dispatchEvent(new CustomEvent('chempanion-network:open', { detail: { sourceEl: e.currentTarget } }))}
              className="group px-2.5 lg:px-3 py-1.5 text-xs font-bold rounded-full border border-slate-200 bg-slate-50/90 text-slate-700 hover:bg-slate-900 hover:text-white hover:border-slate-800 shadow-sm transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <MiniNetworkMoleculeIcon />
              <span>Network</span>
            </button>
          </nav>

          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            {currentApplet !== 'dashboard' && (
              <>
                <button
                  onClick={() => handleNav('dashboard')}
                  className="md:hidden border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 font-bold h-9 px-2 sm:px-2.5 rounded-full shadow-sm transition-all flex items-center gap-1 text-xs cursor-pointer"
                  aria-label="Back to Home Dashboard"
                >
                  <span>&larr;</span>
                  <span className="hidden min-[420px]:inline">Menu</span>
                </button>
                <button 
                  onClick={() => setIsHowToGuideOpen(true)}
                  className="border-2 border-amber-500 text-amber-600 hover:bg-amber-50 font-bold h-9 px-2.5 lg:px-4 rounded-full shadow-sm transition-all flex items-center gap-1.5 text-xs cursor-pointer"
                  aria-label="How-To Guide"
                >
                  <span>💡</span>
                  <span className="hidden lg:inline">How-To Guide</span>
                </button>
              </>
            )}

            <button 
              type="button"
              onClick={() => {
                setIsCalculatorOpen((prev) => {
                  const next = !prev;
                  if (next) setTopFloatingTool('calculator');
                  return next;
                });
              }}
              className={`border-2 font-bold h-9 px-2.5 sm:px-3.5 lg:px-4 py-2 rounded-full shadow-sm transition-all flex items-center gap-1.5 text-xs cursor-pointer ${
                isCalculatorOpen
                  ? 'bg-emerald-600 border-emerald-600 text-white hover:bg-emerald-700'
                  : 'bg-white border-emerald-600 text-emerald-700 hover:bg-emerald-50'
              }`}
              aria-label="Scientific Calculator"
            >
              <span>🧮</span>
              <span className="hidden lg:inline">Calculator</span>
              <span className="hidden sm:inline lg:hidden">Calc</span>
            </button>

            <button 
              onClick={() => {
                setIsDataBookletOpen((prev) => {
                  const next = !prev;
                  if (next) setTopFloatingTool('booklet');
                  return next;
                });
              }}
              className="bg-[#326fa0] hover:bg-[#255580] text-white font-bold h-9 px-2.5 sm:px-3.5 lg:px-5 py-2 rounded-full shadow-md transition-all flex items-center gap-1.5 text-xs cursor-pointer"
              aria-label="Data Booklet"
            >
              <span>📚</span>
              <span className="hidden lg:inline">Data Booklet</span>
              <span className="hidden sm:inline lg:hidden">Data</span>
            </button>
            <button className="md:hidden min-w-[40px] min-h-[40px] flex items-center justify-center p-2 text-slate-600 focus:outline-none" onClick={() => setMobileMenuOpen(!mobileMenuOpen)} aria-label="Toggle Navigation Menu">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d={mobileMenuOpen ? "M6 18L18 6M6 6l12 12" : "M4 6h16M4 12h16m-7 6h7"} />
              </svg>
            </button>
          </div>
        </div>

        {/* Mobile menu view */}
        {mobileMenuOpen && (
          <div className="md:hidden bg-white border-t border-slate-100 max-h-[calc(100vh-4rem)] overflow-y-auto p-4 space-y-2 shadow-inner">
            <button
              onClick={() => handleNav('dashboard')}
              className="w-full text-left px-4 py-3 rounded-xl font-black text-xs text-[#326fa0] tracking-wider bg-blue-50 mb-3 block"
            >
              🏠 Go to Home Dashboard
            </button>
            {MAIN_UNITS.map(unitRow => {
              const unitApplets = SORTED_APPLETS.filter(a => belongsToUnitSection(a, unitRow));
              if (unitApplets.length === 0) return null;
              const isCatOpen = categoryStates[unitRow] ?? true;
              return (
                <div key={unitRow} className="border border-slate-200 rounded-xl overflow-hidden bg-slate-50/50">
                  <button
                    type="button"
                    onClick={() => toggleCategory(unitRow)}
                    className="w-full flex items-center justify-between p-3 bg-slate-100 text-xs font-black text-slate-600"
                  >
                    <span>{unitRow === 'Synoptic' ? 'Synoptic & Cross-Unit Labs' : `${unitRow} Assignments`}</span>
                    <span className="text-[10px] text-slate-400 font-bold">{isCatOpen ? 'Collapse ▴' : 'Expand ▾'}</span>
                  </button>
                  {isCatOpen && (
                    <div className="p-1 bg-white divide-y divide-slate-50">
                      {unitApplets.map(app => (
                        app.isExternal ? (
                          <a
                            key={app.id}
                            href={app.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="block w-full text-left px-4 py-3 rounded-xl font-bold transition-colors bg-slate-700 border border-slate-600 text-white hover:bg-slate-800 my-1"
                          >
                            <div className="flex items-center justify-between">
                              <div className="flex items-center">
                                <span className="mr-3 text-lg">{app.icon}</span>
                                <span className="text-xs text-white">{app.label}</span>
                              </div>
                              <div className="flex items-center gap-1.5">
                                <span className="text-[9px] bg-slate-600 text-slate-300 font-extrabold px-2 py-0.5 rounded-md tracking-wider">{app.unit}</span>
                                <svg className="w-3 h-3 text-slate-300" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"></path></svg>
                              </div>
                            </div>
                          </a>
                        ) : (
                          <button
                            key={app.id}
                            onClick={() => handleNav(app.id)}
                            className={`block w-full text-left px-4 py-3 rounded-lg font-bold transition-colors ${currentApplet === app.id ? 'bg-blue-50 text-[#326fa0]' : 'text-slate-700 hover:bg-slate-50'}`}
                          >
                            <div className="flex items-center justify-between">
                              <div className="flex items-center">
                                <span className="mr-3 text-lg">{app.icon}</span>
                                <span className="text-xs">{app.label}</span>
                              </div>
                              <span className="text-[9px] bg-slate-100 text-slate-400 font-extrabold px-2 py-0.5 rounded-md tracking-wider">{app.unit}</span>
                            </div>
                          </button>
                        )
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                setIsCalculatorOpen(true);
                setTopFloatingTool('calculator');
              }}
              className="w-full text-left px-4 py-3 rounded-xl font-black text-xs text-emerald-700 tracking-wider bg-emerald-50 border border-emerald-200 mb-2 block cursor-pointer"
            >
              🧮 Open Scientific Calculator
            </button>
            <button
              type="button"
              onClick={(e) => {
                const sourceRect = e.currentTarget.getBoundingClientRect();
                setMobileMenuOpen(false);
                window.dispatchEvent(new CustomEvent('chempanion-network:open', { detail: { sourceRect } }));
              }}
              className="group w-full text-left px-4 py-3 rounded-xl font-black text-xs text-[#235478] tracking-wider bg-blue-50 border border-blue-200 mb-2 flex items-center gap-2.5 cursor-pointer"
            >
              <MiniNetworkMoleculeIcon />
              <span>Explore CHEMpanion Network</span>
            </button>
          </div>
        )}
      </header>

      {/* Main Workspace Frame */}
      <main className="max-w-[84rem] mx-auto px-2.5 sm:px-4 md:px-6 py-2.5 sm:py-4 flex-grow w-full">
        {isPending && (
          <div className="fixed top-16 left-0 right-0 h-1 bg-gradient-to-r from-blue-500 to-emerald-500 animate-[pulse_1s_infinite] z-50" />
        )}

        {currentApplet === 'dashboard' && (
          <div className="py-2 animate-fade-in flex flex-col items-center">
            {/* Hero updates block */}
            <div className="w-full max-w-7xl mx-auto mb-8 sm:mb-10 grid grid-cols-1 md:grid-cols-12 gap-6 items-stretch bg-white p-5 sm:p-6 md:p-8 border border-slate-200 rounded-3xl shadow-sm">
              <div className="col-span-1 md:col-span-5 flex flex-col items-center justify-center text-center pb-2 md:pb-0 md:border-r md:border-slate-100 md:pr-4">
                <div className="w-40 sm:w-44 md:w-56 transition-all duration-200">
                  <Logo className="w-full h-auto object-contain" />
                </div>
                <p className="md:hidden text-slate-500 font-semibold text-xs mt-2">
                  WJEC A-Level Chemistry Interactive Practice &amp; Data Suite
                </p>
                <div className="md:hidden mt-3 w-full text-left">
                  <button
                    type="button"
                    aria-expanded={mobileUpdatesOpen}
                    onClick={() => setMobileUpdatesOpen((prev) => !prev)}
                    className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-black text-slate-700 cursor-pointer"
                  >
                    <span>✨ Platform Updates &amp; Status</span>
                    <span className="text-[11px] text-[#326fa0]">{mobileUpdatesOpen ? 'Hide ▴' : 'Show ▾'}</span>
                  </button>
                  {mobileUpdatesOpen && (
                    <div className="mt-2 bg-slate-50 border border-slate-200 rounded-2xl p-4 text-xs text-slate-600 font-semibold leading-relaxed">
                      <LatestUpdatesText onNavigate={handleNav} />
                    </div>
                  )}
                </div>
              </div>
              <div className="hidden md:flex col-span-7 bg-slate-50 border border-slate-100 rounded-2xl p-6 flex-col justify-between">
                <div>
                  <div className="flex items-center gap-2 mb-3">
                    <span className="text-sm">✨</span>
                    <h3 className="font-black text-xs tracking-wider text-slate-700">Platform Updates &amp; Status</h3>
                  </div>
                  <p className="text-slate-600 font-bold text-sm leading-relaxed mb-3">
                    <LatestUpdatesText onNavigate={handleNav} />
                  </p>
                </div>
              </div>
            </div>

            {/* Matrix layout */}
            <div className="w-full max-w-7xl mx-auto text-left space-y-10">
              {MAIN_UNITS.map(unitRow => {
                const unitApplets = SORTED_APPLETS.filter(a => belongsToUnitSection(a, unitRow));
                if (unitApplets.length === 0) return null;
                const isUnitOpen = categoryStates[unitRow] ?? true;

                return (
                  <div key={unitRow} className="animate-fade-in">
                    <div className="border-b-2 border-slate-200 pb-2 mb-5 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span className="inline-flex items-center justify-center text-center bg-slate-800 text-white text-xs font-black h-7 px-3 rounded-md tracking-wider shadow-sm shrink-0 min-w-[4.8rem]">
                          {unitRow}
                        </span>
                        <h2 className="text-xs sm:text-sm font-black text-slate-500 tracking-wide leading-tight">
                          {WJEC_UNIT_TITLES[unitRow]}
                        </h2>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleCategory(unitRow)}
                        className={`text-[10px] font-black px-3 py-1 rounded-xl border transition-all shrink-0 cursor-pointer ${
                          isUnitOpen ? 'bg-slate-50 border-slate-200 text-slate-500 hover:bg-slate-100' : 'bg-blue-600 border-blue-600 text-white hover:bg-blue-700 shadow-sm'
                        }`}
                      >
                        {isUnitOpen ? (unitRow === 'Synoptic' ? 'Hide Section' : 'Hide Unit') : (unitRow === 'Synoptic' ? 'Expand Section' : 'Expand Unit')}
                      </button>
                    </div>

                    {isUnitOpen ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">
                        {unitApplets.map(app => {
                          if (app.isExternal) {
                            return (
                              <a 
                                key={app.id}
                                href={app.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="p-4 sm:p-5 bg-slate-700 border border-slate-600 rounded-2xl text-left hover:bg-slate-800 hover:border-slate-500 hover:shadow-lg transition-all group flex flex-col justify-between min-h-[8.75rem] sm:h-44 w-full"
                              >
                                <div className="w-full">
                                  <div className="flex items-center justify-between mb-2">
                                    <div className="w-10 h-10 bg-slate-600 text-white rounded-xl flex items-center justify-center text-2xl group-hover:bg-slate-500 transition-colors">
                                      {app.icon}
                                    </div>
                                    <div className="flex items-center gap-1.5">
                                      <span className="text-[10px] bg-slate-600 text-slate-300 font-bold px-2 py-0.5 rounded tracking-wider">{app.unit}</span>
                                      <svg className="w-4 h-4 text-slate-400 group-hover:text-white transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"></path>
                                      </svg>
                                    </div>
                                  </div>
                                  <div className="font-black text-base text-white leading-snug mb-1 transition-colors line-clamp-1">
                                    {app.label}
                                  </div>
                                  <p className="text-slate-300 font-medium text-xs line-clamp-2 leading-normal">
                                    {app.desc}
                                  </p>
                                </div>
                                <div className="pt-2 border-t border-slate-600/60 flex items-center justify-between text-[10px] font-bold text-slate-300">
                                  <span>External Lab</span>
                                  <span>Launch &rarr;</span>
                                </div>
                              </a>
                            );
                          }

                          const solvedCount = progress[app.id]?.count || 0;
                          const targetCount = app.targetMastery || 10;

                          return (
                            <button 
                              key={app.id}
                              onClick={() => handleNav(app.id)}
                              className="p-4 sm:p-5 bg-white border border-slate-200 rounded-2xl text-left hover:border-[#326fa0] hover:shadow-md transition-all group flex flex-col justify-between min-h-[8.75rem] sm:h-44 w-full cursor-pointer"
                            >
                              <div className="w-full">
                                <div className="flex items-center justify-between mb-2">
                                  <div className="w-10 h-10 bg-slate-50 text-[#326fa0] rounded-xl flex items-center justify-center text-2xl group-hover:bg-[#326fa0] group-hover:text-white transition-colors">
                                    {app.icon}
                                  </div>
                                  <span className="text-[10px] bg-slate-100 text-slate-400 font-bold px-2 py-0.5 rounded group-hover:bg-blue-50 group-hover:text-[#326fa0] transition-all tracking-wider">{app.unit}</span>
                                </div>
                                <div className="font-black text-base text-slate-800 leading-snug mb-1 group-hover:text-[#326fa0] transition-colors line-clamp-1">
                                  {app.label}
                                </div>
                                <p className="text-slate-400 font-medium text-xs line-clamp-2 leading-normal">
                                  {app.desc}
                                </p>
                              </div>
                              <div className="w-full pt-2 border-t border-slate-100 flex items-center justify-between">
                                <span className={`text-[10px] font-black tracking-wider px-2 py-0.5 rounded-full border ${
                                  solvedCount >= targetCount
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : solvedCount > 0
                                    ? 'bg-amber-50 text-amber-700 border-amber-200'
                                    : 'bg-slate-50 text-slate-400 border-slate-200'
                                }`}>
                                  {solvedCount >= targetCount
                                    ? `★ Mastered (${solvedCount})`
                                    : `${solvedCount}/${targetCount} Mastered`}
                                </span>
                                <span className="text-[10px] font-bold text-slate-400 group-hover:text-[#326fa0] transition-colors">
                                  Practice &rarr;
                                </span>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="w-full text-center py-4 bg-slate-100/50 border border-slate-200 rounded-2xl text-slate-400 font-bold text-xs italic shadow-inner select-none">
                        Category collapsed.
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Active view */}
        <div className="animate-fade-in">
          {currentApplet !== 'dashboard' && (
            <div className="hidden md:flex mb-3 flex-wrap items-center gap-2 max-w-[82rem] mx-auto">
              <button onClick={() => handleNav('dashboard')} className="text-xs sm:text-sm font-bold text-[#326fa0] hover:underline flex items-center gap-1 cursor-pointer">
                &larr; Back to Dashboard Menu
              </button>
              <span className="text-slate-300">/</span>
              <span className="text-xs sm:text-sm font-bold text-slate-400 tracking-widest">
                {activeAppletObj?.unit} &bull; {activeAppletObj?.label || currentApplet}
              </span>
            </div>
          )}

          {ActiveComponent && (
            <ErrorBoundary
              resetKey={currentApplet}
              onReturnHome={() => handleNav('dashboard')}
            >
              <Suspense fallback={
                <div className="flex flex-col items-center justify-center py-20 bg-white border border-slate-200 rounded-3xl">
                  <div className="w-10 h-10 border-4 border-slate-200 border-t-[#326fa0] rounded-full animate-spin mb-4" />
                  <p className="text-xs font-bold text-slate-400 tracking-widest">Compiling Reagent Metrics...</p>
                </div>
              }>
                <ActiveComponent onComplete={(scenarioId) => recordSuccess(currentApplet, scenarioId)} />
              </Suspense>
            </ErrorBoundary>
          )}
        </div>
      </main>

      {/* Slide-in & Floating Tools */}
      <DataBooklet
        isOpen={isDataBookletOpen}
        onClose={() => setIsDataBookletOpen(false)}
        activeAppletId={currentApplet}
        zIndexClass={topFloatingTool === 'booklet' ? 'z-[55]' : 'z-50'}
        onFocusWindow={() => setTopFloatingTool('booklet')}
      />
      <ScientificCalculator
        isOpen={isCalculatorOpen}
        onClose={() => setIsCalculatorOpen(false)}
        zIndexClass={topFloatingTool === 'calculator' ? 'z-[55]' : 'z-50'}
        onFocusWindow={() => setTopFloatingTool('calculator')}
      />
      <HowToGuideModal
        isOpen={isHowToGuideOpen}
        onClose={() => setIsHowToGuideOpen(false)}
        appletId={currentApplet}
        onOpenDataBooklet={() => {
          setIsHowToGuideOpen(false);
          setIsDataBookletOpen(true);
          setTopFloatingTool('booklet');
        }}
        onOpenCalculator={() => {
          setIsHowToGuideOpen(false);
          setIsCalculatorOpen(true);
          setTopFloatingTool('calculator');
        }}
      />
      <chempanion-network
        current="chempanion.uk"
        position={currentApplet === 'dashboard' ? 'bottom-right' : 'modal-only'}
        style={{ '--cn-dock-z': 45 }}
      ></chempanion-network>
    </div>
  );
}
