/**
 * 模块用途：
 *   系统打开音的 DOM 适配层。默认开启系统音效，仅在打开开始菜单或打开未显示窗口时播放 click.wav，
 *   并在首次用户手势时唤醒浏览器音频上下文，支持通过回调与任务栏按钮同步静音状态。
 *
 * 使用方法：
 *   import { initSystemSounds } from '../scripts/systemSounds';
 *   const sounds = initSystemSounds({ onMutedChange: (m) => { ... } });
 *   sounds.toggleMuted();
 *   sounds.destroy();
 */

import { withBase } from '../utils/paths';
import {
	readSoundMuted,
	writeSoundMuted,
	type KeyValueStorage,
} from '../utils/soundPreference';
import {
	classifySoundCue,
	findDesktopIcon,
	willOpenWindow,
} from '../utils/systemSoundCues';
import { createSystemSoundEngine, type SystemSoundEngine } from '../utils/systemSoundEngine';
import { isDesktopMode } from '../utils/windowLayoutService';

export interface SystemSoundsDeps {
	document?: Document;
	window?: Window;
	storage?: KeyValueStorage;
	engine?: SystemSoundEngine;
	isDesktop?: (viewportWidth: number) => boolean;
	onMutedChange?: (muted: boolean) => void;
}

export interface SystemSoundsHandle {
	isMuted: () => boolean;
	toggleMuted: () => boolean;
	destroy: () => void;
}

let sharedEngine: SystemSoundEngine | null = null;

/**
 * 绑定全局打开音委托。重复调用前应先 destroy，避免监听叠加。
 * 引擎在模块内复用，路由切换时不必重新下载 click.wav。
 */
export function initSystemSounds(deps: SystemSoundsDeps = {}): SystemSoundsHandle {
	const doc = deps.document ?? document;
	const view = deps.window ?? window;
	const storage = deps.storage ?? view.localStorage;
	const desktop = deps.isDesktop ?? isDesktopMode;
	const engine =
		deps.engine ??
		(sharedEngine ??= createSystemSoundEngine({
			url: withBase('/sounds/click.wav'),
		}));

	engine.preload();

	let muted = readSoundMuted(storage);

	const applyMutedFlag = (next: boolean) => {
		if (next) {
			doc.documentElement.dataset.soundMuted = '1';
		} else {
			delete doc.documentElement.dataset.soundMuted;
		}
	};

	const setMuted = (next: boolean) => {
		muted = next;
		writeSoundMuted(storage, next);
		applyMutedFlag(next);
		deps.onMutedChange?.(next);
	};

	const play = () => {
		if (muted) return;
		engine.prime();
		engine.play();
	};

	const playIfIconOpensWindow = (icon: HTMLElement) => {
		const windowId = icon.dataset.targetWindow ?? null;
		if (willOpenWindow(doc, windowId)) play();
	};

	const onFirstGesture = () => {
		if (!muted) {
			engine.prime();
		}
	};

	const onClick = (event: MouseEvent) => {
		if (event.button !== 0) return;
		const target = event.target;
		if (!(target instanceof Element)) return;

		const icon = findDesktopIcon(target);
		if (icon) {
			const fromKeyboard = event.detail === 0;
			if (!desktop(view.innerWidth) || fromKeyboard) {
				playIfIconOpensWindow(icon);
			}
			return;
		}

		const cue = classifySoundCue(target, doc);
		if (cue === 'open') play();
	};

	const onDblClick = (event: MouseEvent) => {
		const target = event.target;
		if (!(target instanceof Element)) return;
		const icon = findDesktopIcon(target);
		if (!icon || !desktop(view.innerWidth)) return;
		playIfIconOpensWindow(icon);
	};

	applyMutedFlag(muted);
	deps.onMutedChange?.(muted);

	doc.addEventListener('pointerdown', onFirstGesture, true);
	doc.addEventListener('keydown', onFirstGesture, true);
	doc.addEventListener('click', onClick, true);
	doc.addEventListener('dblclick', onDblClick, true);

	return {
		isMuted() {
			return muted;
		},
		toggleMuted() {
			setMuted(!muted);
			return muted;
		},
		destroy() {
			doc.removeEventListener('pointerdown', onFirstGesture, true);
			doc.removeEventListener('keydown', onFirstGesture, true);
			doc.removeEventListener('click', onClick, true);
			doc.removeEventListener('dblclick', onDblClick, true);
		},
	};
}
