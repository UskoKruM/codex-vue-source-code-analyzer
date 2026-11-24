import { expect, test, type Page } from "@playwright/test";
import JSZip from "jszip";

const viewports = [
    { name: "mobile-small", width: 320, height: 800, summaryColumns: 1 },
    { name: "mobile", width: 390, height: 844, summaryColumns: 1 },
    { name: "tablet", width: 768, height: 1024, summaryColumns: 2 },
    { name: "laptop", width: 1024, height: 768, summaryColumns: 4 },
    { name: "desktop", width: 1440, height: 900, summaryColumns: 4 }
];

async function projectArchive(): Promise<Buffer> {
    const zip = new JSZip();
    const files = {
        "src/App.vue": "<template>\n  <main>Demo</main>\n</template>\n",
        "src/main.ts": "const ready = true;\nconsole.info(ready);\n",
        "src/styles.css": "body { margin: 0; }\n",
        "src/Program.cs": "class Program { static void Main() {} }\n",
        "src/query.sql": "select * from projects;\n",
        "src/report.py": "print('report')\n",
        "src/index.html": "<main>Demo</main>\n",
        "src/Main.java": "class Main {}\n",
        "src/tool.go": "package main\nfunc main() {}\n",
        "src/data.json": "{\"ready\":true}\n",
        "README.md": "# Responsive demo\n"
    };

    for (const [path, content] of Object.entries(files)) {
        zip.file(path, content);
    }

    return zip.generateAsync({ type: "nodebuffer" });
}

async function expectNoPageOverflow(page: Page): Promise<void> {
    const dimensions = await page.evaluate(() => ({
        clientWidth: document.documentElement.clientWidth,
        scrollWidth: document.documentElement.scrollWidth
    }));
    expect(dimensions.scrollWidth).toBeLessThanOrEqual(dimensions.clientWidth + 1);
}

for (const viewport of viewports) {
    test(`fits the complete report at ${viewport.name} width`, async ({ page }) => {
        await page.setViewportSize({ width: viewport.width, height: viewport.height });
        await page.goto("/");
        await expect(page.getByRole("heading", { name: /Cada línea/i })).toBeVisible();
        await expectNoPageOverflow(page);

        await page.locator("input[type='file']").setInputFiles({
            name: "responsive-project.zip",
            mimeType: "application/zip",
            buffer: await projectArchive()
        });

        await expect(page.getByRole("heading", { name: "Radiografía del proyecto" })).toBeVisible();
        await expect(page.locator(".chart-canvas svg")).toHaveCount(2);
        await expect(page.getByRole("heading", { name: "Archivos del proyecto" })).toBeVisible();
        await expectNoPageOverflow(page);

        const actualColumns = await page.locator(".summary-grid").evaluate((element) =>
            getComputedStyle(element).gridTemplateColumns.split(" ").length
        );
        expect(actualColumns).toBe(viewport.summaryColumns);

        const panelBoxes = await Promise.all(
            [".upload-section", ".results-section", ".charts-grid", ".files-panel", "footer"]
                .map((selector) => page.locator(selector).boundingBox())
        );
        for (const box of panelBoxes) {
            expect(box).not.toBeNull();
            expect(box?.x ?? -1).toBeGreaterThanOrEqual(0);
            expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(viewport.width + 1);
        }

        if (viewport.width <= 420) {
            const exportButtons = await page.locator(".export-actions button").all();
            expect(exportButtons).toHaveLength(2);
            const firstBox = await exportButtons[0]?.boundingBox();
            const secondBox = await exportButtons[1]?.boundingBox();
            expect((secondBox?.y ?? 0)).toBeGreaterThan((firstBox?.y ?? 0));
            await expect(page.getByText("Top 5", { exact: true })).toHaveCount(2);
        }
    });
}
