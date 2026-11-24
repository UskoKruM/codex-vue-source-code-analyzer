import { describe, expect, it } from "vitest";
import { archiveFileSchema, MAX_ARCHIVE_SIZE } from "@/schemas/archive.schema";

describe("archiveFileSchema", () => {
    it.each(["project.zip", "PROJECT.RAR"])("accepts %s", (name) => {
        const file = new File(["valid"], name);
        expect(archiveFileSchema.safeParse(file).success).toBe(true);
    });

    it("rejects unsupported extensions", () => {
        const result = archiveFileSchema.safeParse(new File(["invalid"], "project.tar.gz"));
        expect(result.success).toBe(false);
        expect(result.error?.issues[0]?.message).toBe("Formato no compatible. Sube un archivo .zip o .rar.");
    });

    it("rejects empty and oversized files", () => {
        expect(archiveFileSchema.safeParse(new File([], "empty.zip")).success).toBe(false);
        const oversized = new File([new Uint8Array(MAX_ARCHIVE_SIZE + 1)], "large.zip");
        expect(archiveFileSchema.safeParse(oversized).success).toBe(false);
    });

    it("rejects non-file values", () => {
        const result = archiveFileSchema.safeParse({ name: "project.zip", size: 10 });

        expect(result.success).toBe(false);
        expect(result.error?.issues[0]?.message).toBe("Selecciona un archivo válido.");
    });
});
