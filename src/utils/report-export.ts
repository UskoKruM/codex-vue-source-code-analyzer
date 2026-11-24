const SPREADSHEET_FORMULA_PREFIX = /^[\s]*[=+\-@]/u;
const LEADING_CONTROL_CHARACTER = /^[\t\r\n]/u;
const UNSAFE_FILENAME_CHARACTERS = /[<>:"/\\|?*\u0000-\u001f\u007f]/gu;

export function neutralizeSpreadsheetFormula(value: string | number): string {
    const text = String(value);
    return SPREADSHEET_FORMULA_PREFIX.test(text) || LEADING_CONTROL_CHARACTER.test(text)
        ? `'${text}`
        : text;
}

export function escapeCsvCell(value: string | number): string {
    const safeValue = neutralizeSpreadsheetFormula(value);
    return `"${safeValue.replaceAll('"', '""')}"`;
}

export function sanitizeTsvCell(value: string | number): string {
    const singleLineValue = String(value).replace(/[\t\r\n]+/gu, " ");
    return neutralizeSpreadsheetFormula(singleLineValue);
}

export function sanitizeDownloadBaseName(archiveName: string): string {
    const withoutExtension = archiveName.trim().replace(/\.(?:zip|rar)$/iu, "");
    const sanitized = withoutExtension
        .normalize("NFKC")
        .replace(UNSAFE_FILENAME_CHARACTERS, "-")
        .replace(/\s+/gu, " ")
        .replace(/^[.\s-]+|[.\s-]+$/gu, "")
        .slice(0, 120);
    return sanitized || "reporte-proyecto";
}
