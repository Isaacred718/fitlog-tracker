import { useRef } from 'react';
import { Icon } from '../../components/Icon';
import { WEEKDAY_NAMES, WEEK_ORDER } from '../../lib/dates';
import { importBackup, setWeekday, showToast } from '../../flux/actions';
import { useStore } from '../../flux/hooks';
import { templatesStore, weekPlanStore, workoutsStore } from '../../flux/stores';

export function SettingsScreen() {
  const templates = useStore(templatesStore, (store) => store.getTemplates());
  const weekPlan = useStore(weekPlanStore, (store) => store.getWeekPlan());
  const planOverrides = useStore(weekPlanStore, (store) => store.getPlanOverrides());
  const planStart = useStore(weekPlanStore, (store) => store.getPlanStart());
  const workouts = useStore(workoutsStore, (store) => store.getWorkouts());
  const activeWorkout = useStore(workoutsStore, (store) => store.getActiveWorkout());
  const fileInput = useRef<HTMLInputElement>(null);

  const exportData = () => {
    const blob = new Blob([JSON.stringify({ app: 'Dadbod Fitness', exportedAt: new Date().toISOString(), workouts, templates, weekPlan, planOverrides, planStart, activeWorkout }, null, 2)], { type: 'application/json' });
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

      <p className="quiet-note center">Dadbod Fitness · your data stays on this device</p>
    </div>
  );
}
