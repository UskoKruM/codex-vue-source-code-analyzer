import { beforeEach, describe, expect, it, vi } from "vitest";
import { useProjectAnalyzer } from "@/composables/useProjectAnalyzer";
import { readArchive } from "@/utils/archive-reader";
import type { ArchiveReadResult } from "@/utils/archive-reader";

vi.mock("@/utils/archive-reader", () => ({
    readArchive: vi.fn()
}));

const mockedReadArchive = vi.mocked(readArchive);

function createArchive(name = "project.zip"): File {
    return new File(["archive-content"], name, { type: "application/zip" });
}

describe("useProjectAnalyzer", () => {
    beforeEach(() => {
        mockedReadArchive.mockReset();
    });

    it("rechaza el archivo antes de extraerlo cuando no es compatible", async () => {
        const analyzer = useProjectAnalyzer();

        await analyzer.analyze(createArchive("project.txt"));

        expect(mockedReadArchive).not.toHaveBeenCalled();
        expect(analyzer.status.value).toBe("error");
        expect(analyzer.errorMessage.value).toContain("Formato no compatible");
        expect(analyzer.isProcessing.value).toBe(false);
    });

    it("informa el progreso y completa el análisis", async () => {
        mockedReadArchive.mockImplementation((_file, onProgress) => {
            onProgress(50);
            return Promise.resolve({
                files: [{ path: "src/main.ts", content: "const ready = true;\n", size: 20 }],
                ignoredFiles: 3
            });
        });
        const analyzer = useProjectAnalyzer();

        await analyzer.analyze(createArchive());

        expect(analyzer.status.value).toBe("complete");
        expect(analyzer.progress.value).toBe(100);
        expect(analyzer.analysis.value).toMatchObject({
            archiveName: "project.zip",
            ignoredFiles: 3,
            totalFiles: 1,
            totalLines: 1
        });
        expect(analyzer.errorMessage.value).toBe("");
    });

    it("mantiene el estado de procesamiento mientras la extracción está pendiente", async () => {
        let resolveExtraction!: (result: ArchiveReadResult) => void;
        mockedReadArchive.mockReturnValue(
            new Promise<ArchiveReadResult>((resolve) => {
                resolveExtraction = resolve;
            })
        );
        const analyzer = useProjectAnalyzer();

        const pendingAnalysis = analyzer.analyze(createArchive());

        expect(analyzer.status.value).toBe("extracting");
        expect(analyzer.isProcessing.value).toBe(true);

        resolveExtraction({
            files: [{ path: "README.md", content: "# Project", size: 9 }],
            ignoredFiles: 0
        });
        await pendingAnalysis;

        expect(analyzer.status.value).toBe("complete");
        expect(analyzer.isProcessing.value).toBe(false);
    });

    it("muestra un mensaje específico cuando el archivo no contiene código compatible", async () => {
        mockedReadArchive.mockResolvedValue({ files: [], ignoredFiles: 2 });
        const analyzer = useProjectAnalyzer();

        await analyzer.analyze(createArchive());

        expect(analyzer.status.value).toBe("error");
        expect(analyzer.progress.value).toBe(0);
        expect(analyzer.errorMessage.value).toContain("No se encontraron archivos de código fuente");
    });

    it("conserva el mensaje de un error de extracción", async () => {
        mockedReadArchive.mockRejectedValue(new Error("ZIP dañado"));
        const analyzer = useProjectAnalyzer();

        await analyzer.analyze(createArchive());

        expect(analyzer.status.value).toBe("error");
        expect(analyzer.errorMessage.value).toBe("ZIP dañado");
    });

    it("usa el mensaje genérico para errores desconocidos", async () => {
        mockedReadArchive.mockRejectedValue("falló");
        const analyzer = useProjectAnalyzer();

        await analyzer.analyze(createArchive());

        expect(analyzer.errorMessage.value).toBe("Ocurrió un error inesperado al analizar el proyecto.");
    });

    it("restablece todos los datos del análisis", async () => {
        mockedReadArchive.mockResolvedValue({
            files: [{ path: "src/main.js", content: "console.log('ok')", size: 17 }],
            ignoredFiles: 0
        });
        const analyzer = useProjectAnalyzer();
        await analyzer.analyze(createArchive());

        analyzer.reset();

        expect(analyzer.status.value).toBe("idle");
        expect(analyzer.progress.value).toBe(0);
        expect(analyzer.analysis.value).toBeUndefined();
        expect(analyzer.errorMessage.value).toBe("");
    });
});
