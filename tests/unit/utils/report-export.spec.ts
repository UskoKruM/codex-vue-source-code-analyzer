import { describe, expect, it } from "vitest";
import {
    escapeCsvCell,
    neutralizeSpreadsheetFormula,
    sanitizeDownloadBaseName,
    sanitizeTsvCell
} from "@/utils/report-export";

describe("report export security", () => {
    it.each([
        "=2+2",
        "+SUM(1,2)",
        "-10+20",
        "@SUM(A1:A2)",
        "   =HYPERLINK(\"https://example.com\")"
    ])("neutralizes spreadsheet formula input %s", (value) => {
        expect(neutralizeSpreadsheetFormula(value)).toBe(`'${value}`);
    });

    it("does not alter ordinary text or numeric values", () => {
        expect(neutralizeSpreadsheetFormula("src/main.ts")).toBe("src/main.ts");
        expect(neutralizeSpreadsheetFormula(7_561)).toBe("7561");
    });

    it("neutralizes formulas before applying CSV quote escaping", () => {
        expect(escapeCsvCell('=HYPERLINK("https://example.com")'))
            .toBe('"\'=HYPERLINK(""https://example.com"")"');
    });

    it("removes TSV control separators and then neutralizes formulas", () => {
        expect(sanitizeTsvCell("\t=2+2\nnext"))
            .toBe("' =2+2 next");
    });

    it("creates a portable bounded download base name", () => {
        expect(sanitizeDownloadBaseName('  ..\\project:<demo>?*.zip  ')).toBe("project--demo");
        expect(sanitizeDownloadBaseName("---.rar")).toBe("reporte-proyecto");
        expect(sanitizeDownloadBaseName(`${"a".repeat(200)}.zip`)).toHaveLength(120);
    });
});
