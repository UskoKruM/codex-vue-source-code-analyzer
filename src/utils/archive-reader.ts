import JSZip from "jszip";
import unrarWasmUrl from "node-unrar-js/esm/js/unrar.wasm?url";
import type { FileHeader } from "node-unrar-js";
import { MAX_ARCHIVE_SIZE } from "@/schemas/archive.schema";
import type { ExtractedFile } from "@/types/analysis";
import { shouldIgnorePath } from "@/utils/language-map";
import { StreamingLineCounter } from "@/utils/line-counter";

export const MAX_ARCHIVE_ENTRIES = 10_000;
export const MAX_SOURCE_FILE_SIZE = 5 * 1024 * 1024;
export const MAX_TOTAL_SOURCE_SIZE = 50 * 1024 * 1024;
export const MAX_TOTAL_UNCOMPRESSED_SIZE = 1024 * 1024 * 1024;
export const MAX_COMPRESSION_RATIO = 200;

const MAX_ARCHIVE_PATH_LENGTH = 1024;
const MAX_ARCHIVE_PATH_SEGMENT_LENGTH = 255;
const MIN_COMPRESSION_RATIO_CHECK_SIZE = 100 * 1024;
const BINARY_SAMPLE_SIZE = 8_000;
const ZIP_SIGNATURES = [
    [0x50, 0x4b, 0x03, 0x04],
    [0x50, 0x4b, 0x05, 0x06],
    [0x50, 0x4b, 0x07, 0x08]
] as const;
const RAR_SIGNATURES = [
    [0x52, 0x61, 0x72, 0x21, 0x1a, 0x07, 0x00],
    [0x52, 0x61, 0x72, 0x21, 0x1a, 0x07, 0x01, 0x00]
] as const;
const crc32Table = Uint32Array.from({ length: 256 }, (_, index) => {
    let value = index;
    for (let bit = 0; bit < 8; bit += 1) {
        value = (value & 1) === 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
    }
    return value >>> 0;
});

interface ZipEntryData {
    compressedSize: number;
    uncompressedSize: number;
    crc32: number;
}

interface GuardedZipObject extends JSZip.JSZipObject {
    // JSZip exposes streaming at runtime but omits these members from its public TypeScript declaration.
    // Keep JSZip pinned to 3.10.2 and protect this contract with the archive-reader integration tests.
    _data?: ZipEntryData | Promise<unknown>;
    internalStream(type: "uint8array"): JSZip.JSZipStreamHelper<Uint8Array>;
}

interface PreparedZipEntry {
    entry: GuardedZipObject;
    expectedCrc32: number;
    path: string;
    uncompressedSize: number;
}

interface RarDataFileRecord {
    file: unknown;
    fd: number;
}

interface GuardedRarExtractor {
    dataFileMap: Record<number, string>;
    dataFiles: Record<string, RarDataFileRecord>;
    write(fd: number, buffer: number, size: number): boolean;
}

interface RarWriteGuard {
    exceededFileLimit: boolean;
    exceededTotalLimit: boolean;
}

export interface ArchiveReadResult {
    files: ExtractedFile[];
    ignoredFiles: number;
}

function normalizePath(path: string): string {
    return path
        .replaceAll("\\", "/")
        .split("/")
        .filter((part) => part.length > 0 && part !== ".")
        .join("/");
}

function safeArchivePath(path: string): string {
    const slashPath = path.replaceAll("\\", "/");
    const parts = slashPath.split("/");
    if (
        path.length === 0
        || path.length > MAX_ARCHIVE_PATH_LENGTH
        || /[\u0000-\u001f\u007f]/u.test(path)
        || slashPath.startsWith("/")
        || /^[A-Za-z]:\//u.test(slashPath)
        || parts.includes("..")
        || parts.some((part) => part.length > MAX_ARCHIVE_PATH_SEGMENT_LENGTH)
    ) {
        throw new Error("El archivo comprimido contiene una ruta interna no segura.");
    }

    const normalized = normalizePath(path);
    if (normalized.length === 0) {
        throw new Error("El archivo comprimido contiene una ruta interna no válida.");
    }
    return normalized;
}

function validSize(value: number): boolean {
    return Number.isSafeInteger(value) && value >= 0;
}

function zipEntryMetadata(entry: GuardedZipObject): ZipEntryData {
    const data = entry._data;
    if (
        data
        && "compressedSize" in data
        && "uncompressedSize" in data
        && "crc32" in data
    ) {
        return data;
    }

    // JSZip 3.10.x replaces a valid zero-byte CompressedObject with a resolved
    // Promise for an empty string, so its private size fields no longer exist.
    if (data && "then" in data && typeof data.then === "function") {
        return { compressedSize: 0, uncompressedSize: 0, crc32: 0 };
    }

    throw new Error("No se pudieron verificar los tamaños internos del archivo ZIP.");
}

function compressionRatio(compressedSize: number, uncompressedSize: number): number {
    return uncompressedSize === 0 ? 0 : uncompressedSize / Math.max(compressedSize, 1);
}

function enforceEntryMetadata(compressedSize: number, uncompressedSize: number, isSource: boolean): void {
    if (!validSize(compressedSize) || !validSize(uncompressedSize)) {
        throw new Error("El archivo comprimido contiene tamaños internos no válidos.");
    }
    if (isSource && uncompressedSize > MAX_SOURCE_FILE_SIZE) {
        throw new Error("Un archivo de código supera el límite seguro de 5 MB.");
    }
    if (
        isSource
        && uncompressedSize >= MIN_COMPRESSION_RATIO_CHECK_SIZE
        && compressionRatio(compressedSize, uncompressedSize) > MAX_COMPRESSION_RATIO
    ) {
        throw new Error("El archivo comprimido contiene una entrada con una compresión sospechosa.");
    }
}

function enforceTotals(totalUncompressedSize: number, totalSourceSize: number): void {
    if (totalUncompressedSize > MAX_TOTAL_UNCOMPRESSED_SIZE) {
        throw new Error("El contenido declarado del archivo comprimido supera el límite seguro de 1 GB.");
    }
    if (totalSourceSize > MAX_TOTAL_SOURCE_SIZE) {
        throw new Error("El código extraído supera el límite seguro de 50 MB.");
    }
}

function matchesSignature(bytes: Uint8Array, signatures: ReadonlyArray<ReadonlyArray<number>>): boolean {
    return signatures.some((signature) => signature.every((value, index) => bytes[index] === value));
}

async function assertArchiveSignature(file: File, extension: string): Promise<void> {
    const bytes = new Uint8Array(await file.slice(0, 8).arrayBuffer());
    const valid = extension === "zip"
        ? matchesSignature(bytes, ZIP_SIGNATURES)
        : matchesSignature(bytes, RAR_SIGNATURES);
    if (!valid) {
        throw new Error(`El contenido del archivo no corresponde a un ${extension.toUpperCase()} válido.`);
    }
}

function looksBinary(data: Uint8Array): boolean {
    const sampleLength = Math.min(data.length, BINARY_SAMPLE_SIZE);
    for (let index = 0; index < sampleLength; index += 1) {
        if (data[index] === 0) {
            return true;
        }
    }
    return false;
}

function analyzeSource(path: string, data: Uint8Array): ExtractedFile | undefined {
    if (data.length > MAX_SOURCE_FILE_SIZE || looksBinary(data)) {
        return undefined;
    }

    const counter = new StreamingLineCounter();
    counter.push(data);
    return { path, lines: counter.finish(), size: data.byteLength };
}

function updateCrc32(current: number, data: Uint8Array): number {
    let value = current;
    for (const byte of data) {
        value = (crc32Table[(value ^ byte) & 0xff] ?? 0) ^ (value >>> 8);
    }
    return value >>> 0;
}

function extractZipEntry(
    entry: GuardedZipObject,
    path: string,
    maximumSize: number,
    expectedCrc32: number
): Promise<ExtractedFile | undefined> {
    return new Promise((resolve, reject) => {
        const counter = new StreamingLineCounter();
        let crc32 = 0xffffffff;
        let isBinary = false;
        let totalSize = 0;
        let sampleSize = 0;
        let settled = false;
        const stream = entry.internalStream("uint8array");

        function stop(): void {
            settled = true;
            stream.pause();
        }

        stream
            .on("data", (chunk) => {
                if (settled) {
                    return;
                }
                totalSize += chunk.byteLength;
                if (totalSize > maximumSize) {
                    stop();
                    reject(new Error("Un archivo de código supera los límites seguros durante la extracción."));
                    return;
                }

                if (sampleSize < BINARY_SAMPLE_SIZE) {
                    const remainingSample = BINARY_SAMPLE_SIZE - sampleSize;
                    const sample = chunk.subarray(0, remainingSample);
                    sampleSize += sample.byteLength;
                    if (looksBinary(sample)) {
                        isBinary = true;
                    }
                }
                crc32 = updateCrc32(crc32, chunk);
                if (!isBinary) {
                    counter.push(chunk);
                }
            })
            .on("error", (error) => {
                if (!settled) {
                    settled = true;
                    reject(error);
                }
            })
            .on("end", () => {
                if (!settled) {
                    settled = true;
                    const actualCrc32 = (crc32 ^ 0xffffffff) >>> 0;
                    if (actualCrc32 !== (expectedCrc32 >>> 0)) {
                        reject(new Error("El archivo ZIP está dañado: la verificación CRC no coincide."));
                        return;
                    }
                    resolve(isBinary ? undefined : { path, lines: counter.finish(), size: totalSize });
                }
            })
            .resume();
    });
}

function guardRarWrites(extractor: GuardedRarExtractor): RarWriteGuard {
    const originalWrite = extractor.write.bind(extractor);
    const bytesByFileDescriptor = new Map<number, number>();
    const guard: RarWriteGuard = { exceededFileLimit: false, exceededTotalLimit: false };
    let totalWritten = 0;

    extractor.write = (fileDescriptor, buffer, size) => {
        if (!validSize(size)) {
            guard.exceededFileLimit = true;
            return false;
        }

        const fileSize = (bytesByFileDescriptor.get(fileDescriptor) ?? 0) + size;
        const nextTotal = totalWritten + size;
        if (fileSize > MAX_SOURCE_FILE_SIZE) {
            guard.exceededFileLimit = true;
            return false;
        }
        if (nextTotal > MAX_TOTAL_SOURCE_SIZE) {
            guard.exceededTotalLimit = true;
            return false;
        }

        bytesByFileDescriptor.set(fileDescriptor, fileSize);
        totalWritten = nextTotal;
        return originalWrite(fileDescriptor, buffer, size);
    };

    return guard;
}

function releaseRarEntry(extractor: GuardedRarExtractor, entryName: string): void {
    const extractedName = `*Extracted*/${entryName}`;
    for (const [fileDescriptor, mappedName] of Object.entries(extractor.dataFileMap)) {
        if (mappedName === extractedName) {
            delete extractor.dataFileMap[Number(fileDescriptor)];
        }
    }
    delete extractor.dataFiles[extractedName];
}

function prepareZipEntries(archive: JSZip): { entries: PreparedZipEntry[]; ignoredFiles: number } {
    const allEntries = Object.values(archive.files);
    if (allEntries.length > MAX_ARCHIVE_ENTRIES) {
        throw new Error(`El archivo comprimido supera el límite de ${MAX_ARCHIVE_ENTRIES.toLocaleString("en-US")} entradas.`);
    }

    const entries: PreparedZipEntry[] = [];
    const paths = new Set<string>();
    let ignoredFiles = 0;
    let totalSourceSize = 0;
    let totalUncompressedSize = 0;

    for (const originalEntry of allEntries) {
        const entry = originalEntry as GuardedZipObject;
        const originalPath = entry.unsafeOriginalName ?? entry.name;
        const path = safeArchivePath(originalPath);
        if (paths.has(path)) {
            throw new Error("El archivo comprimido contiene rutas internas duplicadas.");
        }
        paths.add(path);

        if (entry.dir) {
            continue;
        }
        const metadata = zipEntryMetadata(entry);

        const isSource = !shouldIgnorePath(path);
        enforceEntryMetadata(metadata.compressedSize, metadata.uncompressedSize, isSource);
        totalUncompressedSize += metadata.uncompressedSize;
        if (isSource) {
            totalSourceSize += metadata.uncompressedSize;
            entries.push({
                entry,
                expectedCrc32: metadata.crc32,
                path,
                uncompressedSize: metadata.uncompressedSize
            });
        } else {
            ignoredFiles += 1;
        }
        enforceTotals(totalUncompressedSize, totalSourceSize);
    }

    return { entries, ignoredFiles };
}

async function readZip(file: File, onProgress: (value: number) => void): Promise<ArchiveReadResult> {
    const archive = await JSZip.loadAsync(file);
    const prepared = prepareZipEntries(archive);
    const files: ExtractedFile[] = [];
    let ignoredFiles = prepared.ignoredFiles;
    let totalSize = 0;

    for (const [index, { entry, expectedCrc32, path, uncompressedSize }] of prepared.entries.entries()) {
        const maximumSize = Math.min(MAX_SOURCE_FILE_SIZE, MAX_TOTAL_SOURCE_SIZE - totalSize, uncompressedSize);
        // ZIP extraction stays sequential so a second expanded entry is never retained while the previous one is decoded.
        // eslint-disable-next-line no-await-in-loop
        const decoded = await extractZipEntry(entry, path, maximumSize, expectedCrc32);
        if (decoded) {
            totalSize += decoded.size;
            files.push(decoded);
        } else {
            ignoredFiles += 1;
        }
        onProgress(Math.round(((index + 1) / Math.max(prepared.entries.length, 1)) * 100));
    }

    return { files, ignoredFiles };
}

function prepareRarHeaders(headers: FileHeader[]): { sourceNames: string[]; ignoredFiles: number } {
    if (headers.length > MAX_ARCHIVE_ENTRIES) {
        throw new Error(`El archivo comprimido supera el límite de ${MAX_ARCHIVE_ENTRIES.toLocaleString("en-US")} entradas.`);
    }

    const sourceNames: string[] = [];
    const paths = new Set<string>();
    let ignoredFiles = 0;
    let totalSourceSize = 0;
    let totalUncompressedSize = 0;

    for (const header of headers) {
        const path = safeArchivePath(header.name);
        if (paths.has(path)) {
            throw new Error("El archivo comprimido contiene rutas internas duplicadas.");
        }
        paths.add(path);

        if (header.flags.directory) {
            continue;
        }
        if (header.flags.encrypted) {
            throw new Error("Los archivos RAR cifrados no son compatibles.");
        }

        const isSource = !shouldIgnorePath(path);
        enforceEntryMetadata(header.packSize, header.unpSize, isSource);
        totalUncompressedSize += header.unpSize;
        if (isSource) {
            totalSourceSize += header.unpSize;
            sourceNames.push(header.name);
        } else {
            ignoredFiles += 1;
        }
        enforceTotals(totalUncompressedSize, totalSourceSize);
    }

    return { sourceNames, ignoredFiles };
}

async function readRar(file: File, onProgress: (value: number) => void): Promise<ArchiveReadResult> {
    const { createExtractorFromData } = await import("node-unrar-js");
    const [archiveData, wasmResponse] = await Promise.all([file.arrayBuffer(), fetch(unrarWasmUrl)]);
    if (!wasmResponse.ok) {
        throw new Error("No se pudo cargar el lector RAR.");
    }
    const extractor = await createExtractorFromData({
        data: archiveData,
        wasmBinary: await wasmResponse.arrayBuffer()
    });
    const listing = extractor.getFileList();
    const headers = [...listing.fileHeaders];
    if (listing.arcHeader.flags.volume || listing.arcHeader.flags.solid || headers.some((header) => header.flags.solid)) {
        throw new Error("Los archivos RAR multipartes o sólidos no son compatibles por seguridad.");
    }

    const prepared = prepareRarHeaders(headers);
    const guardedExtractor = extractor as unknown as GuardedRarExtractor;
    const writeGuard = guardRarWrites(guardedExtractor);
    const extracted = extractor.extract({ files: prepared.sourceNames }).files;
    const files: ExtractedFile[] = [];
    let ignoredFiles = prepared.ignoredFiles;
    let totalSize = 0;
    let index = 0;

    try {
        for (const entry of extracted) {
            const path = safeArchivePath(entry.fileHeader.name);
            try {
                if (entry.extraction && entry.extraction.byteLength !== entry.fileHeader.unpSize) {
                    throw new Error("El archivo RAR está dañado: el tamaño extraído no coincide con el declarado.");
                }
                const analyzed = entry.extraction ? analyzeSource(path, entry.extraction) : undefined;
                if (analyzed) {
                    totalSize += analyzed.size;
                    enforceTotals(totalSize, totalSize);
                    files.push(analyzed);
                } else {
                    ignoredFiles += 1;
                }
            } finally {
                releaseRarEntry(guardedExtractor, entry.fileHeader.name);
            }
            index += 1;
            onProgress(Math.round((index / Math.max(prepared.sourceNames.length, 1)) * 100));
        }
    } catch (error) {
        if (writeGuard.exceededFileLimit) {
            throw new Error("Un archivo de código supera el límite seguro de 5 MB durante la extracción.");
        }
        if (writeGuard.exceededTotalLimit) {
            throw new Error("El código extraído supera el límite seguro de 50 MB durante la extracción.");
        }
        throw error;
    }

    return { files, ignoredFiles };
}

export async function readArchive(file: File, onProgress: (value: number) => void): Promise<ArchiveReadResult> {
    const extension = file.name.split(".").pop()?.toLowerCase();
    if (extension !== "zip" && extension !== "rar") {
        throw new Error("Formato de archivo no compatible.");
    }
    if (file.size === 0) {
        throw new Error("El archivo está vacío.");
    }
    if (file.size > MAX_ARCHIVE_SIZE) {
        throw new Error("El archivo supera el límite de 100 MB.");
    }

    await assertArchiveSignature(file, extension);
    if (extension === "zip") {
        return readZip(file, onProgress);
    }
    return readRar(file, onProgress);
}
