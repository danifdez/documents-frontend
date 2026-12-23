import type { ChartConfiguration } from 'chart.js';
import type { DatasetChartType, StatsResult } from './useDatasets';

type DatasetChartData = NonNullable<StatsResult['chartData']>;

function scatterConfiguration(data: DatasetChartData, label: string): ChartConfiguration | undefined {
    if (!data.points) return undefined;
    return {
        type: 'scatter',
        data: { datasets: [{
            label,
            data: data.points,
            backgroundColor: 'rgba(99, 102, 241, 0.5)',
            pointRadius: 4,
        }] },
    };
}

type UnsupportedChartType = 'none' | 'box' | 'heatmap' | 'stacked_bar';

function isUnsupportedChartType(chartType: DatasetChartType): chartType is UnsupportedChartType {
    return chartType === 'none' || chartType === 'box' || chartType === 'heatmap' || chartType === 'stacked_bar';
}

function seriesBackgroundColor(labels: string[], coloredSlices: boolean): string | string[] {
    if (!coloredSlices) return 'rgba(99, 102, 241, 0.6)';
    return labels.map((_, index) => `hsla(${index * 360 / labels.length}, 70%, 60%, 0.7)`);
}

function seriesLineStyle(chartType: DatasetChartType) {
    if (chartType === 'line') {
        return { borderColor: 'rgba(99, 102, 241, 0.8)', borderWidth: 2, fill: false, tension: 0.3 };
    }
    return { borderWidth: 1 };
}

export function seriesConfiguration(
    chartType: DatasetChartType | undefined,
    data: DatasetChartData,
    label: string,
    colorDoughnut = false,
): ChartConfiguration | undefined {
    if (!chartType || isUnsupportedChartType(chartType)) {
        return undefined;
    }
    if (!data.labels || !data.values) return undefined;

    const labels = data.labels;
    const coloredSlices = chartType === 'pie' || (colorDoughnut && chartType === 'doughnut');
    const backgroundColor = seriesBackgroundColor(labels, coloredSlices);

    return {
        type: chartType === 'histogram' ? 'bar' : chartType,
        data: { labels, datasets: [{ label, data: data.values, backgroundColor, ...seriesLineStyle(chartType) }] },
    };
}

export function datasetChartConfiguration(result: StatsResult, colorDoughnut = false): ChartConfiguration | undefined {
    const { chartData, chartType, title, yLabel } = result;
    if (!chartData) return undefined;
    if (chartType === 'scatter' && chartData.points) return scatterConfiguration(chartData, title || 'Data');
    return seriesConfiguration(chartType, chartData, yLabel || title || 'Value', colorDoughnut);
}
