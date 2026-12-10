/**
 * 模块用途：
 *   Astro 7 Sätteri HAST 插件（satteriTableWrapperPlugin）。
 *   1. 在构建期自动用 `<div class="table-scroll-wrap">` 包裹所有 Markdown/MDX `<table>`，
 *      保证宽表格在手机窄屏下仅于表格容器内部横向滚动，不撑出窗口右边界。
 *   2. 为非代码块内的短行内 `<code>` 参数（如 `-bsp1`、`.zst`）追加 `code-short` 类，
 *      防止参数在 `-` 后被折断。
 *
 * 使用方法：
 *   import { satteri } from '@astrojs/markdown-satteri';
 *   import { satteriTableWrapperPlugin } from './src/utils/rehypeTableWrapper';
 *   markdown: { processor: satteri({ hastPlugins: [satteriTableWrapperPlugin] }) }
 */

import type { HastPluginDefinition } from 'satteri';

function toClassList(raw: unknown): string[] {
	if (Array.isArray(raw)) {
		return raw.filter((item): item is string => typeof item === 'string');
	}
	if (typeof raw === 'string') {
		return raw.split(/\s+/).filter(Boolean);
	}
	return [];
}

export const satteriTableWrapperPlugin: HastPluginDefinition = {
	name: 'satteri-table-scroll-wrapper',
	element: {
		filter: ['table', 'code'],
		visit(node, ctx) {
			const parent = ctx.parent(node);

			if (node.tagName === 'table') {
				const parentClasses =
					parent?.type === 'element' ? toClassList(parent.properties?.className) : [];
				if (parent?.type === 'element' && parent.tagName === 'div' && parentClasses.includes('table-scroll-wrap')) {
					return;
				}
				ctx.wrapNode(node, {
					type: 'element',
					tagName: 'div',
					properties: { className: ['table-scroll-wrap'] },
					children: [],
				});
				return;
			}

			if (node.tagName === 'code') {
				if (parent?.type === 'element' && parent.tagName === 'pre') {
					return;
				}
				const text = ctx.textContent(node).trim();
				if (text.length > 0 && text.length <= 24 && !/\s/.test(text)) {
					const classes = toClassList(node.properties?.className);
					if (!classes.includes('code-short')) {
						ctx.setProperty(node, 'className', [...classes, 'code-short']);
					}
				}
			}
		},
	},
};
