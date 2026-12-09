/**
 * 模块用途：
 *   系统打开音的 DOM 适配层。只在打开开始菜单或打开未显示窗口时播放 click.wav，
 *   并把任务栏喇叭按钮的静音状态写回存储。
 *
 * 使用方法：
 *   import { initSystemSounds } from '../scripts/systemSounds';
 *   const sounds = initSystemSounds();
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
}

export interface SystemSoundsHandle {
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

	const syncButtons = () => {
		const buttons = doc.querySelectorAll<HTMLButtonElement>('[data-sound-toggle]');
		buttons.forEach((button) => {
			button.setAttribute('aria-pressed', String(muted));
			button.setAttribute('aria-label', muted ? '打开系统音效' : '关闭系统音效');
			button.title = muted ? '系统音效：关' : '系统音效：开';
		});
	};

	const setMuted = (next: boolean) => {
		muted = next;
		writeSoundMuted(storage, next);
		applyMutedFlag(next);
		syncButtons();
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
		if (cue === 'mute') {
			setMuted(!muted);
			return;
		}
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
	syncButtons();

	const controller = new AbortController();
	doc.addEventListener('click', onClick, { capture: true, signal: controller.signal });
	doc.addEventListener('dblclick', onDblClick, { capture: true, signal: controller.signal });

	return {
		destroy() {
			controller.abort();
		},
	};
}
