import type { TimelineEvent } from '../../types/timeline';

export function timelineMarkers(events: TimelineEvent[], selected: string | null) {
  const groups = new Map<string, TimelineEvent[]>();
  for (const event of events) {
    const group = groups.get(event.date);
    if (group) group.push(event);
    else groups.set(event.date, [event]);
  }
  return Array.from(groups.values(), group => {
    const index = group.findIndex(event => event.id === selected);
    const current = group[Math.max(0, index)];
    const next = group[(index + 1) % group.length];
    const label = group.length === 1 ? 'Edit event: ' + current.title
      : `${group.length} events on ${current.date}. Next event: ${next.title}`;
    return { current, next, label, count: group.length };
  });
}
