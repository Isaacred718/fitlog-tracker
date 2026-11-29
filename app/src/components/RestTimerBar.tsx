import { useEffect, useRef } from 'react';
import { useNow } from '../lib/hooks';
import { formatDuration } from '../lib/workouts';
import { addRest, showToast, skipRest } from '../flux/actions';
import { useStore } from '../flux/hooks';
import { restStore } from '../flux/stores';

/** Inline glass rest timer. The log stays visible; it buzzes at zero and clears itself. */
export function RestTimerBar({ nextLabel }: { nextLabel: string | null }) {
  const restEndsAt = useStore(restStore, (store) => store.getRestEndsAt());
  const restDuration = useStore(restStore, (store) => store.getRestDuration());
  const now = useNow(restEndsAt !== null, 250);
  const fired = useRef<number | null>(null);
  const remaining = restEndsAt === null ? 0 : restEndsAt - now;

  useEffect(() => {
    if (restEndsAt === null || remaining > 0 || fired.current === restEndsAt) return;
    fired.current = restEndsAt;
    // Only buzz when the timer actually ran out in front of the user, not when reopening the app later.
    if (remaining > -3000) {
      navigator.vibrate?.([180, 90, 180]);
      showToast(nextLabel ? `Rest's up. ${nextLabel}` : "Rest's up");
    }
    skipRest();
  }, [remaining, restEndsAt, nextLabel]);

  if (restEndsAt === null) return null;
  const progress = restDuration > 0 ? Math.min(1, Math.max(0, remaining / (restDuration * 1000))) : 0;
  return (
    <section className="rest-bar" aria-label="Rest timer">
      <div className="rest-fill" style={{ transform: `scaleX(${progress})` }} aria-hidden="true" />
      <div className="rest-copy" role="timer" aria-live="off">
        <span className="rest-time">{formatDuration(remaining + 999)}</span>
        <span className="rest-next">{nextLabel ? `Next · ${nextLabel}` : 'Resting'}</span>
      </div>
      <button type="button" className="glass-btn" onClick={() => addRest(15)} aria-label="Add 15 seconds of rest">+15s</button>
      <button type="button" className="glass-btn" onClick={skipRest}>Skip</button>
    </section>
  );
}
