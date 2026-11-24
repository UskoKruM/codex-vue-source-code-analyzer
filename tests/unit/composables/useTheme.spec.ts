import { mount } from "@vue/test-utils";
import { defineComponent, nextTick } from "vue";
import { beforeEach, describe, expect, it, vi } from "vitest";

async function mountTheme() {
    const { useTheme } = await import("@/composables/useTheme");
    return mount(
        defineComponent({
            setup() {
                return useTheme();
            },
            template: "<button @click='toggleTheme'>{{ theme }}</button>"
        })
    );
}

describe("useTheme", () => {
    beforeEach(() => {
        vi.resetModules();
        vi.useRealTimers();
        document.documentElement.classList.remove("dark");
        document.documentElement.classList.remove("theme-transition");
        document.documentElement.style.colorScheme = "";
        vi.stubGlobal("matchMedia", vi.fn(() => ({ matches: false })));
    });

    it("toggles the theme and persists the choice", async () => {
        const wrapper = await mountTheme();
        await wrapper.get("button").trigger("click");
        await nextTick();

        expect(document.documentElement.classList.contains("dark")).toBe(true);
        expect(document.documentElement.style.colorScheme).toBe("dark");
        expect(localStorage.getItem("code-analyzer-theme")).toBe("dark");
    });

    it("restaura el tema oscuro guardado", async () => {
        localStorage.setItem("code-analyzer-theme", "dark");

        const wrapper = await mountTheme();
        await nextTick();

        expect(wrapper.text()).toBe("dark");
        expect(document.documentElement.classList.contains("dark")).toBe(true);
    });

    it("respeta la preferencia oscura del sistema si no existe una guardada", async () => {
        vi.stubGlobal(
            "matchMedia",
            vi.fn((query: string) => ({ matches: query === "(prefers-color-scheme: dark)" }))
        );

        const wrapper = await mountTheme();
        await nextTick();

        expect(wrapper.text()).toBe("dark");
        expect(document.documentElement.classList.contains("dark")).toBe(true);
    });

    it("retira la clase de transición al terminar la animación", async () => {
        vi.useFakeTimers();
        const wrapper = await mountTheme();

        await wrapper.get("button").trigger("click");
        expect(document.documentElement.classList.contains("theme-transition")).toBe(true);

        vi.advanceTimersByTime(320);
        expect(document.documentElement.classList.contains("theme-transition")).toBe(false);
    });

    it("evita la transición cuando el usuario prefiere movimiento reducido", async () => {
        vi.stubGlobal(
            "matchMedia",
            vi.fn((query: string) => ({ matches: query === "(prefers-reduced-motion: reduce)" }))
        );
        const wrapper = await mountTheme();

        await wrapper.get("button").trigger("click");

        expect(document.documentElement.classList.contains("theme-transition")).toBe(false);
    });
});
