import { beforeEach, describe, expect, it, vi } from "vitest";
import { useProjectAnalyzer } from "@/composables/useProjectAnalyzer";
import type { ProjectAnalysis } from "@/types/analysis";
import { startProjectAnalysis } from "@/workers/project-analyzer.client";

vi.mock("@/workers/project-analyzer.client", () => ({
    startProjectAnalysis: vi.fn()
}));

const mockedStartProjectAnalysis = vi.mocked(startProjectAnalysis);

function createArchive(name = "project.zip"): File {
    return new File(["archive-content"], name, { type: "application/zip" });
}

function projectAnalysis(overrides: Partial<ProjectAnalysis> = {}): ProjectAnalysis {
    return {
        archiveName: "project.zip",
        archiveSize: 15,
        analyzedAt: "2026-11-24T12:00:00.000Z",
        totalLines: 1,
        totalFiles: 1,
        ignoredFiles: 3,
        languages: [],
        extensions: [],
        files: [],
        ...overrides
    };
}

function resolvedTask(result = projectAnalysis()) {
    return { cancel: vi.fn(), promise: Promise.resolve(result) };
}

describe("useProjectAnalyzer", () => {
    beforeEach(() => {
        mockedStartProjectAnalysis.mockReset();
    });

    it("rechaza el archivo antes de crear el proceso aislado cuando no es compatible", async () => {
        const analyzer = useProjectAnalyzer();

        await analyzer.analyze(createArchive("project.txt"));

        expect(mockedStartProjectAnalysis).not.toHaveBeenCalled();
        expect(analyzer.status.value).toBe("error");
        expect(analyzer.errorMessage.value).toContain("Formato no compatible");
        expect(analyzer.isProcessing.value).toBe(false);
    });

    it("informa el progreso y completa el análisis recibido del worker", async () => {
        mockedStartProjectAnalysis.mockImplementation((_file, onProgress) => {
            onProgress("extracting", 51);
            onProgress("analyzing", 94);
            return resolvedTask();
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

    it("mantiene el estado de procesamiento mientras el worker está pendiente", async () => {
        let resolveAnalysis!: (result: ProjectAnalysis) => void;
        mockedStartProjectAnalysis.mockReturnValue({
            cancel: vi.fn(),
            promise: new Promise<ProjectAnalysis>((resolve) => {
                resolveAnalysis = resolve;
            })
        });
        const analyzer = useProjectAnalyzer();

        const pendingAnalysis = analyzer.analyze(createArchive());

        expect(analyzer.status.value).toBe("extracting");
        expect(analyzer.isProcessing.value).toBe(true);

        resolveAnalysis(projectAnalysis());
        await pendingAnalysis;

        expect(analyzer.status.value).toBe("complete");
        expect(analyzer.isProcessing.value).toBe(false);
    });

    it("conserva el mensaje de un error del worker", async () => {
        mockedStartProjectAnalysis.mockReturnValue({
            cancel: vi.fn(),
            promise: Promise.reject(new Error("ZIP dañado"))
        });
        const analyzer = useProjectAnalyzer();

        await analyzer.analyze(createArchive());

        expect(analyzer.status.value).toBe("error");
        expect(analyzer.progress.value).toBe(0);
        expect(analyzer.errorMessage.value).toBe("ZIP dañado");
    });

    it("normaliza rechazos del worker que no son instancias de Error", async () => {
        // Deliberately simulate a non-conforming third-party worker rejection.
        // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors
        mockedStartProjectAnalysis.mockReturnValue({ cancel: vi.fn(), promise: Promise.reject("falló") });
        const analyzer = useProjectAnalyzer();

        await analyzer.analyze(createArchive());

        expect(analyzer.errorMessage.value).toBe("Ocurrió un error inesperado al analizar el proyecto.");
    });

    it("termina el worker activo al cancelar", async () => {
        let rejectAnalysis!: (error: Error) => void;
        const cancel = vi.fn(() => rejectAnalysis(new Error("Análisis cancelado.")));
        mockedStartProjectAnalysis.mockReturnValue({
            cancel,
            promise: new Promise<ProjectAnalysis>((_resolve, reject) => {
                rejectAnalysis = reject;
            })
        });
        const analyzer = useProjectAnalyzer();
        const pendingAnalysis = analyzer.analyze(createArchive());

        analyzer.cancel();
        await pendingAnalysis;

        expect(cancel).toHaveBeenCalledOnce();
        expect(analyzer.status.value).toBe("idle");
        expect(analyzer.progress.value).toBe(0);
        expect(analyzer.errorMessage.value).toBe("");
    });

    it("cancela el análisis anterior y conserva únicamente el resultado más reciente", async () => {
        let rejectFirst!: (error: Error) => void;
        const cancelFirst = vi.fn(() => rejectFirst(new Error("Análisis cancelado.")));
        mockedStartProjectAnalysis
            .mockReturnValueOnce({
                cancel: cancelFirst,
                promise: new Promise<ProjectAnalysis>((_resolve, reject) => {
                    rejectFirst = reject;
                })
            })
            .mockReturnValueOnce(resolvedTask(projectAnalysis({ archiveName: "second.zip", totalLines: 2 })));
        const analyzer = useProjectAnalyzer();

        const firstAnalysis = analyzer.analyze(createArchive("first.zip"));
        const secondAnalysis = analyzer.analyze(createArchive("second.zip"));
        await Promise.all([firstAnalysis, secondAnalysis]);

        expect(cancelFirst).toHaveBeenCalledOnce();
        expect(analyzer.analysis.value?.archiveName).toBe("second.zip");
        expect(analyzer.analysis.value?.totalLines).toBe(2);
        expect(analyzer.status.value).toBe("complete");
    });

    it("ignora actualizaciones tardías de un worker reemplazado", async () => {
        let firstProgress!: (status: "extracting" | "analyzing", value: number) => void;
        let rejectFirst!: (error: Error) => void;
        mockedStartProjectAnalysis
            .mockImplementationOnce((_file, onProgress) => {
                firstProgress = onProgress;
                return {
                    cancel: () => rejectFirst(new Error("Análisis cancelado.")),
                    promise: new Promise<ProjectAnalysis>((_resolve, reject) => {
                        rejectFirst = reject;
                    })
                };
            })
            .mockReturnValueOnce(resolvedTask(projectAnalysis({ archiveName: "current.zip" })));
        const analyzer = useProjectAnalyzer();

        const firstAnalysis = analyzer.analyze(createArchive("old.zip"));
        await analyzer.analyze(createArchive("current.zip"));
        firstProgress("extracting", 10);
        await firstAnalysis;

        expect(analyzer.status.value).toBe("complete");
        expect(analyzer.progress.value).toBe(100);
        expect(analyzer.analysis.value?.archiveName).toBe("current.zip");
    });

    it("restablece todos los datos de un análisis completado", async () => {
        mockedStartProjectAnalysis.mockReturnValue(resolvedTask());
        const analyzer = useProjectAnalyzer();
        await analyzer.analyze(createArchive());

        analyzer.reset();

        expect(analyzer.status.value).toBe("idle");
        expect(analyzer.progress.value).toBe(0);
        expect(analyzer.analysis.value).toBeUndefined();
        expect(analyzer.errorMessage.value).toBe("");
    });

    it("restablece y termina un worker que aún está activo", async () => {
        let rejectAnalysis!: (error: Error) => void;
        const cancel = vi.fn(() => rejectAnalysis(new Error("Análisis cancelado.")));
        mockedStartProjectAnalysis.mockReturnValue({
            cancel,
            promise: new Promise<ProjectAnalysis>((_resolve, reject) => {
                rejectAnalysis = reject;
            })
        });
        const analyzer = useProjectAnalyzer();
        const pendingAnalysis = analyzer.analyze(createArchive());

        analyzer.reset();
        await pendingAnalysis;

        expect(cancel).toHaveBeenCalledOnce();
        expect(analyzer.analysis.value).toBeUndefined();
        expect(analyzer.status.value).toBe("idle");
    });
});
