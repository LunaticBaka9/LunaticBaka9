/**
 * 模块用途：
 *   Vite + Vue 3 + TypeScript 主构建配置，定义 GitHub Pages `base` 路径、
 *   目标浏览器兼容性（Chrome 86 / Edge 44 / ES2018），并在构建结束时生成静态 `rss.xml`。
 *
 * 使用方法：
 *   由 `vite` / `vite build` / `vite preview` 自动加载。
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import vue from "@vitejs/plugin-vue";
import { defineConfig, type Plugin } from "vite";
import { SITE_DESCRIPTION, SITE_TITLE } from "./src/consts.ts";
import { parseFrontmatter } from "./src/utils/frontmatterParser.ts";

const ROOT_DIR = path.dirname(fileURLToPath(import.meta.url));
const SITE_ORIGIN = "https://lunaticbaka9.github.io";
const BASE_PATH = "/LunaticBaka9/";

function escapeXml(raw: string): string {
    return raw
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&apos;");
}

function createRssBuildPlugin(): Plugin {
    return {
        name: "generate-static-rss",
        closeBundle() {
            const blogDir = path.resolve(ROOT_DIR, "src/content/blog");
            const outDir = path.resolve(ROOT_DIR, "dist");
            if (!fs.existsSync(blogDir) || !fs.existsSync(outDir)) return;

            const files = fs.readdirSync(blogDir).filter((name) => name.endsWith(".md") || name.endsWith(".mdx"));

            const entries = files
                .map((fileName) => {
                    const raw = fs.readFileSync(path.join(blogDir, fileName), "utf8");
                    const { data } = parseFrontmatter(raw);
                    const id = fileName.replace(/\.(md|mdx)$/i, "");
                    const pubDate = new Date(String(data.pubDate ?? "1970-01-01"));
                    return {
                        id,
                        title: String(data.title ?? id),
                        description: String(data.description ?? ""),
                        pubDate,
                        draft: Boolean(data.draft),
                    };
                })
                .filter((item) => !item.draft)
                .sort((a, b) => b.pubDate.valueOf() - a.pubDate.valueOf());

            const itemsXml = entries
                .map((item) => {
                    const link = `${SITE_ORIGIN}${BASE_PATH}#/blog/${encodeURIComponent(item.id)}`;
                    return [
                        "    <item>",
                        `      <title>${escapeXml(item.title)}</title>`,
                        `      <link>${escapeXml(link)}</link>`,
                        `      <guid>${escapeXml(link)}</guid>`,
                        `      <pubDate>${item.pubDate.toUTCString()}</pubDate>`,
                        `      <description>${escapeXml(item.description)}</description>`,
                        "    </item>",
                    ].join("\n");
                })
                .join("\n");

            const rssXml = [
                '<?xml version="1.0" encoding="UTF-8"?>',
                '<rss version="2.0">',
                "  <channel>",
                `    <title>${escapeXml(SITE_TITLE)}</title>`,
                `    <link>${SITE_ORIGIN}${BASE_PATH}</link>`,
                `    <description>${escapeXml(SITE_DESCRIPTION)}</description>`,
                itemsXml,
                "  </channel>",
                "</rss>",
                "",
            ].join("\n");

            fs.writeFileSync(path.join(outDir, "rss.xml"), rssXml, "utf8");
        },
    };
}

export default defineConfig({
    base: BASE_PATH,
    plugins: [vue(), createRssBuildPlugin()],
    build: {
        outDir: "dist",
        target: ["es2018", "chrome86", "edge18"],
    },
});
