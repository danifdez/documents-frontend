import type { IconName } from '../components/ui/appIconPaths';

export interface Section {
  name: string;
  icon: IconName;
  path: string;
  feature?: string;
}

export const sections: Section[] = [
  { name: 'Home', icon: 'home', path: '/' },
  { name: 'Explorer', icon: 'folder', path: '/project' },
  { name: 'Knowledge base', icon: 'book', path: '/knowledge-base', feature: 'knowledge_base' },
  { name: 'Relationships', icon: 'graph', path: '/relationships', feature: 'relationships' },
  { name: 'Datasets', icon: 'dataset', path: '/datasets', feature: 'datasets' },
  { name: 'Bibliography', icon: 'library', path: '/bibliography', feature: 'bibliography' },
];

export function sectionFor(path: string) {
  if (/^\/project\/\d+\/bibliography/.test(path)) return '/bibliography';
  if (/^\/(project|thread|document|resource|canvas|timeline)\//.test(path)) return '/project';
  return sections.find((s) => path === s.path || path.startsWith(s.path + '/'))?.path;
}
