import JSZip from "jszip";
import { createExtractorFromData, type FileHeader } from "node-unrar-js";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MAX_ARCHIVE_ENTRIES, MAX_SOURCE_FILE_SIZE, readArchive } from "@/utils/archive-reader";

vi.mock("node-unrar-js", () => ({
    createExtractorFromData: vi.fn()
}));

const mockedCreateExtractor = vi.mocked(createExtractorFromData);

const defaultRarFlags = {
    authInfo: false,
    headerEncrypted: false,
    lock: false,
    recoveryRecord: false,
    solid: false,
    volume: false
};

function rarFile(): File {
    return new File([new Uint8Array([0x52, 0x61, 0x72, 0x21, 0x1a, 0x07, 0x01, 0x00])], "project.rar", { type: "application/vnd.rar" });
}

function rarHeader(overrides: Partial<FileHeader> = {}): FileHeader {
    return {
        name: "src/main.ts",
        flags: { directory: false, encrypted: false, solid: false },
        packSize: 20,
        unpSize: 20,
        crc: 0,
        time: "2026-01-01T00:00:00.000",
        unpVer: "5.0",
        method: "Normal",
        comment: "",
        ...overrides
    };
}

function generator<T>(values: T[]): Generator<T> {
    return (function* generate() {
        yield* values;
    })();
}

async function zipFile(entries: Record<string, string | Uint8Array>): Promise<File> {
    const zip = new JSZip();
    for (const [path, content] of Object.entries(entries)) {
        zip.file(path, content);
    }
    const data = await zip.generateAsync({ type: "arraybuffer" });
    return new File([data], "project.zip", { type: "application/zip" });
}

describe("readArchive", () => {
    beforeEach(() => {
        mockedCreateExtractor.mockReset();
        vi.stubGlobal(
            "fetch",
            vi.fn().mockResolvedValue({
                ok: true,
                arrayBuffer: () => Promise.resolve(new ArrayBuffer(1))
            })
        );
    });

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
        expect(result.files[0]?.lines).toBe(3);
        expect(result.files[1]?.size).toBe(new TextEncoder().encode("const ready = true;").byteLength);
        expect(result.ignoredFiles).toBe(3);
        expect(onProgress).toHaveBeenLastCalledWith(100);
    });

    it("normalizes Windows-style paths", async () => {
        const archive = await zipFile({ "src\\feature.ts": "export const feature = true;" });

        const result = await readArchive(archive, vi.fn());

        expect(result.files[0]?.path).toBe("src/feature.ts");
    });

    it("accepts valid zero-byte source entries represented internally as promises by JSZip", async () => {
        const archive = await zipFile({
            "src/empty.ts": "",
            "src/main.ts": "export const ready = true;"
        });

        const result = await readArchive(archive, vi.fn());

        expect(result.files).toEqual(expect.arrayContaining([expect.objectContaining({ path: "src/empty.ts", size: 0, lines: 0 }), expect.objectContaining({ path: "src/main.ts", lines: 1 })]));
    });

    it("rejects unsupported archive formats", async () => {
        await expect(readArchive(new File(["tar"], "project.tar"), vi.fn())).rejects.toThrow("Formato de archivo no compatible.");
    });

    it("surfaces invalid ZIP errors", async () => {
        await expect(readArchive(new File(["not-a-zip"], "broken.zip"), vi.fn())).rejects.toThrow("El contenido del archivo no corresponde a un ZIP válido.");
    });

    it("rejects empty archives at the reader boundary", async () => {
        await expect(readArchive(new File([], "empty.zip"), vi.fn())).rejects.toThrow("El archivo está vacío.");
    });

    it("rejects a fake RAR before loading the WebAssembly extractor", async () => {
        await expect(readArchive(new File(["not-a-rar"], "broken.rar"), vi.fn())).rejects.toThrow("El contenido del archivo no corresponde a un RAR válido.");
        expect(mockedCreateExtractor).not.toHaveBeenCalled();
    });

    it("reports a failure when the RAR WebAssembly asset cannot be loaded", async () => {
        vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));

        await expect(readArchive(rarFile(), vi.fn())).rejects.toThrow("No se pudo cargar el lector RAR.");
        expect(mockedCreateExtractor).not.toHaveBeenCalled();
    });

    it("rejects multipart RAR archives before extracting their contents", async () => {
        const extract = vi.fn();
        mockedCreateExtractor.mockResolvedValue({
            getFileList: () => ({
                arcHeader: { comment: "", flags: { ...defaultRarFlags, volume: true } },
                fileHeaders: generator([rarHeader()])
            }),
            extract
        } as never);

        await expect(readArchive(rarFile(), vi.fn())).rejects.toThrow("Los archivos RAR multipartes o sólidos no son compatibles por seguridad.");
        expect(extract).not.toHaveBeenCalled();
    });

    it("rejects solid RAR archives before extracting their contents", async () => {
        const extract = vi.fn();
        mockedCreateExtractor.mockResolvedValue({
            dataFileMap: {},
            dataFiles: {},
            getFileList: () => ({
                arcHeader: { comment: "", flags: { ...defaultRarFlags, solid: true } },
                fileHeaders: generator([rarHeader({ flags: { directory: false, encrypted: false, solid: true } })])
            }),
            extract
        } as never);

        await expect(readArchive(rarFile(), vi.fn())).rejects.toThrow("Los archivos RAR multipartes o sólidos no son compatibles por seguridad.");
        expect(extract).not.toHaveBeenCalled();
    });

    it("rejects encrypted RAR entries before extraction", async () => {
        const extract = vi.fn();
        mockedCreateExtractor.mockResolvedValue({
            getFileList: () => ({
                arcHeader: { comment: "", flags: defaultRarFlags },
                fileHeaders: generator([rarHeader({ flags: { directory: false, encrypted: true, solid: false } })])
            }),
            extract
        } as never);

        await expect(readArchive(rarFile(), vi.fn())).rejects.toThrow("Los archivos RAR cifrados no son compatibles.");
        expect(extract).not.toHaveBeenCalled();
    });

    it.each(["/src/main.ts", "C:/src/main.ts", "src/\u0000main.ts"])("rejects the unsafe RAR path %j", async (name) => {
        const extract = vi.fn();
        mockedCreateExtractor.mockResolvedValue({
            getFileList: () => ({
                arcHeader: { comment: "", flags: defaultRarFlags },
                fileHeaders: generator([rarHeader({ name })])
            }),
            extract
        } as never);

        await expect(readArchive(rarFile(), vi.fn())).rejects.toThrow("El archivo comprimido contiene una ruta interna no segura.");
        expect(extract).not.toHaveBeenCalled();
    });

    it("rejects RAR paths that collide after separator normalization", async () => {
        const extract = vi.fn();
        mockedCreateExtractor.mockResolvedValue({
            getFileList: () => ({
                arcHeader: { comment: "", flags: defaultRarFlags },
                fileHeaders: generator([rarHeader({ name: "src/main.ts" }), rarHeader({ name: "src\\main.ts" })])
            }),
            extract
        } as never);

        await expect(readArchive(rarFile(), vi.fn())).rejects.toThrow("El archivo comprimido contiene rutas internas duplicadas.");
        expect(extract).not.toHaveBeenCalled();
    });

    it("rejects invalid and excessive declared RAR sizes before extraction", async () => {
        const extract = vi.fn();
        mockedCreateExtractor.mockResolvedValue({
            getFileList: () => ({
                arcHeader: { comment: "", flags: defaultRarFlags },
                fileHeaders: generator([rarHeader({ packSize: -1 })])
            }),
            extract
        } as never);

        await expect(readArchive(rarFile(), vi.fn())).rejects.toThrow("El archivo comprimido contiene tamaños internos no válidos.");

        mockedCreateExtractor.mockResolvedValue({
            getFileList: () => ({
                arcHeader: { comment: "", flags: defaultRarFlags },
                fileHeaders: generator(
                    Array.from({ length: 11 }, (_, index) =>
                        rarHeader({
                            name: `src/file-${index}.ts`,
                            packSize: MAX_SOURCE_FILE_SIZE,
                            unpSize: MAX_SOURCE_FILE_SIZE
                        })
                    )
                )
            }),
            extract
        } as never);

        await expect(readArchive(rarFile(), vi.fn())).rejects.toThrow("El código extraído supera el límite seguro de 50 MB.");
        expect(extract).not.toHaveBeenCalled();
    });

    it("counts ignored RAR entries toward the total declared-size limit", async () => {
        const extract = vi.fn();
        mockedCreateExtractor.mockResolvedValue({
            getFileList: () => ({
                arcHeader: { comment: "", flags: defaultRarFlags },
                fileHeaders: generator([rarHeader({ name: "assets/one.png", packSize: 10, unpSize: 600 * 1024 * 1024 }), rarHeader({ name: "assets/two.png", packSize: 10, unpSize: 600 * 1024 * 1024 })])
            }),
            extract
        } as never);

        await expect(readArchive(rarFile(), vi.fn())).rejects.toThrow("El contenido declarado del archivo comprimido supera el límite seguro de 1 GB.");
        expect(extract).not.toHaveBeenCalled();
    });

    it("extracts only preflight-approved RAR source entries", async () => {
        const content = new TextEncoder().encode("export const x=1;");
        const sourceHeader = rarHeader({ packSize: content.byteLength, unpSize: content.byteLength });
        const ignoredHeader = rarHeader({ name: "public/logo.png", packSize: 3, unpSize: 3 });
        mockedCreateExtractor.mockResolvedValue({
            dataFileMap: {},
            dataFiles: {},
            getFileList: () => ({
                arcHeader: { comment: "", flags: defaultRarFlags },
                fileHeaders: generator([sourceHeader, ignoredHeader])
            }),
            extract: vi.fn(({ files }: { files: string[] }) => ({
                arcHeader: { comment: "", flags: defaultRarFlags },
                files: generator(
                    files.map((name) => ({
                        fileHeader: sourceHeader,
                        extraction: name === sourceHeader.name ? content : new Uint8Array()
                    }))
                )
            })),
            write: vi.fn(() => true)
        } as never);

        const result = await readArchive(rarFile(), vi.fn());

        expect(result.files).toHaveLength(1);
        expect(result.files[0]?.path).toBe("src/main.ts");
        expect(result.ignoredFiles).toBe(1);
    });

    it("rejects RAR entries whose extracted size differs from the header", async () => {
        const sourceHeader = rarHeader({ packSize: 20, unpSize: 20 });
        mockedCreateExtractor.mockResolvedValue({
            dataFileMap: {},
            dataFiles: {},
            getFileList: () => ({
                arcHeader: { comment: "", flags: defaultRarFlags },
                fileHeaders: generator([sourceHeader])
            }),
            extract: vi.fn(() => ({
                arcHeader: { comment: "", flags: defaultRarFlags },
                files: generator([{ fileHeader: sourceHeader, extraction: new Uint8Array(19) }])
            })),
            write: vi.fn(() => true)
        } as never);

        await expect(readArchive(rarFile(), vi.fn())).rejects.toThrow("El archivo RAR está dañado: el tamaño extraído no coincide con el declarado.");
    });

    it("stops RAR output before an entry can exceed the real byte limit", async () => {
        const sourceHeader = rarHeader({ packSize: 20, unpSize: 20 });
        const originalWrite = vi.fn((_fileDescriptor: number, _buffer: number, _size: number) => true);
        const extractor = {
            dataFileMap: {},
            dataFiles: {},
            getFileList: () => ({
                arcHeader: { comment: "", flags: defaultRarFlags },
                fileHeaders: generator([sourceHeader])
            }),
            write: originalWrite,
            extract: vi.fn(() => ({
                arcHeader: { comment: "", flags: defaultRarFlags },
                files: (function* extractFiles() {
                    if (!extractor.write(1, 0, MAX_SOURCE_FILE_SIZE + 1)) {
                        throw new Error("write rejected");
                    }
                    yield { fileHeader: sourceHeader, extraction: new Uint8Array() };
                })()
            }))
        };
        mockedCreateExtractor.mockResolvedValue(extractor as never);

        await expect(readArchive(rarFile(), vi.fn())).rejects.toThrow("supera el límite seguro de 5 MB durante la extracción");
        expect(originalWrite).not.toHaveBeenCalled();
    });

    it("stops RAR output before cumulative writes exceed the real total limit", async () => {
        const headers = Array.from({ length: 11 }, (_, index) => rarHeader({ name: `src/file-${index}.ts` }));
        const originalWrite = vi.fn((_fileDescriptor: number, _buffer: number, _size: number) => true);
        const extractor = {
            dataFileMap: {},
            dataFiles: {},
            getFileList: () => ({
                arcHeader: { comment: "", flags: defaultRarFlags },
                fileHeaders: generator(headers)
            }),
            write: originalWrite,
            extract: vi.fn(() => ({
                arcHeader: { comment: "", flags: defaultRarFlags },
                files: (function* extractFiles() {
                    for (let index = 0; index < headers.length; index += 1) {
                        if (!extractor.write(index + 1, 0, MAX_SOURCE_FILE_SIZE)) {
                            throw new Error("write rejected");
                        }
                    }
                    yield { fileHeader: headers[0]!, extraction: new Uint8Array() };
                })()
            }))
        };
        mockedCreateExtractor.mockResolvedValue(extractor as never);

        await expect(readArchive(rarFile(), vi.fn())).rejects.toThrow("supera el límite seguro de 50 MB durante la extracción");
        expect(originalWrite).toHaveBeenCalledTimes(10);
    });

    it("rejects unsafe traversal paths", async () => {
        const archive = await zipFile({ "../outside.ts": "export const unsafe = true;" });

        await expect(readArchive(archive, vi.fn())).rejects.toThrow("El archivo comprimido contiene una ruta interna no segura.");
    });

    it("rejects source entries whose declared size is over the per-file limit", async () => {
        const archive = await zipFile({
            "src/oversized.ts": new Uint8Array(MAX_SOURCE_FILE_SIZE + 1).fill(65)
        });

        await expect(readArchive(archive, vi.fn())).rejects.toThrow("Un archivo de código supera el límite seguro de 5 MB.");
    });

    it("rejects suspicious compression ratios before extracting the source", async () => {
        const zip = new JSZip();
        zip.file("src/repeated.ts", "a".repeat(500_000));
        const data = await zip.generateAsync({ type: "arraybuffer", compression: "DEFLATE", compressionOptions: { level: 9 } });
        const archive = new File([data], "project.zip", { type: "application/zip" });

        await expect(readArchive(archive, vi.fn())).rejects.toThrow("El archivo comprimido contiene una entrada con una compresión sospechosa.");
    });

    it("allows small repetitive source files below the ratio-check threshold", async () => {
        const zip = new JSZip();
        zip.file("src/small.ts", "a".repeat(1_000));
        const data = await zip.generateAsync({ type: "arraybuffer", compression: "DEFLATE", compressionOptions: { level: 9 } });
        const archive = new File([data], "project.zip", { type: "application/zip" });

        const result = await readArchive(archive, vi.fn());

        expect(result.files).toHaveLength(1);
        expect(result.files[0]?.size).toBe(1_000);
    });

    it("rejects ZIP entries whose CRC does not match their extracted content", async () => {
        const zip = new JSZip();
        zip.file("main.ts", "export const ready = true;");
        const data = await zip.generateAsync({ type: "arraybuffer", compression: "STORE" });
        const bytes = new Uint8Array(data);
        const view = new DataView(data);
        const fileNameLength = view.getUint16(26, true);
        const extraLength = view.getUint16(28, true);
        const contentOffset = 30 + fileNameLength + extraLength;
        bytes[contentOffset] = (bytes[contentOffset] ?? 0) ^ 0xff;
        const archive = new File([data], "corrupted.zip", { type: "application/zip" });

        await expect(readArchive(archive, vi.fn())).rejects.toThrow("El archivo ZIP está dañado: la verificación CRC no coincide.");
    });

    it("rejects archives with too many entries", async () => {
        const zip = new JSZip();
        for (let index = 0; index <= MAX_ARCHIVE_ENTRIES; index += 1) {
            zip.file(`file-${index}.ts`, "");
        }
        const data = await zip.generateAsync({ type: "arraybuffer" });
        const archive = new File([data], "many-files.zip", { type: "application/zip" });

        await expect(readArchive(archive, vi.fn())).rejects.toThrow("El archivo comprimido supera el límite de 10,000 entradas.");
    });
});
