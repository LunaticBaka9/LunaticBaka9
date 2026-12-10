/**
 * 模块用途：
 *   多主题状态管理服务（基于根节点 `<html data-theme="...">`）。
 *   完整支持现有 Win98 经典（`light`）与高对比度暗色（`night`）切换，
 *   并预留 `winxp` 与 `win7` 皮肤槽位定义与持久化兜底逻辑。
 *
 * 使用方法：
 *   import { readStoredTheme, applyTheme, THEME_META } from '../utils/themeService';
 *   const theme = readStoredTheme(localStorage);
 *   applyTheme(document.documentElement, theme, localStorage);
 */

export type ThemeId = 'light' | 'night' | 'winxp' | 'win7';

export interface ThemeMeta {
	id: ThemeId;
	label: string;
	shortLabel: string;
	description: string;
	ready: boolean;
}

export const THEME_STORAGE_KEY = 'theme';

export const THEME_OPTIONS: readonly ThemeMeta[] = [
	{
		id: 'light',
		label: 'Win98 Classic',
		shortLabel: 'Classic',
		description: '经典青绿桌面与双层斜面灰窗',
		ready: true,
	},
	{
		id: 'night',
		label: 'Win98 Night',
		shortLabel: 'Night',
		description: '黑紫 / 黑青高对比度暗色模式',
		ready: true,
	},
	{
		id: 'winxp',
		label: 'WinXP Luna (槽位)',
		shortLabel: 'XP',
		description: '预留 Windows XP 主题变量槽位',
		ready: true,
	},
	{
		id: 'win7',
		label: 'Win7 Aero (槽位)',
		shortLabel: 'Win7',
		description: '预留 Windows 7 主题变量槽位',
		ready: true,
	},
];

const VALID_THEME_SET = new Set<ThemeId>(['light', 'night', 'winxp', 'win7']);

export interface ThemeStorageLike {
	getItem(key: string): string | null;
	setItem(key: string, value: string): void;
}

export function isValidTheme(raw: string | null | undefined): raw is ThemeId {
	return typeof raw === 'string' && VALID_THEME_SET.has(raw as ThemeId);
}

/**
 * 读取本地存储中的主题偏好，失败或异常值自动回退至 `light`。
 */
export function readStoredTheme(storage?: ThemeStorageLike | null): ThemeId {
	if (!storage) return 'light';
	try {
		const raw = storage.getItem(THEME_STORAGE_KEY);
		return isValidTheme(raw) ? raw : 'light';
	} catch {
		return 'light';
	}
}

/**
 * 应用主题至根节点 `data-theme`，并安全持久化至存储。
 */
export function applyTheme(
	rootEl: HTMLElement,
	theme: ThemeId,
	storage?: ThemeStorageLike | null,
): ThemeId {
	const resolved: ThemeId = isValidTheme(theme) ? theme : 'light';
	rootEl.setAttribute('data-theme', resolved);
	if (storage) {
		try {
			storage.setItem(THEME_STORAGE_KEY, resolved);
		} catch {
			// 隐私模式或受限环境下忽略存储写入失败
		}
	}
	return resolved;
}

/**
 * 托盘主按钮切换：在经典（light）与暗色（night）之间快捷切换（若当前处于 XP/Win7 槽位则先切至 night）。
 */
export function togglePrimaryTheme(current: ThemeId): ThemeId {
	return current === 'night' ? 'light' : 'night';
}
