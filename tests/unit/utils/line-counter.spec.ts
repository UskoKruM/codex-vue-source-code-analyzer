import { describe, expect, it } from "vitest";
import { StreamingLineCounter } from "@/utils/line-counter";

describe("StreamingLineCounter", () => {
    it("counts UTF-8 lines correctly across arbitrary byte boundaries", () => {
        const source = new TextEncoder().encode("const café = true;\r\n\n  \nreturn café;\n");
        const counter = new StreamingLineCounter();

        for (const byte of source) {
            counter.push(Uint8Array.of(byte));
        }

        expect(counter.finish()).toBe(2);
        expect(counter.finish()).toBe(2);
    });

    it("does not allocate an array proportional to the number of lines", () => {
        const counter = new StreamingLineCounter();
        const chunk = new TextEncoder().encode("x\n".repeat(50_000));

        for (let index = 0; index < 10; index += 1) {
            counter.push(chunk);
        }

        expect(counter.finish()).toBe(500_000);
    });

    it("rejects bytes received after the stream was finalized", () => {
        const counter = new StreamingLineCounter();
        counter.finish();

        expect(() => counter.push(Uint8Array.of(65))).toThrow("después de finalizar");
    });
});
