/** One queue per form. State transitions are synchronous so a submit cannot
 * race the React render that disables its button. */
export type UploadState = Readonly<{ pending: number; failed: number }>;
export type UploadTask = {
  succeed(): void;
  fail(): void;
  retry(): boolean;
  discard(): void;
};
export const emptyUploads: UploadState = Object.freeze({ pending: 0, failed: 0 });
export function createUploadQueue() {
  let state = emptyUploads;
  const listeners = new Set<() => void>();
  function update(pending: number, failed: number) {
    if (state.pending === pending && state.failed === failed) return;
    state = { pending, failed };
    for (const listener of listeners) listener();
  }
  return {
    snapshot: () => state,
    subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; },
    begin(): UploadTask {
      let phase: 'pending' | 'failed' | 'done' = 'pending';
      update(state.pending + 1, state.failed);
      return {
        succeed() { if (phase !== 'pending') return; phase = 'done'; update(state.pending - 1, state.failed); },
        fail() { if (phase !== 'pending') return; phase = 'failed'; update(state.pending - 1, state.failed + 1); },
        retry() { if (phase !== 'failed') return false; phase = 'pending'; update(state.pending + 1, state.failed - 1); return true; },
        discard() {
          if (phase === 'done') return;
          const pending = phase === 'pending' ? 1 : 0, failed = phase === 'failed' ? 1 : 0;
          phase = 'done'; update(state.pending - pending, state.failed - failed);
        },
      };
    },
  };
}
export type UploadQueue = ReturnType<typeof createUploadQueue>;
export const uploadsBlocked = (state: UploadState) => state.pending > 0 || state.failed > 0;
