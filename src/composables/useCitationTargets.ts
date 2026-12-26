import { inject, provide, shallowReactive, onUnmounted, type InjectionKey } from 'vue';

export interface SelectionEdit {
  original: string;
  replace: (replacement: string) => boolean;
}

export interface CitationTarget {
  selection?: () => SelectionEdit | null;
  name: () => string;
  insert: (text: string, label: string, href: string) => boolean;
}
const targetsKey: InjectionKey<Set<CitationTarget>> = Symbol('citation-targets');

export function provideCitationTargets() {
  provide(targetsKey, shallowReactive(new Set<CitationTarget>()));
}
export function registerCitationTarget(target: CitationTarget) {
  const targets = inject(targetsKey, null);
  targets?.add(target);
  onUnmounted(() => targets?.delete(target));
}
export function useCitationTargets() {
  return inject(targetsKey, null);
}
