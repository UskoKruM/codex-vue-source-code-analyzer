import { describe, expect, it } from "vitest";
import { analyzeProjectFiles, countNonBlankLines } from "@/utils/code-analyzer";

describe("countNonBlankLines", () => {
    it("counts only lines containing visible code", () => {
        const source = "const answer = 42;\n\n   \nreturn answer;\r\n";

        expect(countNonBlankLines(source)).toBe(2);
    });

    it("returns zero for empty or whitespace-only content", () => {
        expect(countNonBlankLines("")).toBe(0);
        expect(countNonBlankLines("\n \n\t")).toBe(0);
    });
});

describe("analyzeProjectFiles", () => {
    it("aggregates files by language and extension", () => {
        const archive = new File(["archive"], "sample.zip", { type: "application/zip" });
        const result = analyzeProjectFiles(
            [
                { path: "src/App.vue", content: "<template>\n\n</template>", size: 22 },
                { path: "src/main.ts", content: "const app = true;\napp;", size: 22 },
                { path: "src/env.ts", content: "export {};", size: 10 }
            ],
            archive,
            3,
            new Date("2026-10-03T12:00:00.000Z")
        );

        expect(result.totalLines).toBe(5);
        expect(result.totalFiles).toBe(3);
        expect(result.ignoredFiles).toBe(3);
        expect(result.languages).toEqual(expect.arrayContaining([
            expect.objectContaining({ label: "TypeScript", files: 2, lines: 3, percentage: 60 }),
            expect.objectContaining({ label: "Vue", files: 1, lines: 2, percentage: 40 })
        ]));
        expect(result.extensions).toHaveLength(2);
        expect(result.analyzedAt).toBe("2026-10-03T12:00:00.000Z");
        expect(result.archiveName).toBe("sample.zip");
        expect(result.archiveSize).toBe(7);
        expect(result.files.map((file) => file.path)).toEqual(["src/App.vue", "src/main.ts", "src/env.ts"]);
    });

    it("returns zero percentages for projects without visible lines", () => {
        const result = analyzeProjectFiles(
            [{ path: "src/empty.ts", content: "\n  \n", size: 3 }],
            new File(["zip"], "empty-lines.zip")
        );

        expect(result.totalLines).toBe(0);
        expect(result.files[0]?.percentage).toBe(0);
        expect(result.languages[0]?.percentage).toBe(0);
    });

    it("falls back to plain text metadata for unknown files", () => {
        const result = analyzeProjectFiles(
            [{ path: "notes.custom", content: "one\ntwo", size: 7 }],
            new File(["zip"], "unknown.zip")
        );

        expect(result.files[0]).toEqual(expect.objectContaining({
            extension: "custom",
            language: "Texto",
            color: "#7A8B99",
            lines: 2
        }));
    });
});
