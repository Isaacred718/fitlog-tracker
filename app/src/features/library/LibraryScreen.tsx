import { useMemo, useState } from 'react';
import { Icon } from '../../components/Icon';
import { VideoGuideIconButton } from '../../components/VideoGuide';
import { allExercises } from '../../data/exercises';
import { WEEKDAY_NAMES, WEEK_ORDER } from '../../lib/dates';
import { navigate } from '../../lib/router';
import { bestSet, formatWeight, totalSetCount } from '../../lib/workouts';
import { createTemplate, deleteCustomExercise } from '../../flux/actions';
import { useStore } from '../../flux/hooks';
import { exercisesStore, templatesStore, weekPlanStore, workoutsStore } from '../../flux/stores';
import { ExerciseWizard } from './ExerciseWizard';
import { TemplateEditor } from './TemplateEditor';

function Segments({ sub }: { sub: 'exercises' | 'templates' }) {
  return (
    <nav className="segments glass" aria-label="Library sections">
      <a href="#/library" aria-current={sub === 'exercises' ? 'page' : undefined}>Exercises</a>
      <a href="#/library/templates" aria-current={sub === 'templates' ? 'page' : undefined}>Templates</a>
    </nav>
  );
}

function Exercises() {
  const workouts = useStore(workoutsStore, (store) => store.getWorkouts());
  const custom = useStore(exercisesStore, (store) => store.getExercises());
  const [query, setQuery] = useState('');
  const [muscle, setMuscle] = useState('All');
  const [creating, setCreating] = useState(false);
  const options = allExercises(custom);
  const muscles = useMemo(() => ['All', ...new Set(options.map((item) => item.muscle))], [options]);
  const results = options.filter((item) =>
    (muscle === 'All' || item.muscle === muscle) && item.name.toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <>
      <label className="search-field">
        <Icon name="search" size={20} />
        <span className="visually-hidden">Search exercises</span>
        <input type="search" placeholder="Search exercises" value={query} onChange={(event) => setQuery(event.target.value)} />
      </label>
      <div className="chip-row" role="group" aria-label="Filter by muscle">
        {muscles.map((item) => <button type="button" key={item} className="chip" aria-pressed={muscle === item} onClick={() => setMuscle(item)}>{item}</button>)}
      </div>
      <ul className="catalog">
        {results.map((item) => {
          const best = bestSet(workouts, item.id);
          return (
            <li key={item.id} className="catalog-item">
                <span><strong>{item.name} {item.custom && <em className="custom-badge">Custom</em>}</strong><small>{item.muscle}</small></span>
              <span className="catalog-right">
                {best && best.weight > 0 ? <span className="catalog-best">{formatWeight(best.weight)}<small> lb best</small></span> : <span className="catalog-best is-empty">Not logged yet</span>}
                <span className="catalog-actions"><VideoGuideIconButton name={item.name} />{item.custom && <button type="button" className="icon-btn ghost-danger" aria-label={`Delete ${item.name}`} onClick={() => deleteCustomExercise(item.id)}><Icon name="trash" size={20} /></button>}</span>
              </span>
            </li>
          );
        })}
        {!results.length && <li className="empty-line">Nothing matches “{query}”. <button type="button" className="ghost-btn wide" onClick={() => setCreating(true)}>Create “{query}” with the assistant</button></li>}
      </ul>
      <button type="button" className="glass-btn wide" onClick={() => setCreating(true)}><Icon name="plus" size={22} /> Create exercise</button>
      {creating && <ExerciseWizard initialName={query} onClose={() => setCreating(false)} />}
    </>
  );
}

function Templates() {
  const templates = useStore(templatesStore, (store) => store.getTemplates());
  const weekPlan = useStore(weekPlanStore, (store) => store.getWeekPlan());
  return (
    <>
      <ul className="template-cards">
        {templates.map((template) => {
          const days = WEEK_ORDER.filter((day) => weekPlan[day] === template.id).map((day) => WEEKDAY_NAMES[day].slice(0, 3));
          return (
            <li key={template.id}>
              <a className="template-card" href={`#/library/templates/${encodeURIComponent(template.id)}`}>
                <span>
                  <strong>{template.name}</strong>
                  <small>{template.exercises.length} exercises · {totalSetCount(template)} sets{days.length ? ` · ${days.join(', ')}` : ''}</small>
                </span>
                <Icon name="chevronRight" />
              </a>
            </li>
          );
        })}
      </ul>
      <button type="button" className="glass-btn wide" onClick={() => navigate(`/library/templates/${encodeURIComponent(createTemplate())}`)}>
        <Icon name="plus" size={22} /> New template
      </button>
    </>
  );
}

export function LibraryScreen({ sub, id }: { sub: 'exercises' | 'templates'; id?: string }) {
  if (sub === 'templates' && id) return <TemplateEditor templateId={id} />;
  return (
    <div className="screen">
      <header className="screen-head"><h1>Library</h1></header>
      <Segments sub={sub} />
      {sub === 'templates' ? <Templates /> : <Exercises />}
    </div>
  );
}
