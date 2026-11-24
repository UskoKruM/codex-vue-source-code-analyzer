import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import AnalysisSummary from "@/components/AnalysisSummary.vue";
import AppHeader from "@/components/AppHeader.vue";
import BreakdownPanel from "@/components/BreakdownPanel.vue";
import LanguageOverview from "@/components/LanguageOverview.vue";
import type { BreakdownItem, ProjectAnalysis } from "@/types/analysis";

const stubs = {
    UBadge: { template: "<span><slot /></span>" },
    UButton: { template: "<button v-bind='$attrs'><slot /></button>" }
};

const breakdown: BreakdownItem[] = [
    { label: "TypeScript", color: "#3178c6", lines: 7_561, files: 2, percentage: 75.61 },
    { label: "Vue", color: "#42b883", lines: 2_439, files: 1, percentage: 24.39 }
];

const analysis: ProjectAnalysis = {
    archiveName: "project.zip",
    archiveSize: 4_400,
    analyzedAt: "2026-01-01T00:00:00.000Z",
    totalLines: 10_000,
    totalFiles: 3,
    ignoredFiles: 1_234,
    languages: breakdown,
    extensions: breakdown.map((item) => ({ ...item, label: item.label.toLowerCase(), extension: item.label.toLowerCase() })),
    files: []
};

describe("componentes de presentación del análisis", () => {
    it("presenta todas las métricas con formato legible", () => {
        const wrapper = mount(AnalysisSummary, { props: { analysis } });

        expect(wrapper.text()).toContain("10,000");
        expect(wrapper.text()).toContain("1,234 archivos omitidos");
        expect(wrapper.text()).toContain("2 extensiones únicas");
        expect(wrapper.text()).toContain("4.3 KB");
    });

    it("expone una acción y etiqueta accesible correcta para cambiar el tema", async () => {
        const wrapper = mount(AppHeader, {
            props: { appName: "Source Code Analyzer", isDark: true },
            global: { stubs }
        });

        expect(wrapper.get("a").attributes("aria-label")).toBe("Source Code Analyzer, inicio");
        expect(wrapper.get("button").attributes("aria-label")).toBe("Activar modo claro");
        await wrapper.get("button").trigger("click");
        expect(wrapper.emitted("toggleTheme")).toHaveLength(1);
    });

    it("muestra singular, plural y cifras formateadas en el desglose", () => {
        const wrapper = mount(BreakdownPanel, {
            props: { eyebrow: "Composición", title: "Por lenguaje", items: breakdown },
            global: { stubs }
        });

        expect(wrapper.text()).toContain("2 en total");
        expect(wrapper.text()).toContain("2 archivos");
        expect(wrapper.text()).toContain("1 archivo");
        expect(wrapper.text()).toContain("7,561");
        expect(wrapper.text()).toContain("75.6%");
    });

    it("agrupa en Otros los lenguajes que no caben y genera un resumen accesible", () => {
        const items = Array.from({ length: 10 }, (_, index): BreakdownItem => ({
            label: `Lenguaje ${index + 1}`,
            color: `#00000${index}`,
            lines: 100 - index,
            files: 1,
            percentage: 10
        }));
        const wrapper = mount(LanguageOverview, {
            props: { items },
            global: { stubs }
        });

        expect(wrapper.text()).toContain("10 detectados");
        expect(wrapper.findAll(".github-language-legend li")).toHaveLength(8);
        expect(wrapper.text()).toContain("Otros");
        expect(wrapper.get("[role='img']").attributes("aria-label")).toContain("Otros: 30%");
    });
});
