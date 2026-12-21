/**
 * 模块用途：
 *   文本复制服务。优先使用异步 Clipboard API；不可用或被浏览器拒绝时，
 *   使用临时 textarea 和 execCommand('copy') 兜底，并在结束后清理节点、恢复焦点。
 *   浏览器能力全部由调用方注入，便于测试，也不在模块内持有 UI 状态。
 *
 * 使用方法：
 *   const method = await copyTextToClipboard(url, {
 *     clipboard: navigator.clipboard,
 *     document,
 *   });
 */

export interface CopyTextDependencies {
	clipboard: Pick<Clipboard, 'writeText'> | null | undefined;
	document: Document | null | undefined;
}

export type CopyMethod = 'clipboard' | 'execCommand';

function copyWithExecCommand(text: string, document: Document): CopyMethod {
	if (!document.body || typeof document.execCommand !== 'function') {
		throw new Error('当前浏览器不支持复制');
	}

	const previousFocus = document.activeElement as HTMLElement | null;
	const textarea = document.createElement('textarea');
	textarea.value = text;
	textarea.setAttribute('readonly', '');
	textarea.setAttribute('aria-hidden', 'true');
	textarea.style.position = 'fixed';
	textarea.style.left = '-9999px';
	textarea.style.opacity = '0';
	textarea.style.pointerEvents = 'none';
	document.body.appendChild(textarea);

	try {
		textarea.select();
		textarea.setSelectionRange(0, text.length);
		if (!document.execCommand('copy')) {
			throw new Error('浏览器拒绝了复制操作');
		}
		return 'execCommand';
	} finally {
		textarea.remove();
		previousFocus?.focus({ preventScroll: true });
	}
}

/** 复制文本并返回实际成功路径；两种方式均失败时抛出异常供 UI 提示。 */
export async function copyTextToClipboard(
	text: string,
	{ clipboard, document }: CopyTextDependencies,
): Promise<CopyMethod> {
	if (clipboard) {
		try {
			await clipboard.writeText(text);
			return 'clipboard';
		} catch {
			// 权限不足或非安全上下文时继续尝试兼容路径。
		}
	}

	if (!document) throw new Error('当前环境不支持复制');
	return copyWithExecCommand(text, document);
}
