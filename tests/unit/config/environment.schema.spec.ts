import { describe, expect, it } from "vitest";
import { parseEnvironment } from "@/config/environment.schema";

describe("parseEnvironment", () => {
    it("trims and accepts a safe application name", () => {
        expect(parseEnvironment({ VITE_APP_NAME: "  Source Analyzer  " }))
            .toEqual({ VITE_APP_NAME: "Source Analyzer", VITE_BASE_PATH: "/" });
    });

    it.each(["", "   ", "Analyzer<script>", "Código 🔍"])("rejects the invalid name %j", (name) => {
        expect(() => parseEnvironment({ VITE_APP_NAME: name })).toThrow();
    });

    it("requires the variable", () => {
        expect(() => parseEnvironment({})).toThrow();
    });

    it("accepts a normalized absolute deployment subpath", () => {
        expect(parseEnvironment({
            VITE_APP_NAME: "Analyzer",
            VITE_BASE_PATH: "/tools/source-analyzer/"
        }).VITE_BASE_PATH).toBe("/tools/source-analyzer/");
    });

    it.each(["tools/analyzer/", "/tools/analyzer", "/tools/../admin/", "https://example.com/"])(
        "rejects invalid deployment base path %s",
        (basePath) => {
            expect(() => parseEnvironment({ VITE_APP_NAME: "Analyzer", VITE_BASE_PATH: basePath })).toThrow();
        }
    );
});
