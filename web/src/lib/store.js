// Tiny external store so the imperative game engine can drive React.
import { useSyncExternalStore } from 'react';

export function createStore(initial) {
  let state = initial;
  const subs = new Set();
  return {
    get: () => state,
    set(patch) {
      let changed = false;
      for (const k in patch) if (state[k] !== patch[k]) { changed = true; break; }
      if (!changed) return;
      state = { ...state, ...patch };
      subs.forEach(f => f());
    },
    subscribe: f => (subs.add(f), () => subs.delete(f)),
    use() { return useSyncExternalStore(this.subscribe, this.get); },
  };
}
