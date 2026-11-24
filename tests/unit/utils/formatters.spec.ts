import { describe, expect, it } from "vitest";
import { formatBytes, formatNumber, formatPercentage, formatUtcFilenameTimestamp } from "@/utils/formatters";

describe("formatNumber", () => {
    it("adds thousands separators using the Peruvian Spanish locale", () => {
        expect(formatNumber(7561)).toBe("7,561");
        expect(formatNumber(1_250_000)).toBe("1,250,000");
    });
});

describe("formatPercentage", () => {
    it.each([
        [0, "0%"],
        [0.34, "0.3%"],
        [12.34, "12.3%"],
        [100, "100%"]
    ])("formats %s as %s", (value, expected) => {
        expect(formatPercentage(value)).toBe(expected);
    });
});

describe("formatBytes", () => {
    it.each([
        [0, "0 B"],
        [1023, "1,023 B"],
        [1024, "1 KB"],
        [1536, "1.5 KB"],
        [10 * 1024 * 1024, "10 MB"],
        [2 * 1024 ** 3, "2 GB"]
    ])("formats %s bytes as %s", (value, expected) => {
        expect(formatBytes(value)).toBe(expected);
    });
});

describe("formatUtcFilenameTimestamp", () => {
    it("creates a Windows-safe UTC timestamp", () => {
        expect(formatUtcFilenameTimestamp(new Date("2026-11-24T13:45:30.456Z")))
            .toBe("2026-11-24T13-45-30Z");
    });

    it("does not depend on the local timezone", () => {
        expect(formatUtcFilenameTimestamp(new Date("2026-01-01T00:00:00.999-05:00")))
            .toBe("2026-01-01T05-00-00Z");
    });
});
