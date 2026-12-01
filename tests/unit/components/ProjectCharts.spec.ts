import { flushPromises, mount } from "@vue/test-utils";
import { nextTick } from "vue";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const echarts = vi.hoisted(() => ({
    charts: [] as Array<{
        dispose: ReturnType<typeof vi.fn>;
        resize: ReturnType<typeof vi.fn>;
        setOption: ReturnType<typeof vi.fn>;
    }>,
    init: vi.fn(),
    use: vi.fn()
}));

vi.mock("echarts/core", () => ({
    init: echarts.init,
    use: echarts.use
}));
vi.mock("echarts/charts", () => ({ BarChart: {}, PieChart: {} }));
vi.mock("echarts/components", () => ({ GridComponent: {}, LegendComponent: {}, TooltipComponent: {} }));
vi.mock("echarts/features", () => ({ LabelLayout: {} }));
vi.mock("echarts/renderers", () => ({ SVGRenderer: {} }));

import ProjectCharts from "@/components/ProjectCharts.vue";
import type { BreakdownItem } from "@/types/analysis";

const items: BreakdownItem[] = Array.from({ length: 9 }, (_, index) => ({
    label: `Lenguaje ${index + 1}`,
    color: `#00000${index}`,
    lines: 1_000 - index,
    files: index + 1,
    percentage: 10
}));

let resizeCallback: ResizeObserverCallback;
const disconnect = vi.fn();
const observe = vi.fn();

describe("ProjectCharts", () => {
    beforeEach(() => {
        echarts.charts.length = 0;
        echarts.init.mockImplementation(() => {
            const chart = { dispose: vi.fn(), resize: vi.fn(), setOption: vi.fn() };
            echarts.charts.push(chart);
            return chart;
        });
        vi.stubGlobal(
            "ResizeObserver",
            class {
                constructor(callback: ResizeObserverCallback) {
                    resizeCallback = callback;
                }

                disconnect = disconnect;
                observe = observe;
            }
        );
    });

    afterEach(() => {
        disconnect.mockReset();
        observe.mockReset();
    });

    it("renderiza ambos gráficos, agrupa categorías y libera sus recursos", async () => {
        const wrapper = mount(ProjectCharts, {
            props: { extensions: items, isDark: false, languages: items },
            global: { stubs: { UBadge: { template: "<span><slot /></span>" } } }
        });
        await flushPromises();

        expect(echarts.init).toHaveBeenCalledTimes(2);
        expect(echarts.init).toHaveBeenCalledWith(expect.any(HTMLElement), undefined, { renderer: "svg" });
        expect(observe).toHaveBeenCalledTimes(2);
        expect(wrapper.text()).toContain("Top 5");

        const barOption = echarts.charts[0]?.setOption.mock.calls[0]?.[0] as {
            series: Array<{ data: unknown[] }>;
            tooltip: { formatter: (params: unknown) => string };
            xAxis: { data: string[] };
        };
        expect(barOption.xAxis.data).toEqual(["Lenguaje 1", "Lenguaje 2", "Lenguaje 3", "Lenguaje 4", "Others"]);
        expect(barOption.series[0]?.data).toHaveLength(5);
        expect(barOption.tooltip.formatter([{ marker: "•", name: "TypeScript", value: 1_000 }])).toContain("1,000");

        const pieOption = echarts.charts[1]?.setOption.mock.calls[0]?.[0] as {
            tooltip: { formatter: (params: unknown) => string };
        };
        expect(pieOption.tooltip.formatter({ name: ".ts", percent: 12.34, value: 500 })).toContain("12.3%");

        wrapper.unmount();
        expect(disconnect).toHaveBeenCalledOnce();
        expect(echarts.charts[0]?.dispose).toHaveBeenCalledOnce();
        expect(echarts.charts[1]?.dispose).toHaveBeenCalledOnce();
    });

    it("reacciona al ancho disponible y a cambios de tema", async () => {
        const wrapper = mount(ProjectCharts, {
            props: { extensions: items, isDark: false, languages: items },
            global: { stubs: { UBadge: { template: "<span><slot /></span>" } } }
        });
        await flushPromises();

        for (const container of wrapper.findAll(".chart-canvas")) {
            Object.defineProperty(container.element, "clientWidth", { configurable: true, value: 720 });
        }
        resizeCallback([], {} as ResizeObserver);
        await nextTick();

        expect(wrapper.text()).toContain("Top 8");
        expect(echarts.charts[0]?.resize).toHaveBeenCalledOnce();
        expect(echarts.charts[1]?.resize).toHaveBeenCalledOnce();

        await wrapper.setProps({ isDark: true });
        await flushPromises();
        const latestOption = echarts.charts[0]?.setOption.mock.calls.at(-1)?.[0] as {
            textStyle: { color: string };
            xAxis: { data: string[] };
        };
        expect(latestOption.textStyle.color).toBe("#f7f3e8");
        expect(latestOption.xAxis.data).toHaveLength(8);
    });
});
