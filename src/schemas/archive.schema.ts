import { z } from "zod";

export const MAX_ARCHIVE_SIZE = 100 * 1024 * 1024;
export const SUPPORTED_ARCHIVE_EXTENSIONS = ["zip", "rar"] as const;

export const archiveFileSchema = z
    .custom<File>((value) => value instanceof File, "Selecciona un archivo válido.")
    .refine((file) => file.size > 0, "El archivo está vacío.")
    .refine(
        (file) => SUPPORTED_ARCHIVE_EXTENSIONS.some((extension) => file.name.toLowerCase().endsWith(`.${extension}`)),
        "Formato no compatible. Sube un archivo .zip o .rar."
    )
    .refine((file) => file.size <= MAX_ARCHIVE_SIZE, "El archivo supera el límite de 100 MB.");

export type ArchiveFile = z.infer<typeof archiveFileSchema>;
