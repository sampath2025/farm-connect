#!/usr/bin/env node
// Fails when user-facing text or the Play listing describes a feature that Google Play only allows
// from organization accounts (financial, health, government, VPN), or when the listing breaks Play's
// length limits. FarmConnect is published from a personal account, and in Dec 2026 Play rejected it
// over a "pay later" credit line. See docs/play-rejections.md.
//
// Allow a deliberate mention by putting "play-policy: allow" on that line, or "play-policy: allow-next-line"
// on the line before it (in JSX: {/* play-policy: allow-next-line */}).
//
// Usage: node scripts/play-policy-check.mjs [root]
import { readdirSync, readFileSync, statSync, existsSync } from "node:fs";
import path from "node:path";

const root = path.resolve(process.argv[2] ?? ".");

/** Folders whose text reaches people: pages, components, shared copy, and the listing and release notes sent to Play. */
const SCAN = ["src/app", "src/components", "src/lib", "android/store/listing", "android/store/whatsnew"];
const EXTENSIONS = new Set([".ts", ".tsx", ".md", ".txt", ".json"]);
const SKIP = [/\.test\.tsx?$/, /node_modules/];

/** Each rule names the Play policy area it would pull the app into. */
export const RULES = [
    { area: "financial", pattern: /\bpay[\s-]*later\b/i },
    { area: "financial", pattern: /\bbuy now,?\s*pay later\b|\bBNPL\b/i },
    { area: "financial", pattern: /\b(line of credit|credit line|credit limit|credit left)\b/i },
    { area: "financial", pattern: /\b(loans?|lending|borrow(ing)?|EMI|instal(l)?ments?|interest rate)\b/i },
    // Lower case only, so the Wallet icon from lucide-react doesn't count.
    { area: "financial", pattern: /\b(wallets?|crypto(currency)?|stock trading|invest(ing|ment)s?|mutual funds?|insurance)\b/ },
    { area: "health", pattern: /\b(medical|medicine|diagnos(is|e)|prescriptions?|patients?|clinic(al)?|therap(y|ies))\b/i },
    { area: "government", pattern: /\b(government|govt\.?|ministry|official scheme)\b/i },
    { area: "vpn", pattern: /\b(VPN|VpnService)\b/ },
];

/** Play's own limits for the default store listing. */
export const LISTING_LIMITS = { "title.txt": 30, "short_description.txt": 80, "full_description.txt": 4000 };

function walk(dir, out = []) {
    if (!existsSync(dir)) return out;
    for (const name of readdirSync(dir)) {
        const full = path.join(dir, name);
        if (SKIP.some((re) => re.test(full))) continue;
        if (statSync(full).isDirectory()) walk(full, out);
        else if (EXTENSIONS.has(path.extname(name)) || name.startsWith("whatsnew-")) out.push(full);
    }
    return out;
}

export function scanText(text) {
    const findings = [];
    const lines = text.split("\n");
    lines.forEach((line, i) => {
        if (/play-policy: allow(?!-)/.test(line)) return;
        if (i > 0 && /play-policy: allow-next-line/.test(lines[i - 1])) return;
        for (const rule of RULES) {
            const match = line.match(rule.pattern);
            if (match) findings.push({ line: i + 1, area: rule.area, word: match[0] });
        }
    });
    return findings;
}

export function checkListing(dir) {
    const problems = [];
    for (const [file, limit] of Object.entries(LISTING_LIMITS)) {
        const full = path.join(dir, file);
        if (!existsSync(full)) {
            problems.push(`${file} is missing`);
            continue;
        }
        const length = [...readFileSync(full, "utf8").replace(/\n+$/, "")].length;
        if (length === 0) problems.push(`${file} is empty`);
        if (length > limit) problems.push(`${file} is ${length} characters, over Play's limit of ${limit}`);
    }
    return problems;
}

function main() {
    let failed = false;
    for (const dir of SCAN) {
        for (const file of walk(path.join(root, dir))) {
            for (const f of scanText(readFileSync(file, "utf8"))) {
                failed = true;
                console.error(`${path.relative(root, file)}:${f.line}  "${f.word}" reads as a ${f.area} feature`);
            }
        }
    }
    for (const problem of checkListing(path.join(root, "android/store/listing/en-US"))) {
        failed = true;
        console.error(`android/store/listing/en-US: ${problem}`);
    }
    if (failed) {
        console.error("\nGoogle Play only lets organization accounts offer financial, health, government or VPN features.");
        console.error("Reword it, or mark a deliberate mention with play-policy: allow. See docs/play-rejections.md.");
        process.exit(1);
    }
    console.log("Play policy check passed.");
}

if (import.meta.url === `file://${process.argv[1]}`) main();
