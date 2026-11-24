import { readFile } from "node:fs/promises";
import { expect, test, type Download, type Page } from "@playwright/test";
import JSZip from "jszip";

async function uploadArchive(page: Page, fileCount = 18): Promise<void> {
    const zip = new JSZip();
    for (let index = 1; index <= fileCount; index += 1) {
        const extension = index % 2 === 0 ? "ts" : "vue";
        const content = Array.from({ length: index }, (_, line) => `const value${line} = ${line};`).join("\n");
        zip.file(`src/module-${String(index).padStart(2, "0")}.${extension}`, content);
    }
    const archive = await zip.generateAsync({ type: "nodebuffer" });

    await page.locator("input[type='file']").setInputFiles({
        name: "reporte-demo.zip",
        mimeType: "application/zip",
        buffer: archive
    });
    await expect(page.getByRole("heading", { name: "Radiografía del proyecto" })).toBeVisible();
}

async function downloadedText(download: Download): Promise<string> {
    const path = await download.path();
    if (!path) {
        throw new Error("La descarga no creó un archivo temporal.");
    }
    return readFile(path, "utf8");
}

test("reports invalid and corrupted archives without displaying a report", async ({ page }) => {
    await page.goto("/");
    await page.locator("input[type='file']").setInputFiles({
        name: "project.txt",
        mimeType: "text/plain",
        buffer: Buffer.from("not an archive")
    });
    await expect(page.getByRole("alert")).toContainText("Formato no compatible");
    await expect(page.getByRole("heading", { name: "Radiografía del proyecto" })).toHaveCount(0);

    await page.locator("input[type='file']").setInputFiles({
        name: "corrupted.zip",
        mimeType: "application/zip",
        buffer: Buffer.from("corrupted zip")
    });
    await expect(page.getByRole("alert")).toContainText("No pudimos analizar el archivo");
    await expect(page.getByRole("heading", { name: "Radiografía del proyecto" })).toHaveCount(0);

    const suspiciousZip = new JSZip();
    suspiciousZip.file("src/repeated.ts", "a".repeat(500_000));
    const suspiciousArchive = await suspiciousZip.generateAsync({
        type: "nodebuffer",
        compression: "DEFLATE",
        compressionOptions: { level: 9 }
    });
    await page.locator("input[type='file']").setInputFiles({
        name: "suspicious.zip",
        mimeType: "application/zip",
        buffer: suspiciousArchive
    });
    await expect(page.getByRole("alert")).toContainText("compresión sospechosa");
    await expect(page.getByRole("heading", { name: "Radiografía del proyecto" })).toHaveCount(0);
});

test("filters, searches, sorts and progressively reveals report rows", async ({ page }) => {
    await page.goto("/");
    await uploadArchive(page);

    await expect(page.locator("tbody tr")).toHaveCount(15);
    await expect(page.getByText("18 resultados", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Mostrar más archivos" }).click();
    await expect(page.locator("tbody tr")).toHaveCount(18);

    await page.getByRole("searchbox", { name: "Buscar archivos" }).fill("module-03");
    await expect(page.locator("tbody tr")).toHaveCount(1);
    await expect(page.locator("tbody tr")).toContainText("module-03.vue");

    await page.getByRole("searchbox", { name: "Buscar archivos" }).fill("");
    await page.getByLabel("Filtrar por lenguaje").selectOption("TypeScript");
    await expect(page.getByText("9 resultados", { exact: true })).toBeVisible();
    await expect(page.locator("tbody tr")).toHaveCount(9);

    await page.getByRole("button", { name: /Líneas/u }).click();
    await expect(page.locator("tbody tr").first()).toContainText("module-02.ts");
});

test("downloads CSV and TXT reports with an identifiable UTC timestamp", async ({ page }) => {
    await page.goto("/");
    await uploadArchive(page, 3);

    const csvPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Exportar CSV" }).click();
    const csv = await csvPromise;
    expect(csv.suggestedFilename()).toMatch(/^reporte-demo-reporte_\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}Z\.csv$/u);
    const csvContent = await downloadedText(csv);
    expect(csvContent).toContain('"Archivo","Lenguaje","Extensión","Líneas","Porcentaje","Bytes"');
    expect(csvContent).toContain('"src/module-01.vue"');

    const txtPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Exportar TXT" }).click();
    const txt = await txtPromise;
    expect(txt.suggestedFilename()).toMatch(/^reporte-demo-reporte_\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}Z\.txt$/u);
    const txtContent = await downloadedText(txt);
    expect(txtContent).toContain("Archivo\tLenguaje\tExtensión\tLíneas\tPorcentaje\tBytes");
    expect(txtContent).toContain("src/module-01.vue\tVue\tvue");
});

test("neutralizes archive paths that spreadsheet applications could execute as formulas", async ({ page }) => {
    const zip = new JSZip();
    zip.file("=2+2.ts", "export const value = 4;\n");
    zip.file("+SUM(1,2).js", "export const total = 3;\n");
    zip.file("@danger.py", "print('safe')\n");
    zip.file("-1.sql", "select 1;\n");
    const archive = await zip.generateAsync({ type: "nodebuffer" });

    await page.goto("/");
    await page.locator("input[type='file']").setInputFiles({
        name: "formula-project.zip",
        mimeType: "application/zip",
        buffer: archive
    });
    await expect(page.getByRole("heading", { name: "Radiografía del proyecto" })).toBeVisible();

    const csvPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Exportar CSV" }).click();
    const csvContent = await downloadedText(await csvPromise);
    expect(csvContent).toContain('"\'=2+2.ts"');
    expect(csvContent).toContain('"\'+SUM(1,2).js"');
    expect(csvContent).toContain('"\'@danger.py"');
    expect(csvContent).toContain('"\'-1.sql"');

    const txtPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Exportar TXT" }).click();
    const txtContent = await downloadedText(await txtPromise);
    expect(txtContent).toContain("'=2+2.ts\tTypeScript\tts");
    expect(txtContent).toContain("'+SUM(1,2).js\tJavaScript\tjs");
    expect(txtContent).toContain("'@danger.py\tPython\tpy");
    expect(txtContent).toContain("'-1.sql\tSQL\tsql");
});
