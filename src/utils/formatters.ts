export function formatNumber(value: number): string {
    return new Intl.NumberFormat("es-PE").format(value);
}

export function formatPercentage(value: number): string {
    if (value === 0) {
        return "0%";
    }
    return `${new Intl.NumberFormat("es-PE", { maximumFractionDigits: 1, minimumFractionDigits: value < 1 ? 1 : 0 }).format(value)}%`;
}

export function formatBytes(bytes: number): string {
    if (bytes === 0) {
        return "0 B";
    }

    const units = ["B", "KB", "MB", "GB"];
    const unitIndex = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
    const value = bytes / 1024 ** unitIndex;
    return `${new Intl.NumberFormat("es-PE", { maximumFractionDigits: value >= 10 ? 0 : 1 }).format(value)} ${units[unitIndex]}`;
}

export function formatUtcFilenameTimestamp(date: Date): string {
    return date.toISOString().replace(/\.\d{3}Z$/u, "Z").replaceAll(":", "-");
}
