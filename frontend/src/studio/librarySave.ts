// The save that is still storing a section, if any. The library waits for it,
// so a section saved a moment ago is in the list.
let pending: Promise<unknown> = Promise.resolve();

export function trackLibrarySave<T>(save: Promise<T>): Promise<T> {
  pending = Promise.allSettled([pending, save]);
  return save;
}

export const librarySaved = () => pending;
