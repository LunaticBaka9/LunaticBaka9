/**
 * 模块用途：
 *   桌面窗口状态管理存储模块（纯内存状态容器，支持订阅通知）。
 *   负责维护各窗口的位置、宽高、层级（z-index）、最小化/最大化/关闭状态以及当前激活窗口 ID，
 *   不直接操作 DOM，通过订阅回调向桌面管理器与任务栏推送状态变更。
 *
 * 使用方法：
 *   import { createWindowStateStore } from '../utils/windowStateStore';
 *   const store = createWindowStateStore();
 *   store.registerWindows([...], [...]);
 */

import type { WindowPlacement, WindowRect } from './windowLayoutService';

export interface WindowDescriptor {
	id: string;
	title: string;
	taskLabel: string;
	defaultOpen: boolean;
}

export interface WindowRuntimeState {
	id: string;
	title: string;
	taskLabel: string;
	defaultOpen: boolean;
	x: number;
	y: number;
	width: number;
	height: number;
	zIndex: number;
	minimized: boolean;
	maximized: boolean;
	closed: boolean;
	restoreRect: WindowRect | null;
}

export interface WindowStoreSnapshot {
	order: string[];
	windows: Record<string, WindowRuntimeState>;
	activeId: string | null;
}

export type WindowStoreListener = (snapshot: WindowStoreSnapshot) => void;

export interface WindowStateStore {
	getSnapshot: () => WindowStoreSnapshot;
	registerWindows: (
		descriptors: readonly WindowDescriptor[],
		placements: readonly WindowPlacement[],
	) => void;
	bringToFront: (id: string) => void;
	openWindow: (id: string, cascadeRect: WindowRect) => void;
	moveWindow: (id: string, x: number, y: number) => void;
	resizeWindow: (id: string, rect: WindowRect) => void;
	minimizeWindow: (id: string) => void;
	restoreWindow: (id: string) => void;
	toggleMaximize: (id: string, maximizedRect: WindowRect) => void;
	closeWindow: (id: string) => void;
	arrangeAll: (placements: readonly WindowPlacement[]) => void;
	subscribe: (listener: WindowStoreListener) => () => void;
}

/**
 * 创建独立的窗口状态存储实例，避免跨页面或多次初始化产生状态污染。
 */
export function createWindowStateStore(): WindowStateStore {
	let order: string[] = [];
	let windows: Record<string, WindowRuntimeState> = {};
	let activeId: string | null = null;
	let nextZIndex = 20;
	const listeners = new Set<WindowStoreListener>();

	const notify = () => {
		const snapshot: WindowStoreSnapshot = {
			order: [...order],
			windows: { ...windows },
			activeId,
		};
		listeners.forEach((listener) => listener(snapshot));
	};

	const pickTopVisibleId = (): string | null => {
		let bestId: string | null = null;
		let bestZ = -Infinity;
		for (const id of order) {
			const win = windows[id];
			if (win && !win.minimized && !win.closed && win.zIndex >= bestZ) {
				bestZ = win.zIndex;
				bestId = id;
			}
		}
		return bestId;
	};

	const registerWindows = (
		descriptors: readonly WindowDescriptor[],
		placements: readonly WindowPlacement[],
	) => {
		const placementMap = new Map(placements.map((p) => [p.id, p]));
		order = descriptors.map((d) => d.id);
		windows = {};
		let maxZ = 20;

		descriptors.forEach((desc, idx) => {
			const p = placementMap.get(desc.id);
			const zIndex = p?.zIndex ?? 10 + idx;
			if (zIndex > maxZ) maxZ = zIndex;
			windows[desc.id] = {
				id: desc.id,
				title: desc.title,
				taskLabel: desc.taskLabel,
				defaultOpen: desc.defaultOpen,
				x: p?.x ?? 120,
				y: p?.y ?? 20,
				width: p?.width ?? 760,
				height: p?.height ?? 500,
				zIndex,
				minimized: false,
				maximized: false,
				closed: !desc.defaultOpen,
				restoreRect: null,
			};
		});

		nextZIndex = maxZ + 1;
		activeId = pickTopVisibleId();
		if (activeId && windows[activeId]) {
			windows[activeId] = { ...windows[activeId], zIndex: nextZIndex };
		}
		notify();
	};

	const bringToFront = (id: string) => {
		const target = windows[id];
		if (!target) return;

		nextZIndex += 1;
		windows[id] = {
			...target,
			minimized: false,
			closed: false,
			zIndex: nextZIndex,
		};
		activeId = id;
		notify();
	};

	const openWindow = (id: string, cascadeRect: WindowRect) => {
		const target = windows[id];
		if (!target) return;

		nextZIndex += 1;
		if (target.closed) {
			windows[id] = {
				...target,
				closed: false,
				minimized: false,
				maximized: false,
				x: cascadeRect.x,
				y: cascadeRect.y,
				width: cascadeRect.width,
				height: cascadeRect.height,
				restoreRect: null,
				zIndex: nextZIndex,
			};
		} else {
			windows[id] = {
				...target,
				minimized: false,
				zIndex: nextZIndex,
			};
		}
		activeId = id;
		notify();
	};

	const moveWindow = (id: string, x: number, y: number) => {
		const target = windows[id];
		if (!target) return;
		if (target.x === x && target.y === y) return;
		windows[id] = {
			...target,
			x,
			y,
		};
		notify();
	};

	const resizeWindow = (id: string, rect: WindowRect) => {
		const target = windows[id];
		if (!target) return;
		windows[id] = {
			...target,
			x: rect.x,
			y: rect.y,
			width: rect.width,
			height: rect.height,
		};
		notify();
	};

	const minimizeWindow = (id: string) => {
		const target = windows[id];
		if (!target) return;
		windows[id] = {
			...target,
			minimized: true,
		};
		if (activeId === id) {
			activeId = pickTopVisibleId();
		}
		notify();
	};

	const restoreWindow = (id: string) => {
		const target = windows[id];
		if (!target) return;
		nextZIndex += 1;
		windows[id] = {
			...target,
			minimized: false,
			closed: false,
			zIndex: nextZIndex,
		};
		activeId = id;
		notify();
	};

	const toggleMaximize = (id: string, maximizedRect: WindowRect) => {
		const target = windows[id];
		if (!target) return;
		nextZIndex += 1;

		if (!target.maximized) {
			windows[id] = {
				...target,
				minimized: false,
				closed: false,
				maximized: true,
				restoreRect: {
					x: target.x,
					y: target.y,
					width: target.width,
					height: target.height,
				},
				x: maximizedRect.x,
				y: maximizedRect.y,
				width: maximizedRect.width,
				height: maximizedRect.height,
				zIndex: nextZIndex,
			};
		} else {
			const prev = target.restoreRect;
			windows[id] = {
				...target,
				maximized: false,
				x: prev?.x ?? target.x,
				y: prev?.y ?? target.y,
				width: prev?.width ?? target.width,
				height: prev?.height ?? target.height,
				restoreRect: null,
				zIndex: nextZIndex,
			};
		}

		activeId = id;
		notify();
	};

	const closeWindow = (id: string) => {
		const target = windows[id];
		if (!target) return;
		windows[id] = {
			...target,
			closed: true,
			minimized: false,
			maximized: false,
		};
		if (activeId === id) {
			activeId = pickTopVisibleId();
		}
		notify();
	};

	const arrangeAll = (placements: readonly WindowPlacement[]) => {
		const placementMap = new Map(placements.map((p) => [p.id, p]));
		let maxZ = 20;

		placements.forEach((p, idx) => {
			const target = windows[p.id];
			if (!target) return;
			const zIndex = p.zIndex ?? 10 + idx;
			if (zIndex > maxZ) maxZ = zIndex;

			windows[p.id] = {
				...target,
				x: p.x,
				y: p.y,
				width: p.width,
				height: p.height,
				zIndex,
				minimized: false,
				maximized: false,
				closed: false,
				restoreRect: null,
			};
		});

		// 未在本次排列列表中的窗口保持其 closed 状态，或按需保留
		order.forEach((id) => {
			if (!placementMap.has(id) && windows[id]) {
				windows[id] = {
					...windows[id],
					maximized: false,
				};
			}
		});

		nextZIndex = maxZ + 1;
		activeId = pickTopVisibleId();
		if (activeId && windows[activeId]) {
			windows[activeId] = { ...windows[activeId], zIndex: nextZIndex };
		}
		notify();
	};

	const subscribe = (listener: WindowStoreListener) => {
		listeners.add(listener);
		listener({
			order: [...order],
			windows: { ...windows },
			activeId,
		});
		return () => {
			listeners.delete(listener);
		};
	};

	return {
		getSnapshot: () => ({
			order: [...order],
			windows: { ...windows },
			activeId,
		}),
		registerWindows,
		bringToFront,
		openWindow,
		moveWindow,
		resizeWindow,
		minimizeWindow,
		restoreWindow,
		toggleMaximize,
		closeWindow,
		arrangeAll,
		subscribe,
	};
}
