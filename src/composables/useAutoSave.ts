/** Serialize writes so that a late response never overwrites a newer edit. */
export function useAutoSave(saveFn: () => void | Promise<void>, debounceMs = 800) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let running: Promise<boolean> | undefined;
  let pending = false;
  function cancel() {
    clearTimeout(timer);
    timer = undefined;
    pending = false;
  }
  async function drain(): Promise<boolean> {
    try {
      while (pending) {
        cancel();
        try {
          await saveFn();
        } catch (error) {
          console.error('Autosave failed:', error);
          pending = true;
          return false;
        }
      }
      return true;
    } finally {
      running = undefined;
    }
  }
  function flush(): Promise<boolean> {
    if (!running) running = Promise.resolve().then(drain);
    return running;
  }
  function trigger() {
    clearTimeout(timer);
    pending = true;
    timer = setTimeout(() => {
      void flush();
    }, debounceMs);
  }
  return { trigger, flush, cancel };
}
