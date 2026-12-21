import assert from 'node:assert/strict';
import test from 'node:test';
import { copyTextToClipboard } from '../src/utils/clipboardService.ts';

function createLegacyDocument(copyResult = true) {
	const state = {
		appended: false,
		removed: false,
		selected: false,
		selectionEnd: -1,
		focusRestored: false,
		commands: [] as string[],
	};
	const textarea = {
		value: '',
		style: {} as Record<string, string>,
		setAttribute() {},
		select() {
			state.selected = true;
		},
		setSelectionRange(_start: number, end: number) {
			state.selectionEnd = end;
		},
		remove() {
			state.removed = true;
		},
	};
	const document = {
		activeElement: {
			focus() {
				state.focusRestored = true;
			},
		},
		body: {
			appendChild(node: unknown) {
				assert.equal(node, textarea);
				state.appended = true;
				return node;
			},
		},
		createElement(tagName: string) {
			assert.equal(tagName, 'textarea');
			return textarea;
		},
		execCommand(command: string) {
			state.commands.push(command);
			return copyResult;
		},
	} as unknown as Document;

	return { document, state, textarea };
}

test('优先使用 Clipboard API，成功时不触碰旧式 DOM 路径', async () => {
	let copiedText = '';
	const method = await copyTextToClipboard('https://example.com/#/blog/post', {
		clipboard: {
			async writeText(text) {
				copiedText = text;
			},
		},
		document: null,
	});

	assert.equal(method, 'clipboard');
	assert.equal(copiedText, 'https://example.com/#/blog/post');
});

test('Clipboard API 被拒绝时使用 execCommand，并清理节点与恢复焦点', async () => {
	const legacy = createLegacyDocument();
	const method = await copyTextToClipboard('https://example.com/#/blog/中文', {
		clipboard: {
			async writeText() {
				throw new Error('NotAllowedError');
			},
		},
		document: legacy.document,
	});

	assert.equal(method, 'execCommand');
	assert.equal(legacy.textarea.value, 'https://example.com/#/blog/中文');
	assert.equal(legacy.state.appended, true);
	assert.equal(legacy.state.selected, true);
	assert.equal(legacy.state.selectionEnd, legacy.textarea.value.length);
	assert.deepEqual(legacy.state.commands, ['copy']);
	assert.equal(legacy.state.removed, true);
	assert.equal(legacy.state.focusRestored, true);
});

test('execCommand 返回 false 时报告失败，同时仍然清理临时节点', async () => {
	const legacy = createLegacyDocument(false);
	await assert.rejects(
		copyTextToClipboard('secret', { clipboard: null, document: legacy.document }),
		/浏览器拒绝了复制操作/,
	);
	assert.equal(legacy.state.removed, true);
	assert.equal(legacy.state.focusRestored, true);
});

test('没有可用复制能力时明确失败', async () => {
	await assert.rejects(
		copyTextToClipboard('text', { clipboard: null, document: null }),
		/当前环境不支持复制/,
	);
});
