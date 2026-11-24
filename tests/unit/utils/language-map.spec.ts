import { describe, expect, it } from "vitest";
import { getExtension, getLanguageDefinition, shouldIgnorePath } from "@/utils/language-map";

describe("language-map", () => {
    it("recognizes common source files and special filenames", () => {
        expect(getLanguageDefinition("src/App.vue")?.language).toBe("Vue");
        expect(getLanguageDefinition("Dockerfile")?.language).toBe("Dockerfile");
        expect(getExtension("src/feature.test.ts")).toBe("ts");
        expect(getLanguageDefinition("SRC/PROGRAM.CS")).toEqual({ language: "C#", color: "#512BD4" });
        expect(getLanguageDefinition("nested/MAKEFILE")?.language).toBe("Makefile");
    });

    it("ignores dependencies, generated folders and binary files", () => {
        expect(shouldIgnorePath("node_modules/vue/index.js")).toBe(true);
        expect(shouldIgnorePath("dist/assets/main.js")).toBe(true);
        expect(shouldIgnorePath("public/hero.png")).toBe(true);
        expect(shouldIgnorePath("src/main.ts")).toBe(false);
        expect(shouldIgnorePath("vendor/package/main.ts")).toBe(true);
        expect(shouldIgnorePath("src/unknown.xyz")).toBe(true);
    });

    it("handles extensionless and hidden files", () => {
        expect(getExtension("README")).toBe("");
        expect(getExtension(".env")).toBe("");
        expect(getLanguageDefinition("README")).toBeUndefined();
    });
});
