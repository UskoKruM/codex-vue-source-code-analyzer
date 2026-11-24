import { describe, expect, it } from "vitest";
import type { BreakdownItem } from "@/types/analysis";
import { groupBreakdownItems } from "@/utils/chart-data";

function item(label: string, lines: number, files: number, percentage: number): BreakdownItem {
    return { label, color: "#123456", lines, files, percentage };
}

describe("groupBreakdownItems", () => {
    it("keeps short collections unchanged", () => {
        const items = [item("Vue", 20, 2, 40), item("TypeScript", 30, 3, 60)];

        expect(groupBreakdownItems(items)).toBe(items);
    });

    it("groups categories beyond the visible limit as Others", () => {
        const items = [
            item("A", 50, 5, 50),
            item("B", 20, 2, 20),
            item("C", 15, 2, 15),
            item("D", 10, 1, 10),
            item("E", 5, 1, 5)
        ];

        expect(groupBreakdownItems(items, 4)).toEqual([
            items[0],
            items[1],
            items[2],
            { label: "Others", color: "#8b949e", lines: 15, files: 2, percentage: 15 }
        ]);
    });

    it("supports a localized Others label and exact limits", () => {
        const items = [item("A", 60, 6, 60), item("B", 40, 4, 40)];

        expect(groupBreakdownItems(items, 2, "Otros")).toBe(items);
        expect(groupBreakdownItems(items, 1, "Otros")).toEqual([
            { label: "Otros", color: "#8b949e", lines: 100, files: 10, percentage: 100 }
        ]);
    });
});
