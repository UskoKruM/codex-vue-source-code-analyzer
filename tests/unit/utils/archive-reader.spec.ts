import JSZip from "jszip";
import { describe, expect, it, vi } from "vitest";
import { readArchive } from "@/utils/archive-reader";

async function zipFile(entries: Record<string, string | Uint8Array>): Promise<File> {
    const zip = new JSZip();
    for (const [path, content] of Object.entries(entries)) {
        zip.file(path, content);
    }
    const data = await zip.generateAsync({ type: "arraybuffer" });
    return new File([data], "project.zip", { type: "application/zip" });
}

describe("readArchive", () => {
    it("extracts supported source files and reports progress", async () => {
        const archive = await zipFile({
            "src/App.vue": "<template>\n  <main />\n</template>",
            "src/main.ts": "const ready = true;",
            "node_modules/library/index.js": "const ignored = true;",
            "public/image.png": new Uint8Array([1, 2, 3]),
            "src/binary.ts": new Uint8Array([65, 0, 66])
        });
        const onProgress = vi.fn();

        const result = await readArchive(archive, onProgress);

        expect(result.files.map((file) => file.path)).toEqual(["src/App.vue", "src/main.ts"]);
        expect(result.files[0]?.content).toContain("<template>");
        expect(result.files[1]?.size).toBe(new TextEncoder().encode("const ready = true;").byteLength);
        expect(result.ignoredFiles).toBe(3);
        expect(onProgress).toHaveBeenLastCalledWith(100);
    });

    it("normalizes Windows-style paths", async () => {
        const archive = await zipFile({ "src\\feature.ts": "export const feature = true;" });

        const result = await readArchive(archive, vi.fn());

        expect(result.files[0]?.path).toBe("src/feature.ts");
    });

    it("rejects unsupported archive formats", async () => {
        await expect(readArchive(new File(["tar"], "project.tar"), vi.fn()))
            .rejects.toThrow("Formato de archivo no compatible.");
    });

    it("surfaces invalid ZIP errors", async () => {
        await expect(readArchive(new File(["not-a-zip"], "broken.zip"), vi.fn()))
            .rejects.toThrow();
    });
});
