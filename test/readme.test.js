import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, beforeAll, expect, it } from "vitest";

const root = join(import.meta.dirname, "..");
const workDir = join(root, "node_modules", ".readme-check");
const readme = readFileSync(join(root, "README.md"), "utf8");
const source = readFileSync(join(root, "src", "index.ts"), "utf8");

beforeAll(() => {
    rmSync(workDir, { recursive: true, force: true });
    mkdirSync(workDir, { recursive: true });
});
afterAll(() => {
    rmSync(workDir, { recursive: true, force: true });
});

it("mentions every export in the API section", () => {
    const api = readme.split("## API")[1].split("\n## ")[0];
    const names = [...source.matchAll(/^export \{([^}]*)\}/gm)].flatMap(
        ([, list]) => list.replaceAll(/\btype\s/g, "").match(/\w+/g),
    );
    expect(names).toContain("createLoggerFor");
    expect(names).toContain("LoggerConfig");
    const missing = names.filter(
        (name) => !new RegExp(`\\b${name}\\b`).test(api),
    );
    expect(missing).toEqual([]);
});

it("has examples that type-check", { timeout: 30_000 }, () => {
    const examples = [...readme.matchAll(/^```ts\r?\n([\s\S]*?)^```/gm)];
    expect(examples.length).toBeGreaterThan(0);
    examples.forEach(([, code], index) => {
        writeFileSync(join(workDir, `example-${index + 1}.ts`), code);
    });
    writeFileSync(
        join(workDir, "tsconfig.json"),
        JSON.stringify({
            extends: "../../tsconfig.json",
            compilerOptions: {
                paths: {
                    "@tobes31415/console-logger": ["../../src/index.ts"],
                },
            },
            include: ["*.ts"],
        }),
    );
    const tsc = join(root, "node_modules", "typescript", "bin", "tsc");
    let errors = "";
    try {
        execFileSync(process.execPath, [tsc, "-p", workDir], {
            encoding: "utf8",
        });
    } catch (error) {
        errors = error.stdout || String(error);
    }
    expect(errors).toBe("");
});
