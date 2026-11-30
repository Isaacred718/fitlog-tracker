import { useMemo, useState } from 'react';
import { Icon } from '../../components/Icon';
import { Sheet } from '../../components/Sheet';
import { Stepper } from '../../components/Stepper';
import type { ExerciseOption } from '../../data/exercises';
import { createCustomExercise, findExerciseByName, showToast } from '../../flux/actions';
import { loadAiConfig } from '../../lib/aiConfig';
import { EQUIPMENT_OPTIONS, equipmentChip } from '../../lib/equipment';
import { dbEntryToDraft, loadExerciseDb, rankMatches, type DbEntry } from '../../lib/exerciseDb';
import { lookupExerciseWithLLM } from '../../lib/llm';
import { VideoGuideLink } from '../../components/VideoGuide';

const muscles = ['Chest', 'Shoulders', 'Triceps', 'Back', 'Biceps', 'Legs', 'Core', 'Other'];
/** The wizard's screens: search, name and muscle, equipment and level, defaults, review. */
const STEP_COUNT = 5;
const categories = ['strength', 'cardio', 'stretching', 'plyometrics', 'other'] as const;
const levels = ['beginner', 'intermediate', 'expert'] as const;
type Draft = Omit<ExerciseOption, 'id' | 'custom'>;
const emptyDraft = (name: string): Draft => ({ name, muscle: '', secondaryMuscles: [], equipment: '', category: 'strength', level: 'intermediate', instructions: ['', '', ''], defaultSets: 3, defaultReps: 10, defaultRest: 90, source: 'manual' });

export function ExerciseWizard({ initialName = '', onClose, onCreated }: { initialName?: string; onClose: () => void; onCreated?: (exercise: ExerciseOption) => void }) {
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<Draft>(() => emptyDraft(initialName));
  const [query, setQuery] = useState(initialName);
  const [matches, setMatches] = useState<DbEntry[]>([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const ai = loadAiConfig();
  const update = (changes: Partial<Draft>) => setDraft((current) => ({ ...current, ...changes }));
  const search = async () => {
    if (!query.trim()) return;
    setBusy(true); setNotice('');
    try {
      const found = rankMatches(query, await loadExerciseDb());
      setMatches(found);
      if (!found.length) setNotice('No database match. You can build this exercise manually.');
    } catch { setMatches([]); setNotice('The exercise database is unavailable. You can continue in manual mode.'); }
    finally { setBusy(false); }
  };
  const choose = (entry: DbEntry) => { update(dbEntryToDraft(entry)); setStep(1); };
  const askAi = async (name: string, refine = false) => {
    if (!ai) return;
    setBusy(true); setNotice('');
    const result = await lookupExerciseWithLLM(name.trim() || query.trim(), ai);
    if (result.ok) update({ ...result.draft, ...(refine ? { muscle: draft.muscle, equipment: draft.equipment, source: 'db+llm' } : {}) });
    else setNotice(result.message);
    if (result.ok) setStep(1);
    setBusy(false);
  };
  const canContinue = step === 0 ? Boolean(query.trim()) : Boolean(draft.name.trim() && draft.muscle);
  const finish = () => {
    const existing = findExerciseByName(draft.name);
    const created = createCustomExercise({ ...draft, name: draft.name.trim(), secondaryMuscles: draft.secondaryMuscles ?? [], instructions: (draft.instructions ?? []).map((line) => line.trim()).filter(Boolean) });
    if (!created) return;
    showToast(existing ? `${created.name} is already in your library` : `${created.name} added to your library`);
    onCreated?.(created);
    onClose();
  };
  const summary = useMemo(() => [
    ['Muscle', draft.muscle], ['Secondary', draft.secondaryMuscles?.join(', ') || 'None'], ['Equipment', draft.equipment || 'None'], ['Category', draft.category], ['Level', draft.level], ['Defaults', `${draft.defaultSets} sets · ${draft.defaultReps} reps · ${draft.defaultRest}s rest`],
  ], [draft]);
  return <Sheet title="Create exercise" onClose={onClose}>
    <div className="wizard-progress" aria-label={`Step ${step + 1} of ${STEP_COUNT}`}><span>Step {step + 1} of {STEP_COUNT}</span><div><i style={{ width: `${((step + 1) / STEP_COUNT) * 100}%` }} /></div></div>
    {step === 0 && <>
      <label className="field"><span>What exercise are you looking for?</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="e.g. Zercher Squat" /></label>
      <button type="button" className="cta cta-compact" disabled={!query.trim() || busy} onClick={() => void search()}>{busy ? 'Looking up…' : 'Look up'}</button>
      {notice && <p className="wizard-notice">{notice}</p>}
      {matches.length > 0 && <ul className="pick-list">{matches.map((entry) => <li key={`${entry.id}-${entry.name}`}><button type="button" className="pick-item" onClick={() => choose(entry)}><span><strong>{entry.name}</strong><small>{entry.primaryMuscles?.[0] ?? 'Other'} · {entry.equipment || 'No equipment'}</small></span><Icon name="chevronRight" /></button></li>)}</ul>}
      <button type="button" className="ghost-btn wide" onClick={() => { update({ name: query.trim() }); setStep(1); }}>Use none of these — build it from my answers</button>
      {ai && <button type="button" className="glass-btn wide" disabled={!query.trim() || busy} onClick={() => { update({ name: query.trim() }); void askAi(query.trim()); }}>Ask AI instead</button>}
    </>}
    {step === 1 && <>
      <label className="field"><span>Name</span><input value={draft.name} onChange={(event) => update({ name: event.target.value })} /></label>
      <fieldset className="wizard-fieldset"><legend>Primary muscle</legend><div className="chip-row wrap">{muscles.map((item) => <button type="button" className="chip" key={item} aria-pressed={draft.muscle === item} onClick={() => update({ muscle: item })}>{item}</button>)}</div></fieldset>
      <label className="field"><span>Secondary muscles</span><input value={draft.secondaryMuscles?.join(', ') ?? ''} onChange={(event) => update({ secondaryMuscles: event.target.value.split(',').map((item) => item.trim()).filter(Boolean) })} placeholder="Chest, triceps" /></label>
    </>}
    {step === 2 && <>
      <fieldset className="wizard-fieldset"><legend>Equipment</legend><div className="chip-row wrap">{EQUIPMENT_OPTIONS.map((item) => <button type="button" className="chip" key={item} aria-pressed={equipmentChip(draft.equipment) === item} onClick={() => update({ equipment: item })}>{item}</button>)}</div></fieldset>
      <label className="field"><span>Or type equipment</span><input value={draft.equipment ?? ''} onChange={(event) => update({ equipment: event.target.value })} /></label>
      <fieldset className="wizard-fieldset"><legend>Category</legend><div className="chip-row wrap">{categories.map((item) => <button type="button" className="chip" key={item} aria-pressed={draft.category === item} onClick={() => update({ category: item })}>{item}</button>)}</div></fieldset>
      <fieldset className="wizard-fieldset"><legend>Level</legend><div className="chip-row wrap">{levels.map((item) => <button type="button" className="chip" key={item} aria-pressed={draft.level === item} onClick={() => update({ level: item })}>{item}</button>)}</div></fieldset>
    </>}
    {step === 3 && <>
      <div className="wizard-steppers"><div><span className="mini-label">Sets</span><Stepper label="Default sets" step={1} value={draft.defaultSets ?? 3} min={1} max={10} onChange={(value) => update({ defaultSets: value })} /></div><div><span className="mini-label">Reps</span><Stepper label="Default reps" step={1} value={draft.defaultReps ?? 10} min={1} max={100} onChange={(value) => update({ defaultReps: value })} /></div><div><span className="mini-label">Rest seconds</span><Stepper label="Default rest" step={15} value={draft.defaultRest ?? 90} min={0} max={600} onChange={(value) => update({ defaultRest: value })} /></div></div>
      <label className="field"><span>Form cues, one per line</span><textarea rows={6} value={draft.instructions?.join('\n') ?? ''} onChange={(event) => update({ instructions: event.target.value.split('\n') })} /></label>
    </>}
    {step === 4 && <>
      <article className="wizard-summary"><h3>{draft.name}</h3>{summary.map(([key, value]) => <p key={key}><span>{key}</span><strong>{value}</strong></p>)}<ul>{draft.instructions?.filter(Boolean).map((item) => <li key={item}>{item}</li>)}</ul></article><VideoGuideLink name={draft.name} /><button type="button" className="cta cta-xl" onClick={finish}>Create exercise</button>
    </>}
    {notice && step > 0 && <p className="wizard-notice">{notice}</p>}
    {step > 0 && step < 4 && ai && draft.source === 'db' && <button type="button" className="glass-btn wide" disabled={busy} onClick={() => void askAi(draft.name, true)}>{busy ? 'Refining…' : 'Refine with AI'}</button>}
    {step > 0 && <div className="wizard-nav"><button type="button" className="ghost-btn" onClick={() => setStep((current) => current - 1)}>Back</button>{step < STEP_COUNT - 1 && <button type="button" className="cta cta-compact" disabled={!canContinue} onClick={() => setStep((current) => current + 1)}>Continue</button>}</div>}
  </Sheet>;
}
