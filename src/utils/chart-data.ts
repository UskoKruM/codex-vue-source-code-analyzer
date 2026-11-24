import type { BreakdownItem } from "@/types/analysis";

export function groupBreakdownItems(
    items: BreakdownItem[],
    maximumItems = 8,
    othersLabel = "Others"
): BreakdownItem[] {
    if (items.length <= maximumItems) {
        return items;
    }

    const leadingItems = items.slice(0, maximumItems - 1);
    const remainingItems = items.slice(maximumItems - 1);

    return [
        ...leadingItems,
        {
            label: othersLabel,
            color: "#8b949e",
            lines: remainingItems.reduce((total, item) => total + item.lines, 0),
            files: remainingItems.reduce((total, item) => total + item.files, 0),
            percentage: remainingItems.reduce((total, item) => total + item.percentage, 0)
        }
    ];
}
