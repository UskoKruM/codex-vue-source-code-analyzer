import { defineComponent, nextTick } from "vue";
import { shallowMount } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import TruncatedText from "@/components/TruncatedText.vue";

const TooltipStub = defineComponent({
    props: { disabled: Boolean },
    template: "<div class='tooltip-stub'><slot /><slot name='content' /></div>"
});

function installResizeObserver(truncated: boolean) {
    const disconnect = vi.fn();
    vi.stubGlobal("ResizeObserver", class {
        private readonly callback: ResizeObserverCallback;

        constructor(callback: ResizeObserverCallback) {
            this.callback = callback;
        }

        observe(target: Element) {
            Object.defineProperty(target, "clientWidth", { configurable: true, value: 100 });
            Object.defineProperty(target, "scrollWidth", { configurable: true, value: truncated ? 180 : 100 });
            this.callback([], this);
        }

        disconnect = disconnect;
        unobserve() {}
    });
    return disconnect;
}

describe("TruncatedText", () => {
    afterEach(() => vi.unstubAllGlobals());

    it("habilita el tooltip y el foco cuando el texto está truncado", async () => {
        installResizeObserver(true);
        const wrapper = shallowMount(TruncatedText, {
            props: { text: "una/ruta/muy/larga/archivo.ts", as: "strong" },
            global: { stubs: { UTooltip: TooltipStub, Tooltip: TooltipStub } }
        });
        await nextTick();
        await nextTick();

        expect(wrapper.get("strong").attributes("tabindex")).toBe("0");
        expect(wrapper.findComponent(TooltipStub).props("disabled")).toBe(false);
        expect(wrapper.text()).toContain("una/ruta/muy/larga/archivo.ts");
    });

    it("mantiene deshabilitado el tooltip si el texto cabe", async () => {
        const disconnect = installResizeObserver(false);
        const wrapper = shallowMount(TruncatedText, {
            props: { text: "main.ts" },
            global: { stubs: { UTooltip: TooltipStub, Tooltip: TooltipStub } }
        });
        await nextTick();
        await nextTick();

        expect(wrapper.get("span").attributes("tabindex")).toBeUndefined();
        expect(wrapper.findComponent(TooltipStub).props("disabled")).toBe(true);

        wrapper.unmount();
        expect(disconnect).toHaveBeenCalledOnce();
    });
});
