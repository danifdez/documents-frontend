import { onUnmounted } from 'vue';
const guards = new Set<() => Promise<boolean>>();
export function usePendingWrites(check: () => Promise<boolean>) {
  guards.add(check);
  onUnmounted(() => guards.delete(check));
}
export async function finishPendingWrites() {
  for (const guard of guards) if (!(await guard())) return false;
  return true;
}
