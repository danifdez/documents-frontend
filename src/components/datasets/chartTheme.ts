import { Chart, registerables, type CartesianScaleOptions, type Plugin } from 'chart.js';

// Chart.js paints into a canvas, so CSS theme changes do not recolor existing ticks.
const observers = new WeakMap<Chart, MutationObserver>();
const theme: Plugin = {
  id: 'documentsTheme',
  afterInit(chart) {
    const observer = new MutationObserver(() => chart.update('none'));
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    observers.set(chart, observer);
  },
  beforeUpdate(chart) {
    const style = getComputedStyle(chart.canvas);
    const text = style.getPropertyValue('--color-text-secondary').trim();
    const line = style.getPropertyValue('--color-border').trim();
    if (!text || !line) return;
    if (chart.options.plugins?.legend?.labels) chart.options.plugins.legend.labels.color = text;
    for (const scale of Object.values(chart.scales)) {
      const options = scale.options as CartesianScaleOptions;
      if (options.ticks) options.ticks.color = text;
      if (options.title) options.title.color = text;
      if (options.grid) options.grid.color = line;
      if (options.border) options.border.color = line;
    }
  },
  afterDestroy(chart) {
    observers.get(chart)?.disconnect();
    observers.delete(chart);
  },
};
Chart.register(...registerables, theme);
export { Chart };
