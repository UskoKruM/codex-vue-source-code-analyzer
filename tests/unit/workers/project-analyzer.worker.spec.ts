import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ProjectAnalysis } from "@/types/analysis";
import { analyzeProjectFiles } from "@/utils/code-analyzer";
import { readArchive } from "@/utils/archive-reader";
import type { AnalyzeProjectRequest, ProjectAnalyzerWorkerResponse } from "@/workers/project-analyzer.protocol";

vi.mock("@/utils/archive-reader", () => ({
    readArchive: vi.fn()
}));
vi.mock("@/utils/code-analyzer", () => ({
    analyzeProjectFiles: vi.fn()
}));

const mockedAnalyzeProjectFiles = vi.mocked(analyzeProjectFiles);
const mockedReadArchive = vi.mocked(readArchive);

interface FakeWorkerScope {
    onmessage: ((event: MessageEvent<AnalyzeProjectRequest>) => void) | null;
    postMessage: ReturnType<typeof vi.fn<(message: ProjectAnalyzerWorkerResponse) => void>>;
}

function analysis(): ProjectAnalysis {
    return {
        archiveName: "project.zip",
        archiveSize: 10,
        analyzedAt: "2026-11-24T12:00:00.000Z",
        totalLines: 1,
        totalFiles: 1,
        ignoredFiles: 0,
        languages: [],
        extensions: [],
        files: []
    };
}

describe("project-analyzer.worker", () => {
    let scope: FakeWorkerScope;

    beforeEach(async () => {
        vi.resetModules();
        mockedAnalyzeProjectFiles.mockReset();
        mockedReadArchive.mockReset();
        scope = { onmessage: null, postMessage: vi.fn() };
        vi.stubGlobal("self", scope);
        await import("@/workers/project-analyzer.worker");
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it("extracts, reports normalized progress and returns only the analysis", async () => {
        const file = new File(["zip"], "project.zip");
        mockedReadArchive.mockImplementation((_file, onProgress) => {
            onProgress(50);
            return Promise.resolve({
                files: [{ path: "src/main.ts", lines: 1, size: 20 }],
                ignoredFiles: 2
            });
        });
        mockedAnalyzeProjectFiles.mockReturnValue(analysis());

        scope.onmessage?.(new MessageEvent("message", { data: { type: "analyze", file } }));

        await vi.waitFor(() => expect(scope.postMessage).toHaveBeenCalledWith({ type: "complete", analysis: analysis() }));
        expect(scope.postMessage).toHaveBeenNthCalledWith(1, { type: "progress", status: "extracting", value: 43 });
        expect(scope.postMessage).toHaveBeenNthCalledWith(2, { type: "progress", status: "analyzing", value: 94 });
        expect(mockedAnalyzeProjectFiles).toHaveBeenCalledWith(
            [{ path: "src/main.ts", lines: 1, size: 20 }],
            file,
            2
        );
    });

    it("reports an archive without compatible source files", async () => {
        const file = new File(["zip"], "empty.zip");
        mockedReadArchive.mockResolvedValue({ files: [], ignoredFiles: 1 });

        scope.onmessage?.(new MessageEvent("message", { data: { type: "analyze", file } }));

        await vi.waitFor(() => expect(scope.postMessage).toHaveBeenCalledWith({
            type: "error",
            message: "No se encontraron archivos de código fuente compatibles en el proyecto."
        }));
        expect(mockedAnalyzeProjectFiles).not.toHaveBeenCalled();
    });

    it("normalizes unknown extraction failures", async () => {
        mockedReadArchive.mockRejectedValue("falló");
        const file = new File(["zip"], "project.zip");

        scope.onmessage?.(new MessageEvent("message", { data: { type: "analyze", file } }));

        await vi.waitFor(() => expect(scope.postMessage).toHaveBeenCalledWith({
            type: "error",
            message: "Ocurrió un error inesperado al analizar el proyecto."
        }));
    });

    it("ignores unsupported messages", async () => {
        scope.onmessage?.(new MessageEvent("message", { data: { type: "unknown" } as never }));
        await Promise.resolve();

        expect(mockedReadArchive).not.toHaveBeenCalled();
        expect(scope.postMessage).not.toHaveBeenCalled();
    });
});
