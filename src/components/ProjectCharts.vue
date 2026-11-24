<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { BarChart, PieChart } from "echarts/charts";
import { GridComponent, LegendComponent, TooltipComponent } from "echarts/components";
import { LabelLayout } from "echarts/features";
import { init, use, type EChartsCoreOption, type EChartsType } from "echarts/core";
import { SVGRenderer } from "echarts/renderers";
import type { BreakdownItem } from "@/types/analysis";
import { groupBreakdownItems } from "@/utils/chart-data";
import { formatNumber, formatPercentage } from "@/utils/formatters";

defineOptions({ name: "ProjectCharts" });

const props = defineProps<{
    languages: BreakdownItem[];
    extensions: BreakdownItem[];
    isDark: boolean;
}>();

use([BarChart, PieChart, GridComponent, LegendComponent, TooltipComponent, LabelLayout, SVGRenderer]);

const barContainer = ref<HTMLElement>();
const pieContainer = ref<HTMLElement>();
const maximumChartItems = ref(8);
let barChart: EChartsType | undefined;
let pieChart: EChartsType | undefined;
let resizeObserver: ResizeObserver | undefined;

interface TooltipDatum {
    marker?: string;
    name?: string;
    percent?: number;
    value?: number | string;
}

function tooltipDatum(params: unknown): TooltipDatum | undefined {
    const datum = Array.isArray(params) ? params[0] : params;
    return datum && typeof datum === "object" ? datum as TooltipDatum : undefined;
}

function themeColors() {
    return props.isDark
        ? {
            text: "#f7f3e8",
            muted: "#b5ad9b",
            line: "#383329",
            surface: "#171714",
            surfaceMuted: "#23211b"
        }
        : {
            text: "#17171c",
            muted: "#6c6c78",
            line: "#deded8",
            surface: "#ffffff",
            surfaceMuted: "#f0f0eb"
        };
}

function barOption(): EChartsCoreOption {
    const colors = themeColors();
    const items = groupBreakdownItems(props.languages, maximumChartItems.value);
    const isCompact = maximumChartItems.value < 8;

    return {
        animationDuration: 550,
        textStyle: { color: colors.text, fontFamily: "Roboto" },
        grid: { top: 24, right: isCompact ? 10 : 18, bottom: 58, left: isCompact ? 52 : 62 },
        tooltip: {
            trigger: "axis",
            axisPointer: { type: "shadow" },
            formatter: (params: unknown) => {
                const datum = tooltipDatum(params);
                const value = Number(datum?.value ?? 0);
                return `${datum?.marker ?? ""}${datum?.name ?? ""}<br/><strong>${formatNumber(value)}</strong> líneas`;
            },
            backgroundColor: colors.surfaceMuted,
            borderColor: colors.line,
            textStyle: { color: colors.text, fontFamily: "Roboto" }
        },
        xAxis: {
            type: "category",
            data: items.map((item) => item.label),
            axisLine: { lineStyle: { color: colors.line } },
            axisTick: { show: false },
            axisLabel: {
                color: colors.muted,
                interval: 0,
                margin: 14,
                overflow: "truncate",
                width: 82
            }
        },
        yAxis: {
            type: "value",
            minInterval: 1,
            axisLabel: { color: colors.muted, formatter: (value: number) => formatNumber(value) },
            axisLine: { show: false },
            axisTick: { show: false },
            splitLine: { lineStyle: { color: colors.line, opacity: 0.55 } }
        },
        series: [{
            type: "bar",
            data: items.map((item) => ({ value: item.lines, itemStyle: { color: item.color } })),
            barMaxWidth: 52,
            showBackground: true,
            backgroundStyle: { color: colors.surfaceMuted, borderRadius: [6, 6, 0, 0] },
            itemStyle: { borderRadius: [6, 6, 0, 0] }
        }]
    };
}

function pieOption(): EChartsCoreOption {
    const colors = themeColors();
    const items = groupBreakdownItems(props.extensions, maximumChartItems.value);
    const isCompact = maximumChartItems.value < 8;

    return {
        animationDuration: 650,
        color: items.map((item) => item.color),
        textStyle: { color: colors.text, fontFamily: "Roboto" },
        tooltip: {
            trigger: "item",
            formatter: (params: unknown) => {
                const datum = tooltipDatum(params);
                const value = Number(datum?.value ?? 0);
                return `${datum?.marker ?? ""}${datum?.name ?? ""}<br/><strong>${formatNumber(value)}</strong> líneas · ${formatPercentage(datum?.percent ?? 0)}`;
            },
            backgroundColor: colors.surfaceMuted,
            borderColor: colors.line,
            textStyle: { color: colors.text, fontFamily: "Roboto" }
        },
        legend: {
            type: "scroll",
            bottom: 0,
            left: "center",
            data: items.map((item) => item.label),
            icon: "circle",
            itemWidth: 9,
            itemHeight: 9,
            itemGap: 16,
            formatter: (name: string) => {
                const item = items.find((candidate) => candidate.label === name);
                return item ? `${name}  ${formatPercentage(item.percentage)}` : name;
            },
            textStyle: { color: colors.muted, fontFamily: "Roboto", fontSize: 12 },
            pageTextStyle: { color: colors.muted },
            pageIconColor: colors.text,
            pageIconInactiveColor: colors.line
        },
        series: [{
            type: "pie",
            radius: isCompact ? "52%" : "60%",
            center: ["50%", "43%"],
            minAngle: 3,
            padAngle: 1,
            stillShowZeroSum: false,
            label: {
                color: colors.muted,
                fontFamily: "Roboto",
                fontSize: isCompact ? 10 : 11,
                formatter: "{b}\n{d}%"
            },
            labelLine: { lineStyle: { color: colors.line } },
            labelLayout: { hideOverlap: true },
            itemStyle: {
                borderColor: colors.surface,
                borderWidth: 2,
                borderRadius: 3
            },
            emphasis: { scaleSize: 7 },
            data: items.map((item) => ({ value: item.lines, name: item.label, itemStyle: { color: item.color } }))
        }]
    };
}

function renderCharts(): void {
    barChart?.setOption(barOption(), { notMerge: true });
    pieChart?.setOption(pieOption(), { notMerge: true });
}

function updateResponsiveLimit(): void {
    const availableWidth = Math.min(
        barContainer.value?.clientWidth ?? Number.POSITIVE_INFINITY,
        pieContainer.value?.clientWidth ?? Number.POSITIVE_INFINITY
    );
    maximumChartItems.value = availableWidth < 480 ? 5 : 8;
}

onMounted(async () => {
    await nextTick();

    if (!barContainer.value || !pieContainer.value) {
        return;
    }

    barChart = init(barContainer.value, undefined, { renderer: "svg" });
    pieChart = init(pieContainer.value, undefined, { renderer: "svg" });
    updateResponsiveLimit();
    renderCharts();

    resizeObserver = new ResizeObserver(() => {
        const previousLimit = maximumChartItems.value;
        updateResponsiveLimit();
        if (previousLimit !== maximumChartItems.value) {
            renderCharts();
        }
        barChart?.resize();
        pieChart?.resize();
    });
    resizeObserver.observe(barContainer.value);
    resizeObserver.observe(pieContainer.value);
});

watch(
    () => [props.languages, props.extensions, props.isDark],
    async () => {
        await nextTick();
        renderCharts();
    },
    { deep: true }
);

onBeforeUnmount(() => {
    resizeObserver?.disconnect();
    barChart?.dispose();
    pieChart?.dispose();
});
</script>

<template>
    <section class="charts-grid" aria-label="Gráficos del análisis">
        <article class="panel chart-panel">
            <header class="chart-heading">
                <div><span>Comparativa</span><h2>Líneas por lenguaje</h2></div>
                <UBadge color="neutral" variant="soft">
                    Top {{ formatNumber(Math.min(languages.length, maximumChartItems)) }}
                </UBadge>
            </header>
            <div
                ref="barContainer"
                class="chart-canvas"
                role="img"
                aria-label="Gráfico de barras con las líneas de código por lenguaje"
            ></div>
        </article>

        <article class="panel chart-panel">
            <header class="chart-heading">
                <div><span>Proporción</span><h2>Distribución por extensión</h2></div>
                <UBadge color="neutral" variant="soft">
                    Top {{ formatNumber(Math.min(extensions.length, maximumChartItems)) }}
                </UBadge>
            </header>
            <div
                ref="pieContainer"
                class="chart-canvas"
                role="img"
                aria-label="Gráfico circular con la distribución de líneas por extensión"
            ></div>
        </article>
    </section>
</template>
