/**
 * 模块用途：
 *   Markdown 正文渲染工厂模块（基于 `markdown-it`）。
 *   提供统一的文章正文 HTML 渲染能力：
 *   1. 自动为所有 `<table>` 包裹 `<div class="table-scroll-wrap">` 横向滚动容器
 *   2. 自动为短行内 `<code>` 参数（如 `-bsp1`、`.zst`）添加 `code-short` 防断行类
 *   3. 自动将文章内相对路径图片（如 `../../assets/...`）解析为 Vite 静态资源 URL
 *   4. 为外部链接补全 `target="_blank" rel="noopener noreferrer"`
 *
 * 使用方法：
 *   import { createMarkdownRenderer } from '../utils/markdownRenderer';
 *   const renderMarkdown = createMarkdownRenderer({ resolveImageSrc });
 *   const html = renderMarkdown(markdownBody);
 */

import MarkdownIt from 'markdown-it';

export interface MarkdownRendererOptions {
	resolveImageSrc?: (rawSrc: string) => string;
}

export function createMarkdownRenderer(
	options: MarkdownRendererOptions = {},
): (markdown: string) => string {
	const md = new MarkdownIt({
		html: true,
		linkify: true,
		typographer: false,
	});

	const defaultTableOpen =
		md.renderer.rules.table_open ??
		((tokens, idx, opts, _env, self) => self.renderToken(tokens, idx, opts));
	const defaultTableClose =
		md.renderer.rules.table_close ??
		((tokens, idx, opts, _env, self) => self.renderToken(tokens, idx, opts));

	md.renderer.rules.table_open = (tokens, idx, opts, env, self) => {
		return `<div class="table-scroll-wrap">${defaultTableOpen(tokens, idx, opts, env, self)}`;
	};

	md.renderer.rules.table_close = (tokens, idx, opts, env, self) => {
		return `${defaultTableClose(tokens, idx, opts, env, self)}</div>`;
	};

	md.renderer.rules.code_inline = (tokens, idx) => {
		const token = tokens[idx];
		const raw = token.content ?? '';
		const trimmed = raw.trim();
		const isShort = trimmed.length > 0 && trimmed.length <= 24 && !/\s/.test(trimmed);
		const classAttr = isShort ? ' class="code-short"' : '';
		return `<code${classAttr}>${md.utils.escapeHtml(raw)}</code>`;
	};

	const defaultImageRule =
		md.renderer.rules.image ??
		((tokens, idx, opts, _env, self) => self.renderToken(tokens, idx, opts));

	md.renderer.rules.image = (tokens, idx, opts, env, self) => {
		const token = tokens[idx];
		const srcAttr = token.attrGet('src');
		if (typeof srcAttr === 'string' && options.resolveImageSrc) {
			token.attrSet('src', options.resolveImageSrc(srcAttr));
		}
		return defaultImageRule(tokens, idx, opts, env, self);
	};

	const defaultLinkOpen =
		md.renderer.rules.link_open ??
		((tokens, idx, opts, _env, self) => self.renderToken(tokens, idx, opts));

	md.renderer.rules.link_open = (tokens, idx, opts, env, self) => {
		const token = tokens[idx];
		const href = token.attrGet('href');
		if (typeof href === 'string' && /^https?:\/\//i.test(href)) {
			token.attrSet('target', '_blank');
			token.attrSet('rel', 'noopener noreferrer');
		}
		return defaultLinkOpen(tokens, idx, opts, env, self);
	};

	return (markdown: string) => md.render(markdown ?? '');
}
