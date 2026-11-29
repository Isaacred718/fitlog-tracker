import { useEffect } from 'react';
import { dismissToast, undoToast } from '../flux/actions';
import { useStore } from '../flux/hooks';
import { uiStore } from '../flux/stores';

/** Bottom toast with Undo, so deleting is never instant or irreversible. */
export function Toast() {
  const toast = useStore(uiStore, (store) => store.getToast());
  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(dismissToast, toast.undo ? 6000 : 3500);
    return () => window.clearTimeout(id);
  }, [toast]);
  if (!toast) return null;
  return (
    <div className="toast glass" role="status" aria-live="polite" key={toast.id}>
      <span>{toast.message}</span>
      {toast.undo && <button type="button" className="toast-undo" onClick={() => undoToast(toast)}>Undo</button>}
    </div>
  );
}
