/**
 * 模块用途：
 *   Windows 95 / 98 桌面窗口纯布局、拖拽限位与尺寸缩放计算服务（零 DOM 依赖）。
 *   负责：
 *   - 桌面端断点判定（>= 820px）
 *   - 新窗口打开的 24px 错位级联定位（避免与已开窗口完全重合）
 *   - 拖拽位置边界约束（防止标题栏移出可视桌面区域）
 *   - 鼠标拖拽边缘/右下角调整窗口宽高（限制最小/最大尺寸且不拖出视口）
 *   - “排列窗口”整齐复位与最大化矩形计算
 *
 * 使用方法：
 *   import {
 *     isDesktopMode,
 *     computeOpenCascadeRect,
 *     computeNeatLayout,
 *     clampWindowPosition,
 *     resizeWindowRect,
 *     computeMaximizedRect,
 *   } from '../utils/windowLayoutService';
 */

export const DESKTOP_BREAKPOINT = 820;
export const MIN_WINDOW_WIDTH = 320;
export const MIN_WINDOW_HEIGHT = 180;
export const CASCADE_STEP = 24;

export type ResizeDirection = 'se' | 'e' | 's' | 'w';

export interface WindowRect {
	x: number;
	y: number;
	width: number;
	height: number;
}

export interface WindowPlacement extends WindowRect {
	id: string;
	zIndex: number;
}

export interface DesktopWorkArea {
	/** 桌面工作区总宽度（视口宽） */
	width: number;
	/** 桌面工作区可用高度（扣除任务栏与页脚后的视口高） */
	height: number;
	/** 左侧竖排桌面图标区域占用宽度 */
	iconColumnWidth: number;
	/** 右上角外链图标区域底部或右侧安全留白 */
	rightMargin?: number;
	topMargin?: number;
	bottomMargin?: number;
}

/**
 * 判断当前视口宽度是否处于桌面自由窗口模式（>= 820px）。
 */
export function isDesktopMode(
	viewportWidth: number,
	breakpoint: number = DESKTOP_BREAKPOINT,
): boolean {
	return viewportWidth >= breakpoint;
}

/**
 * 计算窗口默认基础尺寸与起始原点（避开左侧竖排桌面图标区）。
 */
export function computeBaseWindowRect(
	area: DesktopWorkArea,
	preferredHeight?: number,
): WindowRect {
	const topMargin = area.topMargin ?? 22;
	const bottomMargin = area.bottomMargin ?? 18;
	const rightMargin = area.rightMargin ?? 28;
	const leftStart = Math.min(
		Math.max(116, area.iconColumnWidth + 18),
		Math.max(16, area.width - MIN_WINDOW_WIDTH - 16),
	);

	const availWidth = Math.max(MIN_WINDOW_WIDTH, area.width - leftStart - rightMargin);
	const width = Math.min(820, Math.max(MIN_WINDOW_WIDTH, availWidth - 24));

	const availHeight = Math.max(MIN_WINDOW_HEIGHT, area.height - topMargin - bottomMargin);
	const maxDefaultHeight = Math.min(600, availHeight);
	const height = preferredHeight
		? Math.min(maxDefaultHeight, Math.max(MIN_WINDOW_HEIGHT, preferredHeight))
		: Math.max(MIN_WINDOW_HEIGHT, Math.min(540, availHeight - 16));

	// 若水平空间充足，略微居中同时保留左侧桌面图标可见
	const extraSpace = Math.max(0, availWidth - width);
	const x = Math.round(leftStart + Math.min(48, extraSpace * 0.28));
	const y = topMargin;

	return { x, y, width, height };
}

/**
 * 限制窗口位置，确保标题栏始终处于可视桌面工作区内（不会移出视口或被任务栏遮挡）。
 */
export function clampWindowPosition(
	pos: { x: number; y: number },
	winSize: { width: number; height: number; titlebarHeight: number },
	area: Pick<DesktopWorkArea, 'width' | 'height'>,
): { x: number; y: number } {
	const margin = 8;

	let minX = margin;
	let maxX = area.width - winSize.width - margin;
	if (maxX < minX) {
		minX = area.width - winSize.width - margin;
		maxX = margin;
	}

	const minY = margin;
	const maxY = Math.max(minY, area.height - winSize.titlebarHeight - margin);

	return {
		x: Math.round(Math.min(Math.max(pos.x, minX), maxX)),
		y: Math.round(Math.min(Math.max(pos.y, minY), maxY)),
	};
}

/**
 * 为新打开的窗口计算轻微错位偏移位置（每次向右下偏移 24px），避免与已打开窗口完全重合。
 */
export function computeOpenCascadeRect(
	existingOpenRects: readonly Pick<WindowRect, 'x' | 'y'>[],
	area: DesktopWorkArea,
	preferredHeight?: number,
): WindowRect {
	const base = computeBaseWindowRect(area, preferredHeight);
	let x = base.x;
	let y = base.y;

	const maxSteps = 8;
	for (let step = 0; step < maxSteps; step += 1) {
		const candidateX = base.x + step * CASCADE_STEP;
		const candidateY = base.y + step * CASCADE_STEP;
		const clamped = clampWindowPosition(
			{ x: candidateX, y: candidateY },
			{ width: base.width, height: base.height, titlebarHeight: 32 },
			area,
		);

		const overlapsExisting = existingOpenRects.some(
			(rect) => Math.abs(rect.x - clamped.x) < 14 && Math.abs(rect.y - clamped.y) < 14,
		);

		x = clamped.x;
		y = clamped.y;
		if (!overlapsExisting) {
			break;
		}
	}

	// 确保高度不超出当前工作区底部
	const maxHeightInPlace = Math.max(MIN_WINDOW_HEIGHT, area.height - y - 12);
	const height = Math.min(base.height, maxHeightInPlace);

	return { x, y, width: base.width, height };
}

/**
 * 为当前所有需要展示的窗口计算“排列窗口”整齐级联布局。
 */
export function computeNeatLayout(
	windowIds: readonly string[],
	area: DesktopWorkArea,
): WindowPlacement[] {
	const base = computeBaseWindowRect(area);
	const placements: WindowPlacement[] = [];

	windowIds.forEach((id, index) => {
		const step = index % 6;
		const rawX = base.x + step * CASCADE_STEP;
		const rawY = base.y + step * CASCADE_STEP;
		const clamped = clampWindowPosition(
			{ x: rawX, y: rawY },
			{ width: base.width, height: base.height, titlebarHeight: 32 },
			area,
		);
		const maxH = Math.max(MIN_WINDOW_HEIGHT, area.height - clamped.y - 12);

		placements.push({
			id,
			x: clamped.x,
			y: clamped.y,
			width: base.width,
			height: Math.min(base.height, maxH),
			zIndex: 10 + index,
		});
	});

	return placements;
}

/**
 * 根据鼠标拖拽增量与方向计算调整后的窗口矩形，限制最小尺寸与视口边界。
 */
export function resizeWindowRect(
	startRect: WindowRect,
	direction: ResizeDirection,
	delta: { dx: number; dy: number },
	area: Pick<DesktopWorkArea, 'width' | 'height'>,
	limits: { minWidth?: number; minHeight?: number } = {},
): WindowRect {
	const minWidth = limits.minWidth ?? MIN_WINDOW_WIDTH;
	const minHeight = limits.minHeight ?? MIN_WINDOW_HEIGHT;
	const edgePadding = 8;

	let { x, y, width, height } = startRect;

	if (direction === 'e' || direction === 'se') {
		const maxWidth = Math.max(minWidth, area.width - x - edgePadding);
		width = Math.min(Math.max(startRect.width + delta.dx, minWidth), maxWidth);
	}

	if (direction === 's' || direction === 'se') {
		const maxHeight = Math.max(minHeight, area.height - y - edgePadding);
		height = Math.min(Math.max(startRect.height + delta.dy, minHeight), maxHeight);
	}

	if (direction === 'w') {
		const rightEdge = startRect.x + startRect.width;
		const maxShiftLeft = startRect.x - edgePadding;
		const maxShrinkRight = startRect.width - minWidth;
		const clampedDx = Math.min(Math.max(delta.dx, -maxShiftLeft), maxShrinkRight);
		x = startRect.x + clampedDx;
		width = rightEdge - x;
	}

	return {
		x: Math.round(x),
		y: Math.round(y),
		width: Math.round(width),
		height: Math.round(height),
	};
}

/**
 * 计算窗口最大化时在桌面工作区内的目标矩形。
 */
export function computeMaximizedRect(area: Pick<DesktopWorkArea, 'width' | 'height'>): WindowRect {
	const margin = 10;
	return {
		x: margin,
		y: margin,
		width: Math.max(MIN_WINDOW_WIDTH, area.width - margin * 2),
		height: Math.max(MIN_WINDOW_HEIGHT, area.height - margin * 2),
	};
}
