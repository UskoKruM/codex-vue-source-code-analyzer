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

test("switches theme and persists it after reload", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Activar modo oscuro" }).click();
    await expect(page.locator("html")).toHaveClass(/dark/u);
    await page.reload();
    await expect(page.locator("html")).toHaveClass(/dark/u);
});
