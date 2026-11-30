import { useRef } from 'react';
import { Icon } from '../../components/Icon';
import { WEEKDAY_NAMES, WEEK_ORDER } from '../../lib/dates';
import { importBackup, setWeekday, showToast } from '../../flux/actions';
import { useStore } from '../../flux/hooks';
import { templatesStore, weekPlanStore, workoutsStore } from '../../flux/stores';
import { exercisesStore } from '../../flux/stores';
import { loadAiConfig, saveAiConfig, clearAiConfig, AI_DEFAULTS, type AiProvider } from '../../lib/aiConfig';
import { useState } from 'react';

export function SettingsScreen() {
  const templates = useStore(templatesStore, (store) => store.getTemplates());
  const weekPlan = useStore(weekPlanStore, (store) => store.getWeekPlan());
  const planOverrides = useStore(weekPlanStore, (store) => store.getPlanOverrides());
  const planStart = useStore(weekPlanStore, (store) => store.getPlanStart());
  const workouts = useStore(workoutsStore, (store) => store.getWorkouts());
  const activeWorkout = useStore(workoutsStore, (store) => store.getActiveWorkout());
  const customExercises = useStore(exercisesStore, (store) => store.getExercises());
  const [ai, setAi] = useState(() => loadAiConfig());
  const [provider, setProvider] = useState<AiProvider>(ai?.provider ?? 'openai');
  const [apiKey, setApiKey] = useState(ai?.apiKey ?? '');
  const [model, setModel] = useState(ai?.model ?? AI_DEFAULTS.openai.model);
  const fileInput = useRef<HTMLInputElement>(null);

  const exportData = () => {
    const blob = new Blob([JSON.stringify({ app: 'Dadbod Fitness', exportedAt: new Date().toISOString(), workouts, templates, weekPlan, planOverrides, planStart, activeWorkout, customExercises }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = Object.assign(document.createElement('a'), { href: url, download: `dadbod-fitness-${new Date().toISOString().slice(0, 10)}.json` });
    link.click();
    URL.revokeObjectURL(url);
    showToast('Backup downloaded');
  };

  const importData = async (file: File) => {
    let parsed: unknown;
    try {
      parsed = JSON.parse(await file.text());
    } catch {
      showToast('That file is not valid JSON');
      return;
    }
    if (!window.confirm('Restore this backup? It replaces the workouts, templates and plan currently on this device.')) return;
    showToast(importBackup(parsed) ? 'Backup restored' : 'That file is not a Dadbod Fitness backup');
  };

  return (
    <div className="screen">
      <header className="screen-head">
        <a className="icon-btn" href="#/progress" aria-label="Back to Progress"><Icon name="chevronLeft" /></a>
        <h1>Settings</h1>
        <span className="icon-btn-spacer" aria-hidden="true" />
      </header>

      <section className="panel" aria-labelledby="plan-title">
        <h2 id="plan-title">Weekly plan</h2>
        <p className="panel-sub">Each day repeats every week and fills your Plan calendar.</p>
        <ul className="plan-rows">
          {WEEK_ORDER.map((day) => (
            <li key={day}>
              <label className="select-row">
                <span>{WEEKDAY_NAMES[day]}</span>
                <select value={weekPlan[day] ?? ''} onChange={(event) => setWeekday(day, event.target.value || null)}>
                  <option value="">Rest</option>
                  {templates.map((template) => <option key={template.id} value={template.id}>{template.name}</option>)}
                </select>
              </label>
            </li>
          ))}
        </ul>
      </section>

      <section className="panel" aria-labelledby="data-title">
        <h2 id="data-title">Your data</h2>
        <p className="panel-sub">{workouts.length} sessions and {templates.length} templates, stored on this device.</p>
        <button type="button" className="glass-btn wide" onClick={exportData}><Icon name="download" size={22} /> Download backup (JSON)</button>
        <button type="button" className="glass-btn wide" onClick={() => fileInput.current?.click()}><Icon name="upload" size={22} /> Restore from backup</button>
        <input ref={fileInput} type="file" accept="application/json,.json" className="visually-hidden" aria-label="Choose a backup file"
          onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ''; if (file) void importData(file); }} />
      </section>

      <section className="panel" aria-labelledby="ai-title">
        <h2 id="ai-title">AI assistant (optional)</h2>
        <p className="panel-sub">Your key stays on this device only, is never included in backups, and calls go straight from this device to the provider.</p>
        <label className="field"><span>Provider</span><select value={provider} onChange={(event) => { const next = event.target.value as AiProvider; setProvider(next); setModel(AI_DEFAULTS[next].model); }}><option value="openai">OpenAI</option><option value="anthropic">Anthropic</option><option value="gemini">Gemini</option></select></label>
        <label className="field"><span>API key</span><input type="password" autoComplete="off" value={apiKey} onChange={(event) => setApiKey(event.target.value)} placeholder="Paste an API key" /></label>
        <label className="field"><span>Model</span><input value={model} onChange={(event) => setModel(event.target.value)} /></label>
        <div className="chip-row wrap"><button type="button" className="cta cta-compact" disabled={!apiKey.trim()} onClick={() => { const saved = saveAiConfig({ provider, apiKey: apiKey.trim(), model: model.trim() || AI_DEFAULTS[provider].model }); setAi(saved); showToast('AI settings saved'); }}>Save</button><button type="button" className="ghost-btn" disabled={!ai} onClick={() => { clearAiConfig(); setAi(null); setApiKey(''); showToast('AI settings removed'); }}>Remove</button></div>
      </section>

      <p className="quiet-note center">Dadbod Fitness · your data stays on this device</p>
    </div>
  );
}
