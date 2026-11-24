import { mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import FileReportTable from "@/components/FileReportTable.vue";
import type { FileAnalysis } from "@/types/analysis";

const stubs = {
    UButton: { template: "<button v-bind='$attrs' @click='$emit(\"click\")'><slot /></button>" },
    TruncatedText: {
        props: ["text", "as"],
        template: "<component :is='as || \"span\"'>{{ text }}</component>"
    }
};

function makeFile(index: number, overrides: Partial<FileAnalysis> = {}): FileAnalysis {
    const language = index % 2 === 0 ? "TypeScript" : "Vue";
    const extension = language === "TypeScript" ? "ts" : "vue";
    return {
        id: `file-${index}`,
        path: `src/folder/file-${String(index).padStart(2, "0")}.${extension}`,
        name: `file-${String(index).padStart(2, "0")}.${extension}`,
        extension,
        language,
        color: language === "TypeScript" ? "#3178c6" : "#42b883",
        lines: index * 1_000,
        size: index * 100,
        percentage: index,
        ...overrides
    };
}

function mountTable(files = Array.from({ length: 16 }, (_, index) => makeFile(index + 1))) {
    return mount(FileReportTable, {
        props: { files, archiveName: "mi-proyecto.zip" },
        global: { stubs }
    });
}

function buttonByText(wrapper: ReturnType<typeof mountTable>, text: string) {
    const button = wrapper.findAll("button").find((item) => item.text().includes(text));
    if (!button) {
        throw new Error(`No se encontró el botón ${text}`);
    }
    return button;
}

describe("FileReportTable", () => {
    let clickedDownloads: string[];
    let createObjectURL: ReturnType<typeof vi.fn>;
    let revokeObjectURL: ReturnType<typeof vi.fn>;

    beforeEach(() => {
        clickedDownloads = [];
        createObjectURL = vi.fn(() => "blob:report");
        revokeObjectURL = vi.fn();
        vi.stubGlobal("URL", {
            ...URL,
            createObjectURL,
            revokeObjectURL
        });
        vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
            clickedDownloads.push(this.download);
        });
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    it("ordena inicialmente por líneas, limita resultados y permite mostrar más", async () => {
        const wrapper = mountTable();

        expect(wrapper.findAll("tbody tr")).toHaveLength(15);
        expect(wrapper.get("tbody tr").text()).toContain("file-16.ts");
        expect(wrapper.text()).toContain("16 resultados");

        await buttonByText(wrapper, "Mostrar más archivos").trigger("click");
        expect(wrapper.findAll("tbody tr")).toHaveLength(16);
    });

    it("busca por ruta o lenguaje y muestra el estado sin coincidencias", async () => {
        const wrapper = mountTable([makeFile(1), makeFile(2), makeFile(3)]);
        const search = wrapper.get("input[type='search']");

        await search.setValue("file-02");
        expect(wrapper.findAll("tbody tr")).toHaveLength(1);
        expect(wrapper.text()).toContain("file-02.ts");

        await search.setValue("rust");
        expect(wrapper.findAll("tbody tr")).toHaveLength(0);
        expect(wrapper.text()).toContain("Sin coincidencias");
    });

    it("filtra por lenguaje y cambia la dirección de ordenamiento", async () => {
        const wrapper = mountTable([makeFile(1), makeFile(2), makeFile(3)]);

        await wrapper.get("select").setValue("Vue");
        expect(wrapper.findAll("tbody tr")).toHaveLength(2);
        expect(wrapper.text()).toContain("2 resultados");

        await buttonByText(wrapper, "Líneas").trigger("click");
        expect(wrapper.get("tbody tr").text()).toContain("file-01.vue");
    });

    it("exporta CSV y TXT con fecha y hora UTC en el nombre", async () => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date("2026-11-24T13:14:15.000Z"));
        const wrapper = mountTable([makeFile(1)]);

        await buttonByText(wrapper, "Exportar CSV").trigger("click");
        await buttonByText(wrapper, "Exportar TXT").trigger("click");

        expect(clickedDownloads).toEqual([
            "mi-proyecto-reporte_2026-11-24T13-14-15Z.csv",
            "mi-proyecto-reporte_2026-11-24T13-14-15Z.txt"
        ]);
        expect(createObjectURL).toHaveBeenCalledTimes(2);
        expect(revokeObjectURL).toHaveBeenCalledWith("blob:report");
    });
});
