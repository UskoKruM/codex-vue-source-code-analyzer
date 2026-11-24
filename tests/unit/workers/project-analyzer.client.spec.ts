import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ProjectAnalysis } from "@/types/analysis";
import { startProjectAnalysis } from "@/workers/project-analyzer.client";

class FakeWorker {
    static instances: FakeWorker[] = [];

    onerror: ((event: Event) => void) | null = null;
    onmessage: ((event: MessageEvent) => void) | null = null;
    readonly postMessage = vi.fn();
    readonly terminate = vi.fn();

    constructor() {
        FakeWorker.instances.push(this);
    }

    respond(data: unknown): void {
        this.onmessage?.(new MessageEvent("message", { data }));
    }

    fail(): void {
        this.onerror?.(new Event("error"));
    }
}

function analysis(): ProjectAnalysis {
    return {
        archiveName: "project.zip",
        archiveSize: 10,
        analyzedAt: "2026-11-24T12:00:00.000Z",
        totalLines: 0,
        totalFiles: 0,
        ignoredFiles: 0,
        languages: [],
        extensions: [],
        files: []
    };
}

describe("startProjectAnalysis", () => {
    beforeEach(() => {
        FakeWorker.instances = [];
        vi.stubGlobal("Worker", FakeWorker);
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.unstubAllGlobals();
    });

    it("forwards progress and resolves only with the isolated worker result", async () => {
        const onProgress = vi.fn();
        const file = new File(["zip"], "project.zip");
        const task = startProjectAnalysis(file, onProgress);
        const worker = FakeWorker.instances[0];

        expect(worker?.postMessage).toHaveBeenCalledWith({ type: "analyze", file });
        worker?.respond({ type: "progress", status: "extracting", value: 50 });
        worker?.respond({ type: "complete", analysis: analysis() });

        await expect(task.promise).resolves.toEqual(analysis());
        expect(onProgress).toHaveBeenCalledWith("extracting", 50);
        expect(worker?.terminate).toHaveBeenCalledOnce();
    });

    it("terminates and rejects a cancelled worker", async () => {
        const task = startProjectAnalysis(new File(["zip"], "project.zip"), vi.fn());
        const worker = FakeWorker.instances[0];

        task.cancel();

        await expect(task.promise).rejects.toThrow("Análisis cancelado");
        expect(worker?.terminate).toHaveBeenCalledOnce();
    });

    it("terminates and forwards a controlled worker error", async () => {
        const task = startProjectAnalysis(new File(["zip"], "project.zip"), vi.fn());
        const worker = FakeWorker.instances[0];

        worker?.respond({ type: "error", message: "ZIP dañado" });

        await expect(task.promise).rejects.toThrow("ZIP dañado");
        expect(worker?.terminate).toHaveBeenCalledOnce();
    });

    it("terminates when the worker runtime crashes", async () => {
        const task = startProjectAnalysis(new File(["zip"], "project.zip"), vi.fn());
        const worker = FakeWorker.instances[0];

        worker?.fail();

        await expect(task.promise).rejects.toThrow("proceso aislado");
        expect(worker?.terminate).toHaveBeenCalledOnce();
    });

    it("ignores cancellation and late messages after completion", async () => {
        const onProgress = vi.fn();
        const task = startProjectAnalysis(new File(["zip"], "project.zip"), onProgress);
        const worker = FakeWorker.instances[0];

        worker?.respond({ type: "complete", analysis: analysis() });
        await task.promise;
        task.cancel();
        worker?.respond({ type: "progress", status: "analyzing", value: 94 });

        expect(worker?.terminate).toHaveBeenCalledOnce();
        expect(onProgress).not.toHaveBeenCalled();
    });

    it("terminates work that exceeds the configured deadline", async () => {
        vi.useFakeTimers();
        const task = startProjectAnalysis(new File(["zip"], "project.zip"), vi.fn(), 1_000);
        const worker = FakeWorker.instances[0];
        const rejection = task.promise.then(
            () => undefined,
            (error: unknown) => error
        );

        await vi.advanceTimersByTimeAsync(1_000);

        const error = await rejection;
        expect(error).toBeInstanceOf(Error);
        expect((error as Error).message).toContain("tiempo máximo seguro");
        expect(worker?.terminate).toHaveBeenCalledOnce();
    });
});
