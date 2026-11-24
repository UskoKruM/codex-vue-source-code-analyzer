import { describe, expect, it } from "vitest";
import { parseEnvironment } from "@/config/environment.schema";

describe("parseEnvironment", () => {
    it("trims and accepts a safe application name", () => {
        expect(parseEnvironment({ VITE_APP_NAME: "  Source Analyzer  " }))
            .toEqual({ VITE_APP_NAME: "Source Analyzer" });
    });

    it.each(["", "   ", "Analyzer<script>", "Código 🔍"])("rejects the invalid name %j", (name) => {
        expect(() => parseEnvironment({ VITE_APP_NAME: name })).toThrow();
    });

    it("requires the variable", () => {
        expect(() => parseEnvironment({})).toThrow();
    });
});
