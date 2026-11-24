import { describe, expect, it } from "vitest";
import { publicAssetUrl } from "@/utils/public-asset";

describe("publicAssetUrl", () => {
    it("resolves assets at the site root", () => {
        expect(publicAssetUrl("favicon.svg", "/")).toBe("/favicon.svg");
    });

    it("resolves assets below a deployment subpath", () => {
        expect(publicAssetUrl("/favicon.svg", "/tools/analyzer/")).toBe("/tools/analyzer/favicon.svg");
    });

    it("normalizes a base path without a trailing slash", () => {
        expect(publicAssetUrl("icons/logo.svg", "/tools/analyzer")).toBe("/tools/analyzer/icons/logo.svg");
    });
});
