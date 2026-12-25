import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { APP_NAME, PREVIOUS_APP_NAME } from "@/lib/brand";

const root = process.cwd();
const read = (file: string) => readFileSync(path.join(root, file), "utf8");

/** Every file under these folders whose words can reach someone. */
function files(dir: string): string[] {
    return readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((entry) => {
        const file = path.join(dir, entry.name);
        if (entry.isDirectory()) return entry.name === "__tests__" ? [] : files(file);
        return /\.(tsx?|css|js|html|json|txt)$/.test(entry.name) || entry.name.startsWith("whatsnew-") ? [file] : [];
    });
}

describe("the app's name", () => {
    it("is written once in the code, and the old one is gone", () => {
        const places = [...files("src"), ...files("public")].filter((file) => file !== "src/lib/brand.ts");
        // The name with its capitals. Lower-case farmconnect stays in the package name and storage keys.
        expect(places.filter((file) => /Farm ?Connect\b/.test(read(file).replace(/farmConnect(Db|Auth)/g, "")))).toEqual([]);
        expect(places.filter((file) => read(file).includes(APP_NAME))).toEqual(["public/offline.html"]);
    });

    it("is the same on the offline page", () => {
        expect(read("public/offline.html")).toContain(`<title>No connection · ${APP_NAME}</title>`);
    });

    it("is the same under the Android icon, and the package name hasn't moved", () => {
        const twa = JSON.parse(read("android/twa-manifest.json"));
        expect(twa).toMatchObject({ name: APP_NAME, launcherName: APP_NAME, packageId: "io.github.sampath2025.farmconnect" });
    });

    it("opens the store title and description", () => {
        expect(read("android/store/listing/en-US/title.txt").startsWith(APP_NAME)).toBe(true);
        expect(read("android/store/listing/en-US/full_description.txt").startsWith(APP_NAME)).toBe(true);
        for (const file of files("android/store/listing")) expect(read(file)).not.toContain(PREVIOUS_APP_NAME);
    });
});
