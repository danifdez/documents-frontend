<template>
  <div class="flex flex-col min-h-0 gap-3 text-sm text-text-primary">
    <div class="flex items-center justify-between gap-2">
      <select
        aria-label="Agenda scope"
        :value="scopeId ?? ''"
        class="min-w-0 flex-1 truncate bg-surface border border-border rounded-md px-2 py-1.5"
        @change="changeScope"
      >
        <option value="">Workspace</option>
        <option v-if="project" :value="project.id">{{ project.name }}</option>
      </select>
      <button class="btn-primary shrink-0" @click="emit('create', date)">+ Event</button>
    </div>
    <div v-if="missed.items.length" class="border-b border-border pb-2">
      <button class="text-accent text-xs" :aria-expanded="alerts" @click="alerts = !alerts">
        {{ missed.items.length }} missed {{ missed.items.length === 1 ? 'alert' : 'alerts' }} ·
        {{ alerts ? 'Hide' : 'Review' }}
      </button>
      <div v-if="alerts" class="max-h-32 overflow-auto">
        <button
          v-for="alarm in missed.items"
          :key="alarm.eventId + '-' + alarm.occurrenceStart"
          class="flex w-full justify-between gap-2 text-left py-1 hover:text-accent"
          @click="emit('alarm', alarm.eventId, alarm.occurrenceStart)"
        >
          <span class="truncate">{{ alarm.alarmLabel || alarm.title }}</span>
          <small class="shrink-0">{{ new Date(alarm.occurrenceStart).toLocaleDateString() }}</small>
        </button>
      </div>
    </div>
    <div class="flex items-center gap-2">
      <button class="px-2" aria-label="Previous week" @click="emit('select', shift(date, -7))">‹</button>
      <strong class="mr-auto text-sm">{{
        date.toLocaleDateString('en', { month: 'long', year: 'numeric' })
      }}</strong>
      <button class="text-xs text-accent" @click="emit('select', new Date())">Today</button>
      <button class="px-2" aria-label="Next week" @click="emit('select', shift(date, 7))">›</button>
    </div>
    <div class="grid grid-cols-7 border-b border-border pb-3 gap-1">
      <button
        v-for="d in week"
        :key="d.toDateString()"
        :aria-pressed="sameDay(d, date)"
        :aria-label="d.toDateString()"
        class="rounded-md py-1"
        :class="sameDay(d, date) ? 'bg-accent text-white' : 'hover:bg-surface-hover'"
        @click="emit('select', d)"
      >
        <span class="block text-[11px]">{{ d.toLocaleDateString('en', { weekday: 'short' }) }}</span>{{
          d.getDate()
        }}
      </button>
    </div>
    <p v-if="loading" role="status">Loading events…</p>
    <button v-else-if="failed" class="btn-secondary" @click="emit('retry')">
      Could not load events · Retry
    </button>
    <div v-else class="overflow-y-auto min-h-0">
      <section v-for="day in groups" :key="day.date.toDateString()" class="mb-3">
        <h4 class="font-semibold mb-1 text-xs">
          {{ day.date.toLocaleDateString('en', { weekday: 'long', day: 'numeric', month: 'short' }) }}
        </h4>
        <p v-if="!day.events.length" class="text-xs py-1 text-text-muted">No events scheduled</p>
        <button
          v-for="event in day.events"
          :key="event.id + '-' + start(event)"
          @click="emit('open', event)"
          class="w-full flex items-start gap-2 py-2 text-left hover:bg-surface-hover rounded-md"
        >
          <span class="text-xs tabular-nums w-12 shrink-0">{{
            event.allDay
              ? 'All day'
              : new Date(start(event)).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
          }}</span>
          <span
            class="border-l-[3px] pl-2 min-w-0 break-words"
            :style="{ borderColor: event.color || 'var(--color-accent)' }"
          >
            <span :class="{ 'line-through': event.completed }">{{ event.title }}</span>
            <small v-if="!scopeId && event.project" class="block text-text-muted">{{
              event.project.name
            }}</small>
          </span>
        </button>
      </section>
    </div>
    <RouterLink
      class="text-xs text-accent hover:underline"
      :to="scopeId ? '/project/' + scopeId + '/calendar' : '/calendar'"
      @click="emit('close')"
      >Open full calendar ↗</RouterLink
    >
  </div>
</template>
<script setup lang="ts">
import { computed, ref } from 'vue';
import type { CalendarEvent } from '../../types/CalendarEvent';
import { useMissedAlarmsStore } from '../../store/missedAlarmsStore';
const props = defineProps<{
  date: Date;
  events: CalendarEvent[];
  project?: { id: number; name: string } | null;
  scopeId: number | null;
  loading: boolean;
  failed: boolean;
}>();
const emit = defineEmits<{
  select: [Date];
  create: [Date];
  open: [CalendarEvent];
  scope: [number | null];
  alarm: [number, string];
  retry: [];
  close: [];
}>();
const alerts = ref(false);
const missed = useMissedAlarmsStore();
function changeScope(event: Event) {
  const value = (event.target as HTMLSelectElement).value;
  emit('scope', value ? Number(value) : null);
}
function shift(day: Date, offset: number) {
  const result = new Date(day);
  result.setDate(result.getDate() + offset);
  return result;
}
const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();
const week = computed(() =>
  Array.from({ length: 7 }, (_, i) => shift(props.date, i - ((props.date.getDay() + 6) % 7))),
);
const start = (event: CalendarEvent) => event.occurrenceStart || event.startDate;
const groups = computed(() => {
  const ordered = [...props.events].sort((a, b) => Date.parse(start(a)) - Date.parse(start(b)));
  return Array.from({ length: 7 }, (_, i) => {
    const date = shift(props.date, i);
    const midnight = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
    return {
      date,
      events: ordered.filter(
        (event) =>
          sameDay(new Date(start(event)), date) ||
          (Date.parse(start(event)) < midnight &&
            Date.parse(event.occurrenceEnd || event.endDate || '') > midnight),
      ),
    };
  }).filter((g, i) => !i || g.events.length);
});
</script>
