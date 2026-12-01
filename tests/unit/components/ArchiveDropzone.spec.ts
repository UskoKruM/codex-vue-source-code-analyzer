import { mount } from "@vue/test-utils";
import { describe, expect, it, vi } from "vitest";
import ArchiveDropzone from "@/components/ArchiveDropzone.vue";

const global = {
    stubs: {
        UButton: { template: "<button><slot /></button>" },
        UProgress: { template: "<div data-test='progress'></div>" }
    }
};

describe("ArchiveDropzone", () => {
    it("emits a selected archive", async () => {
        const wrapper = mount(ArchiveDropzone, {
            props: { status: "idle", progress: 0, errorMessage: "" },
            global
        });
        const file = new File(["zip"], "project.zip", { type: "application/zip" });
        const input = wrapper.get("input[type='file']");

        Object.defineProperty(input.element, "files", { value: [file], configurable: true });
        await input.trigger("change");

        expect(wrapper.emitted("select")?.[0]).toEqual([file]);
    });

    it("emits an archive dropped onto the dropzone", async () => {
        const wrapper = mount(ArchiveDropzone, {
            props: { status: "idle", progress: 0, errorMessage: "" },
            global
        });
        const file = new File(["zip"], "dropped-project.zip", { type: "application/zip" });

        await wrapper.get("[role='button']").trigger("drop", { dataTransfer: { files: [file] } });

        expect(wrapper.emitted("select")?.[0]).toEqual([file]);
    });

    it("shows progress and errors with accessible feedback", () => {
        const processing = mount(ArchiveDropzone, {
            props: { status: "extracting", progress: 64, errorMessage: "" },
            global
        });
        expect(processing.text()).toContain("Extrayendo y filtrando código");
        expect(processing.text()).toContain("64%");

        const failed = mount(ArchiveDropzone, {
            props: { status: "error", progress: 0, errorMessage: "Formato no compatible." },
            global
        });
        expect(failed.get("[role='alert']").text()).toContain("Formato no compatible.");
    });

    it("permite cancelar un análisis en curso", async () => {
        const wrapper = mount(ArchiveDropzone, {
            props: { status: "extracting", progress: 64, errorMessage: "" },
            global
        });

        await wrapper.get(".cancel-analysis").trigger("click");

        expect(wrapper.emitted("cancel")).toHaveLength(1);
    });

    it("muestra el estado completado", () => {
        const wrapper = mount(ArchiveDropzone, {
            props: { status: "complete", progress: 100, errorMessage: "" },
            global
        });

        expect(wrapper.text()).toContain("¡Análisis completado!");
        expect(wrapper.text()).toContain("Analizar otro archivo");
    });

    it("ignora selecciones y archivos soltados mientras procesa", async () => {
        const wrapper = mount(ArchiveDropzone, {
            props: { status: "analyzing", progress: 94, errorMessage: "" },
            global
        });
        const file = new File(["zip"], "project.zip", { type: "application/zip" });
        const input = wrapper.get("input[type='file']");
        Object.defineProperty(input.element, "files", { value: [file], configurable: true });

        await input.trigger("change");
        await wrapper.get(".dropzone").trigger("drop", { dataTransfer: { files: [file] } });

        expect(wrapper.emitted("select")).toBeUndefined();
        expect(wrapper.get(".dropzone").attributes("role")).toBeUndefined();
        expect(wrapper.get(".dropzone").attributes("tabindex")).toBeUndefined();
        expect(wrapper.get(".cancel-analysis").attributes("disabled")).toBeUndefined();
    });

    it("abre el selector con clic y teclado cuando está disponible", async () => {
        const wrapper = mount(ArchiveDropzone, {
            props: { status: "idle", progress: 0, errorMessage: "" },
            global
        });
        const input = wrapper.get("input[type='file']");
        const click = vi.spyOn(input.element as HTMLInputElement, "click").mockImplementation(() => undefined);

        await wrapper.get("[role='button']").trigger("click");
        await wrapper.get("[role='button']").trigger("keydown.enter");
        await wrapper.get("[role='button']").trigger("keydown.space");

        expect(click).toHaveBeenCalledTimes(3);
    });
});
