import { describe, expect, it } from "vitest";
import { archiveFileSchema, MAX_ARCHIVE_SIZE } from "@/schemas/archive.schema";

function archiveWithReportedSize(name: string, size: number): File {
    const file = new File(["content"], name);
    Object.defineProperty(file, "size", { configurable: true, value: size });
    return file;
}

describe("archiveFileSchema", () => {
    it.each(["project.zip", "PROJECT.RAR"])("accepts %s", (name) => {
        const file = new File(["valid"], name);
        expect(archiveFileSchema.safeParse(file).success).toBe(true);
    });

    it.each(["project.tar.gz", "project.zip.exe", "projectrar"])("rejects unsupported name %s", (name) => {
        const result = archiveFileSchema.safeParse(new File(["invalid"], name));

        expect(result.success).toBe(false);
        expect(result.error?.issues[0]?.message).toBe("Formato no compatible. Sube un archivo .zip o .rar.");
    });

    it("accepts the exact size limit and rejects the first byte above it", () => {
        expect(archiveFileSchema.safeParse(archiveWithReportedSize("limit.zip", MAX_ARCHIVE_SIZE)).success).toBe(true);
        expect(archiveFileSchema.safeParse(archiveWithReportedSize("large.zip", MAX_ARCHIVE_SIZE + 1)).success).toBe(false);
    });

    it("rejects empty files", () => {
        expect(archiveFileSchema.safeParse(new File([], "empty.zip")).success).toBe(false);
    });

    it("rejects non-file values", () => {
        const result = archiveFileSchema.safeParse({ name: "project.zip", size: 10 });

        expect(result.success).toBe(false);
        expect(result.error?.issues[0]?.message).toBe("Selecciona un archivo válido.");
    });
});
