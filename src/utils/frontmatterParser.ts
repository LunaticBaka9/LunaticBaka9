/**
 * 模块用途：
 *   纯 TypeScript Frontmatter 与 Markdown 正文分离解析器（零 Node Buffer 依赖）。
 *   负责从原始 `.md` 文件文本中解析 YAML 风格前置元数据（字符串、数组、数字、布尔值），
 *   并返回 `{ data, body }` 结构供内容加载器与 RSS 构建插件复用。
 *
 * 使用方法：
 *   import { parseFrontmatter } from '../utils/frontmatterParser';
 *   const { data, body } = parseFrontmatter(rawMarkdown);
 */

export type FrontmatterValue = string | number | boolean | string[];

export interface ParsedMarkdown {
	data: Record<string, FrontmatterValue>;
	body: string;
}

function stripQuotes(value: string): string {
	const trimmed = value.trim();
	if (
		trimmed.length >= 2 &&
		((trimmed.startsWith('"') && trimmed.endsWith('"')) ||
			(trimmed.startsWith("'") && trimmed.endsWith("'")))
	) {
		return trimmed.slice(1, -1);
	}
	return trimmed;
}

function parseInlineArray(raw: string): string[] {
	const inner = raw.trim().slice(1, -1).trim();
	if (!inner) return [];
	const items: string[] = [];
	let current = '';
	let quote: '"' | "'" | null = null;

	for (let i = 0; i < inner.length; i += 1) {
		const ch = inner[i];
		if ((ch === '"' || ch === "'") && inner[i - 1] !== '\\') {
			if (quote === ch) {
				quote = null;
			} else if (quote === null) {
				quote = ch;
			}
			current += ch;
		} else if (ch === ',' && quote === null) {
			const parsed = stripQuotes(current);
			if (parsed) items.push(parsed);
			current = '';
		} else {
			current += ch;
		}
	}

	const tail = stripQuotes(current);
	if (tail) items.push(tail);
	return items;
}

function parseScalarOrArray(raw: string): FrontmatterValue {
	const trimmed = raw.trim();
	if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
		return parseInlineArray(trimmed);
	}
	if (trimmed === 'true') return true;
	if (trimmed === 'false') return false;
	if (/^-?\d+(?:\.\d+)?$/.test(trimmed)) {
		return Number(trimmed);
	}
	return stripQuotes(trimmed);
}

/**
 * 解析包含 `---` 分隔符的 Frontmatter 与正文。
 */
export function parseFrontmatter(raw: string): ParsedMarkdown {
	const normalized = raw.replace(/\r\n/g, '\n');
	if (!normalized.startsWith('---\n')) {
		return { data: {}, body: normalized };
	}

	const endIndex = normalized.indexOf('\n---\n', 4);
	if (endIndex === -1) {
		return { data: {}, body: normalized };
	}

	const headerBlock = normalized.slice(4, endIndex);
	const body = normalized.slice(endIndex + 5).replace(/^\n+/, '');
	const data: Record<string, FrontmatterValue> = {};

	const lines = headerBlock.split('\n');
	let currentArrayKey: string | null = null;

	for (const line of lines) {
		const trimmed = line.trim();
		if (!trimmed || trimmed.startsWith('#')) continue;

		if (trimmed.startsWith('- ') && currentArrayKey) {
			const existing = data[currentArrayKey];
			const item = stripQuotes(trimmed.slice(2));
			if (Array.isArray(existing)) {
				existing.push(item);
			} else {
				data[currentArrayKey] = [item];
			}
			continue;
		}

		currentArrayKey = null;
		const colonIdx = line.indexOf(':');
		if (colonIdx === -1) continue;

		const key = line.slice(0, colonIdx).trim();
		const rawVal = line.slice(colonIdx + 1).trim();
		if (!key) continue;

		if (!rawVal) {
			data[key] = [];
			currentArrayKey = key;
		} else {
			data[key] = parseScalarOrArray(rawVal);
		}
	}

	return { data, body };
}
