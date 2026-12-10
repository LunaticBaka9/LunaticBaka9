/**
 * 模块用途：
 *   判断一次点击是不是“打开”动作（纯函数，不播放、不读写存储）。
 *   只有打开开始菜单，或把尚未显示的窗口打开时才返回 open。
 *
 * 使用方法：
 *   import { classifySoundCue, willOpenWindow } from '../utils/systemSoundCues';
 *   const cue = classifySoundCue(event.target, document);
 */

/** open：即将打开；mute：静音开关，本身不播放。 */
export type SoundCue = 'open' | 'mute';

function escapeAttrValue(value: string): string {
	if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') {
		return CSS.escape(value);
	}
	return value.replace(/[^a-zA-Z0-9_-]/g, '\\$&');
}

/**
 * 目标窗口当前是否未显示。没有对应窗口卡片时视为会离开当前页打开，也算打开。
 */
export function willOpenWindow(root: ParentNode, windowId: string | null): boolean {
	if (!windowId) return false;
	const card = root.querySelector<HTMLElement>(
		`[data-window-id="${escapeAttrValue(windowId)}"]`,
	);
	if (!card) return true;
	return card.dataset.closed === 'true' || card.dataset.minimized === 'true';
}

/**
 * 取会打开某个窗口的控件所指向的窗口 id。
 */
export function findOpeningWindowId(target: Element): string | null {
	const opener = target.closest<HTMLElement>(
		'[data-open-window], [data-task-window-id], [data-start-window-id], [data-open-blog-post]',
	);
	if (!opener) return null;
	if (opener.hasAttribute('data-open-blog-post')) return 'win-blog';
	return opener.dataset.openWindow || opener.dataset.taskWindowId || opener.dataset.startWindowId || null;
}

/**
 * 判断该元素是否应该播放打开音。普通按钮、Tab、标题栏按钮和已显示窗口都返回 null。
 */
export function classifySoundCue(target: Element, root: ParentNode): SoundCue | null {
	if (target.closest('[data-sound-toggle]')) return 'mute';

	const start = target.closest<HTMLElement>('[data-start-toggle]');
	if (start) {
		return start.getAttribute('aria-expanded') === 'true' ? null : 'open';
	}

	const windowId = findOpeningWindowId(target);
	if (windowId && willOpenWindow(root, windowId)) return 'open';
	return null;
}

/**
 * 取桌面图标根节点。单击选中不发声，只有双击且窗口未显示时才打开。
 */
export function findDesktopIcon(target: Element): HTMLElement | null {
	return target.closest<HTMLElement>('[data-desktop-icon]');
}
