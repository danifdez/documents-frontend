import { inject, type InjectionKey } from 'vue';
import { workspaceKey } from '../services/workspaceScope';
import { useAuthStore } from '../store/authStore';

export const contentPath = /^\/(document|resource|datasets|canvas|timeline)\/\d+$/;
export function canOpenPath(path: string, enabled: (key: string) => boolean) {
  if (!contentPath.test(path)) return false;
  const type = path.split('/')[1];
  return type === 'document' || type === 'resource' || enabled(type === 'timeline' ? 'timelines' : type);
}
export interface PaneInfo {
  name: string;
  threadId?: number;
  projectId?: number;
}
interface PaneContext {
  active: () => boolean;
  closeTarget?: (element: HTMLElement | null) => void;
  removed: () => void;
  describe: (info: PaneInfo) => void;
  beforeClose: (check: () => Promise<boolean>) => void;
  beside: (path: string) => void;
}
export const paneKey: InjectionKey<PaneContext> = Symbol('pane');
export function usePane() {
  return inject(paneKey, null);
}
export function sessionKey(projectId?: number) {
  const account = useAuthStore().user?.id ?? 'local';
  return workspaceKey('panels-v1-' + account + '-' + (projectId || 'home'));
}
export interface Session {
  paths: { path: string; group: number }[];
  active: string;
  visible?:string[];
  zoom?:boolean;
  collapsed?:boolean;
  width: number;
}
export function readSession(key: string): Session | null {
  try {
    const data: Session = JSON.parse(localStorage.getItem(key) || 'null');
    if (!data || !Array.isArray(data.paths) || !data.paths.some((t) => t.path === data.active)) return null;
    if (!data.paths.every((t) => contentPath.test(t.path) && [0, 1, 2].includes(t.group))) return null;
    return data;
  } catch {
    return null;
  }
}
