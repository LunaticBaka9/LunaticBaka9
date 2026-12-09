/**
 * 模块用途：
 *   系统点击音效的静音偏好存储（只负责 localStorage 读写，不播放音频、不改 DOM）。
 *
 * 使用方法：
 *   import { readSoundMuted, writeSoundMuted } from '../utils/soundPreference';
 *   const muted = readSoundMuted(localStorage);
 *   writeSoundMuted(localStorage, true);
 */

/** 与任务栏内联脚本使用同一键名，刷新后保持静音状态。 */
export const SOUND_MUTE_STORAGE_KEY = 'system-sounds-muted';

export interface KeyValueStorage {
	getItem(key: string): string | null;
	setItem(key: string, value: string): void;
}

/**
 * 读取静音偏好。无记录、值不是 `'1'`、或存储不可用时视为开启音效。
 */
export function readSoundMuted(
	storage: KeyValueStorage,
	key: string = SOUND_MUTE_STORAGE_KEY,
): boolean {
	try {
		return storage.getItem(key) === '1';
	} catch {
		return false;
	}
}

/**
 * 写入静音偏好。隐私模式等存储失败时静默忽略，不打断点击。
 */
export function writeSoundMuted(
	storage: KeyValueStorage,
	muted: boolean,
	key: string = SOUND_MUTE_STORAGE_KEY,
): void {
	try {
		storage.setItem(key, muted ? '1' : '0');
	} catch {
		// 忽略隐私模式或配额限制
	}
}
