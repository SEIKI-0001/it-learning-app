import path from "node:path";
import { defineConfig } from "vitest/config";

// 教材データの server-only は「クライアントへ全文を載せない」ための印で、秘密を守るものではない。
// テストから直接読めるよう、この2ファイルに限って外す。ほかの server-only は本物のまま効かせる。
const contentLibraries = ["lib/topicLibrary.ts", "lib/themeExamQuestions.ts"].map((file) =>
  path.resolve(__dirname, file),
);

export default defineConfig({
  plugins: [
    {
      name: "allow-content-libraries-in-tests",
      enforce: "pre",
      resolveId(source, importer) {
        if (source === "server-only" && importer && contentLibraries.includes(importer)) {
          return path.resolve(__dirname, "node_modules/server-only/empty.js");
        }
      },
    },
  ],
  resolve: {
    alias: { "@": path.resolve(__dirname, ".") },
  },
  test: {
    include: ["test/**/*.test.{ts,tsx}"],
    setupFiles: ["./test/setup.ts"],
    environment: "node",
  },
});
