import { loadState } from '../persistence';

/** Saved state, read once before the stores are created. */
export const bootState = loadState(localStorage);
