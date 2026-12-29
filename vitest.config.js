import { defineConfig } from "vitest/config";

export default defineConfig({
    test: {
        include: ["src/**/*.test.ts", "test/**/*.test.js"],
        // On Windows, the default pool fails when the terminal was opened at "c:\" rather than "C:\"
        pool: "vmThreads",
    },
});
