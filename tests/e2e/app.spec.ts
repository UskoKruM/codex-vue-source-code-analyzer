import { expect, test } from "@playwright/test";
import JSZip from "jszip";

test("analyzes a ZIP project and reports source composition", async ({ page }) => {
    const zip = new JSZip();
    zip.file("src/App.vue", "<template>\n  <main>Hola</main>\n\n</template>\n");
    zip.file("src/main.ts", "const app = 'ready';\n\nconsole.info(app);\n");
    zip.file("README.md", "# Demo\n\nProyecto de prueba\n");
    zip.file("node_modules/library/index.js", "const ignored = true;\n");
    zip.file("public/logo.png", new Uint8Array([0, 1, 2, 3]));
    const archive = await zip.generateAsync({ type: "nodebuffer" });

    await page.goto("/");
    await expect(page.getByRole("heading", { name: /Cada línea/i })).toBeVisible();
    await page.locator("input[type='file']").setInputFiles({
        name: "demo-project.zip",
        mimeType: "application/zip",
        buffer: archive
    });

    await expect(page.getByRole("heading", { name: "Radiografía del proyecto" })).toBeVisible();
    await expect.poll(() => page.evaluate<number>("window.scrollY")).toBeGreaterThan(200);
    await expect(page.getByText("demo-project.zip")).toBeVisible();
    await expect(page.getByText("Vue", { exact: true }).first()).toBeVisible();
    await expect(page.getByText("TypeScript", { exact: true }).first()).toBeVisible();
    await expect(page.getByText("Archivos del proyecto")).toBeVisible();
    await expect(page.getByText("App.vue", { exact: true })).toBeVisible();
    await expect(page.getByText("main.ts", { exact: true })).toBeVisible();
});

test("accepts zero-byte source files and includes them in the report", async ({ page }) => {
    const zip = new JSZip();
    zip.file("src/componentsMap.ts", "");
    zip.file("src/main.ts", "export const ready = true;\n");
    const archive = await zip.generateAsync({ type: "nodebuffer" });

    await page.goto("/");
    await page.locator("input[type='file']").setInputFiles({
        name: "empty-source.zip",
        mimeType: "application/zip",
        buffer: archive
    });

    await expect(page.getByRole("heading", { name: "Radiografía del proyecto" })).toBeVisible();
    await expect(page.getByText("componentsMap.ts", { exact: true })).toBeVisible();
    await expect(page.getByText("main.ts", { exact: true })).toBeVisible();
    await expect(page.locator(".metric-card").nth(1).locator("strong")).toHaveText("2");
    await expect(page.getByRole("alert")).toHaveCount(0);
});

test("cancels an active worker without leaving a partial report", async ({ page }) => {
    const zip = new JSZip();
    // Keep the worker busy without creating a large fixture in memory. Processing
    // thousands of entries makes the cancellation state observable deterministically.
    for (let index = 0; index < 9_000; index += 1) {
        zip.file(`src/generated-${index}.ts`, "");
    }
    const archive = await zip.generateAsync({ type: "nodebuffer" });

    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await page.locator("input[type='file']").setInputFiles({
        name: "cancel-project.zip",
        mimeType: "application/zip",
        buffer: archive
    });
    const cancelButton = page.getByRole("button", { name: "Cancelar análisis" });
    await expect(cancelButton).toBeVisible();
    await cancelButton.click();

    await expect(page.getByText("Arrastra tu proyecto aquí")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Radiografía del proyecto" })).toHaveCount(0);
    await expect(page.getByRole("alert")).toHaveCount(0);
});

test("resets a completed report and analyzes a second project", async ({ page }) => {
    const firstZip = new JSZip();
    firstZip.file("src/first.ts", "export const first = true;\n");
    const secondZip = new JSZip();
    secondZip.file("src/second.py", "print('second')\n");

    await page.goto("/");
    const input = page.locator("input[type='file']");
    await input.setInputFiles({
        name: "first-project.zip",
        mimeType: "application/zip",
        buffer: await firstZip.generateAsync({ type: "nodebuffer" })
    });
    await expect(page.getByRole("heading", { name: "Radiografía del proyecto" })).toBeVisible();
    await expect(page.getByText("first.ts", { exact: true })).toBeVisible();

    await page.getByRole("button", { name: "Analizar otro proyecto" }).click();
    await expect(page.getByRole("heading", { name: "Radiografía del proyecto" })).toHaveCount(0);
    await expect(page.getByText("Arrastra tu proyecto aquí")).toBeVisible();

    await input.setInputFiles({
        name: "second-project.zip",
        mimeType: "application/zip",
        buffer: await secondZip.generateAsync({ type: "nodebuffer" })
    });
    await expect(page.getByRole("heading", { name: "Radiografía del proyecto" })).toBeVisible();
    await expect(page.getByText("second-project.zip")).toBeVisible();
    await expect(page.getByText("second.py", { exact: true })).toBeVisible();
    await expect(page.getByText("first.ts", { exact: true })).toHaveCount(0);
});

test("reports archives that contain no compatible source files", async ({ page }) => {
    const zip = new JSZip();
    zip.file("node_modules/library/index.js", "export const ignored = true;\n");
    zip.file("public/logo.png", new Uint8Array([0, 1, 2, 3]));

    await page.goto("/");
    await page.locator("input[type='file']").setInputFiles({
        name: "assets-only.zip",
        mimeType: "application/zip",
        buffer: await zip.generateAsync({ type: "nodebuffer" })
    });

    await expect(page.getByRole("alert")).toContainText("No se encontraron archivos de código fuente compatibles en el proyecto.");
    await expect(page.getByRole("heading", { name: "Radiografía del proyecto" })).toHaveCount(0);
});

test("switches theme and persists it after reload", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Activar modo oscuro" }).click();
    await expect(page.locator("html")).toHaveClass(/dark/u);
    await page.reload();
    await expect(page.locator("html")).toHaveClass(/dark/u);
});
