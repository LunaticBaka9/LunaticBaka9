/**
 * 模块用途：
 *   Windows 95 / 98 桌面窗口、桌面图标与任务栏交互控制器（DOM 适配层）。
 *   通过依赖注入接收纯布局算法与窗口状态存储，统一编排：
 *   - 桌面端（>= 820px）固定视口工作区、多窗口自由拖拽与视口限位
 *   - 鼠标拖拽边缘/右下角调整窗口宽高（带最小尺寸限制与自动置顶）
 *   - 桌面图标单击选中高亮、双击打开/置顶对应窗口（新开窗口向右下 24px 错位偏移）
 *   - 标题栏 `_` / `□` / `×` 控制、任务栏仅显示已打开窗口标签、`排列窗口` 一键复位
 *   - 移动端（< 820px）自动切回纵向可滚动堆叠布局
 *
 * 使用方法：
 *   import { initDesktopManager } from '../scripts/desktopManager';
 *   const controller = initDesktopManager({ workspace, taskbar });
 */

import {
	clampWindowPosition,
	computeBaseWindowRect,
	computeMaximizedRect,
	computeNeatLayout,
	computeOpenCascadeRect,
	isDesktopMode,
	resizeWindowRect,
	type DesktopWorkArea,
	type ResizeDirection,
} from '../utils/windowLayoutService';
import {
	createWindowStateStore,
	type WindowDescriptor,
	type WindowStateStore,
	type WindowStoreSnapshot,
} from '../utils/windowStateStore';

export interface DesktopManagerDeps {
	workspace: HTMLElement;
	taskbar: HTMLElement;
	store?: WindowStateStore;
}

export interface DesktopManagerHandle {
	arrangeWindows: () => void;
	destroy: () => void;
}

/**
 * 初始化桌面窗口管理器并绑定全部交互事件，返回销毁句柄避免路由切换泄漏。
 */
export function initDesktopManager(deps: DesktopManagerDeps): DesktopManagerHandle {
	const { workspace, taskbar } = deps;
	const store = deps.store ?? createWindowStateStore();

	const cards = Array.from(workspace.querySelectorAll<HTMLElement>('[data-window-card]'));
	const cardMap = new Map<string, HTMLElement>();
	const descriptors: WindowDescriptor[] = [];

	cards.forEach((card, index) => {
		const id = card.dataset.windowId || `win-${index}`;
		card.dataset.windowId = id;
		const title = card.dataset.windowTitle || id;
		const taskLabel = card.dataset.taskLabel || title;
		const defaultOpen = card.dataset.defaultOpen !== 'false';
		cardMap.set(id, card);
		descriptors.push({ id, title, taskLabel, defaultOpen });
	});

	const taskbarWindowsEl = taskbar.querySelector<HTMLElement>('[data-taskbar-windows]');
	const startMenuEl = taskbar.querySelector<HTMLElement>('[data-start-menu]');
	const startToggleEl = taskbar.querySelector<HTMLButtonElement>('[data-start-toggle]');
	const startWindowsEl = taskbar.querySelector<HTMLElement>('[data-start-windows]');
	const clockEl = taskbar.querySelector<HTMLElement>('[data-taskbar-clock]');
	const iconListEl = workspace.querySelector<HTMLElement>('[data-desktop-icon-list]');
	const desktopIcons = Array.from(workspace.querySelectorAll<HTMLElement>('[data-desktop-icon]'));

	const getWorkArea = (): DesktopWorkArea => {
		const wsRect = workspace.getBoundingClientRect();
		const iconWidth = iconListEl ? Math.round(iconListEl.getBoundingClientRect().width) : 92;
		return {
			width: Math.max(320, Math.round(wsRect.width) || window.innerWidth),
			height: Math.max(240, Math.round(wsRect.height) || window.innerHeight - 40),
			iconColumnWidth: Math.max(88, iconWidth),
			rightMargin: wsRect.width >= 1100 ? 112 : 24,
			topMargin: 18,
			bottomMargin: 16,
		};
	};

	const renderTaskbarTabs = (snapshot: WindowStoreSnapshot) => {
		if (!taskbarWindowsEl) return;
		taskbarWindowsEl.replaceChildren();

		// 底部任务栏仅列出当前已打开（未关闭）的窗口标签
		for (const id of snapshot.order) {
			const win = snapshot.windows[id];
			if (!win || win.closed) continue;

			const btn = document.createElement('button');
			btn.type = 'button';
			btn.className = 'taskbar-tab';
			btn.dataset.taskWindowId = win.id;
			btn.title = win.title;

			const isActive = snapshot.activeId === win.id && !win.minimized;
			if (isActive) btn.classList.add('is-active');
			if (win.minimized) btn.classList.add('is-minimized');

			btn.setAttribute('aria-pressed', String(isActive));

			const stateBadge = document.createElement('span');
			stateBadge.className = 'taskbar-tab-glyph';
			stateBadge.setAttribute('aria-hidden', 'true');
			stateBadge.textContent = win.minimized ? '_' : '■';

			const labelSpan = document.createElement('span');
			labelSpan.className = 'taskbar-tab-label';
			labelSpan.textContent = win.taskLabel;

			btn.append(stateBadge, labelSpan);
			taskbarWindowsEl.append(btn);
		}
	};

	const renderStartWindows = (snapshot: WindowStoreSnapshot) => {
		if (!startWindowsEl) return;
		startWindowsEl.replaceChildren();

		for (const id of snapshot.order) {
			const win = snapshot.windows[id];
			if (!win) continue;

			const itemBtn = document.createElement('button');
			itemBtn.type = 'button';
			itemBtn.className = 'start-menu-item start-menu-item--win';
			itemBtn.dataset.startWindowId = win.id;

			const statusHint = win.closed ? '[未打开]' : win.minimized ? '[已最小化]' : '[显示中]';
			const textSpan = document.createElement('span');
			textSpan.className = 'start-win-name';
			textSpan.textContent = win.taskLabel;

			const stateSpan = document.createElement('span');
			stateSpan.className = 'start-win-state';
			stateSpan.textContent = statusHint;

			itemBtn.append(textSpan, stateSpan);
			startWindowsEl.append(itemBtn);
		}
	};

	const applySnapshotToDom = (snapshot: WindowStoreSnapshot) => {
		const desktop = isDesktopMode(window.innerWidth);
		workspace.dataset.desktopMode = desktop ? 'desktop' : 'mobile';

		for (const id of snapshot.order) {
			const win = snapshot.windows[id];
			const el = cardMap.get(id);
			if (!win || !el) continue;

			el.dataset.windowReady = 'true';
			const hidden = win.minimized || win.closed;
			const isActive = snapshot.activeId === id && !hidden;

			el.dataset.active = String(isActive);
			el.dataset.minimized = String(win.minimized);
			el.dataset.closed = String(win.closed);
			el.dataset.maximized = String(win.maximized);

			el.style.display = hidden ? 'none' : '';

			if (desktop) {
				el.style.position = 'absolute';
				el.style.left = `${win.x}px`;
				el.style.top = `${win.y}px`;
				el.style.width = `${win.width}px`;
				el.style.height = `${win.height}px`;
				el.style.zIndex = String(win.zIndex);
			} else {
				el.style.position = '';
				el.style.left = '';
				el.style.top = '';
				el.style.width = '';
				el.style.height = '';
				el.style.zIndex = '';
			}

			const maxBtn = el.querySelector<HTMLButtonElement>('[data-win-action="maximize"]');
			if (maxBtn) {
				maxBtn.setAttribute('aria-pressed', String(win.maximized));
				maxBtn.title = win.maximized ? '还原窗口' : '最大化窗口';
			}
		}

		renderTaskbarTabs(snapshot);
		renderStartWindows(snapshot);
	};

	const openOrFocusWindow = (id: string) => {
		const snapshot = store.getSnapshot();
		const target = snapshot.windows[id];
		if (!target) return;

		if (!isDesktopMode(window.innerWidth)) {
			store.restoreWindow(id);
			const el = cardMap.get(id);
			el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
			return;
		}

		if (target.closed) {
			const openRects = snapshot.order
				.map((winId) => snapshot.windows[winId])
				.filter((w) => w && !w.closed && !w.minimized)
				.map((w) => ({ x: w.x, y: w.y }));
			const cascadeRect = computeOpenCascadeRect(openRects, getWorkArea());
			store.openWindow(id, cascadeRect);
		} else {
			store.restoreWindow(id);
		}
	};

	const computeInitialPlacements = () => {
		const area = getWorkArea();
		const base = computeBaseWindowRect(area);
		const openOrder = descriptors.filter((d) => d.defaultOpen).map((d) => d.id);
		const neatOpen = computeNeatLayout(openOrder, area);
		const neatMap = new Map(neatOpen.map((p) => [p.id, p]));

		return descriptors.map((desc, idx) => {
			const matched = neatMap.get(desc.id);
			if (matched) return matched;
			return {
				id: desc.id,
				x: base.x,
				y: base.y,
				width: base.width,
				height: base.height,
				zIndex: 10 + idx,
			};
		});
	};

	const arrangeWindows = () => {
		const snapshot = store.getSnapshot();
		const activeIds = snapshot.order.filter((id) => !snapshot.windows[id]?.closed);
		const targetIds =
			activeIds.length > 0
				? activeIds
				: descriptors.filter((d) => d.defaultOpen).map((d) => d.id);
		const fallbackIds = targetIds.length > 0 ? targetIds : snapshot.order.slice(0, 1);

		const placements = computeNeatLayout(fallbackIds, getWorkArea());
		store.arrangeAll(placements);
	};

	// 初始化注册全部窗口，仅展开 defaultOpen=true 的窗口
	store.registerWindows(descriptors, computeInitialPlacements());
	const unsubscribe = store.subscribe(applySnapshotToDom);

	// ----------------------------------------------------------------------
	// 交互事件 1：桌面图标单击选中高亮、双击打开对应窗口（或跨页跳转）
	// ----------------------------------------------------------------------
	const clearIconSelection = () => {
		desktopIcons.forEach((icon) => {
			icon.classList.remove('is-selected');
			icon.setAttribute('aria-selected', 'false');
		});
	};

	const selectIcon = (targetIcon: HTMLElement) => {
		clearIconSelection();
		targetIcon.classList.add('is-selected');
		targetIcon.setAttribute('aria-selected', 'true');
	};

	const activateDesktopIcon = (targetIcon: HTMLElement) => {
		const targetWindowId = targetIcon.dataset.targetWindow;
		const href = targetIcon.dataset.href;

		if (targetWindowId && cardMap.has(targetWindowId)) {
			openOrFocusWindow(targetWindowId);
			return;
		}
		if (href) {
			window.location.href = href;
		}
	};

	const handleWorkspaceIconClick = (event: MouseEvent) => {
		const target = event.target as HTMLElement | null;
		const iconEl = target?.closest<HTMLElement>('[data-desktop-icon]');

		if (!iconEl) {
			if (!target?.closest('[data-window-card]')) {
				clearIconSelection();
			}
			return;
		}

		// 移动端（< 820px）单击即可直接打开窗口或跳转
		if (!isDesktopMode(window.innerWidth)) {
			if (iconEl.dataset.targetWindow && cardMap.has(iconEl.dataset.targetWindow)) {
				event.preventDefault();
				activateDesktopIcon(iconEl);
			}
			return;
		}

		// 桌面端：单击仅选中高亮，阻止直接跳转
		event.preventDefault();
		selectIcon(iconEl);
	};

	const handleWorkspaceIconDblClick = (event: MouseEvent) => {
		if (!isDesktopMode(window.innerWidth)) return;
		const target = event.target as HTMLElement | null;
		const iconEl = target?.closest<HTMLElement>('[data-desktop-icon]');
		if (!iconEl) return;

		event.preventDefault();
		selectIcon(iconEl);
		activateDesktopIcon(iconEl);
	};

	const handleWorkspaceIconKeyDown = (event: KeyboardEvent) => {
		if (event.key !== 'Enter' && event.key !== ' ') return;
		const target = event.target as HTMLElement | null;
		const iconEl = target?.closest<HTMLElement>('[data-desktop-icon]');
		if (!iconEl) return;

		event.preventDefault();
		selectIcon(iconEl);
		activateDesktopIcon(iconEl);
	};

	// ----------------------------------------------------------------------
	// 交互事件 2：点击窗口任意区域置顶 & 控制按钮动作（_ / □ / ×）
	// ----------------------------------------------------------------------
	const handleWorkspacePointerDown = (event: PointerEvent) => {
		const target = event.target as HTMLElement | null;
		const card = target?.closest<HTMLElement>('[data-window-card]');
		if (!card) return;
		clearIconSelection();

		const id = card.dataset.windowId;
		if (!id) return;
		if (isDesktopMode(window.innerWidth)) {
			store.bringToFront(id);
		}
	};

	const handleWorkspaceControlClick = (event: MouseEvent) => {
		const target = event.target as HTMLElement | null;
		const actionBtn = target?.closest<HTMLButtonElement>('[data-win-action]');
		if (!actionBtn) return;

		const card = actionBtn.closest<HTMLElement>('[data-window-card]');
		const id = card?.dataset.windowId;
		if (!id) return;

		const action = actionBtn.dataset.winAction;
		if (action === 'minimize') {
			store.minimizeWindow(id);
		} else if (action === 'close') {
			store.closeWindow(id);
		} else if (action === 'maximize') {
			if (!isDesktopMode(window.innerWidth)) return;
			store.toggleMaximize(id, computeMaximizedRect(getWorkArea()));
		}
	};

	const handleWorkspaceInternalNav = (event: MouseEvent) => {
		const target = event.target as HTMLElement | null;
		if (!target) return;

		// 点击任意 [data-open-blog-post]（如首页最新日志或时间轴文章）时，在同一桌面唤醒 ~/blog 并切入文章阅读子视图
		const blogPostBtn = target.closest<HTMLElement>('[data-open-blog-post]');
		if (blogPostBtn && cardMap.has('win-blog')) {
			const postId = blogPostBtn.dataset.openBlogPost;
			if (postId) {
				event.preventDefault();
				openOrFocusWindow('win-blog');
				window.dispatchEvent(
					new CustomEvent('win:show-blog-post', { detail: { postId } }),
				);
				return;
			}
		}

		// 点击任意 [data-open-window] 快捷按钮时直接打开对应大窗口，不刷新整页
		const openWinTrigger = target.closest<HTMLElement>('[data-open-window]');
		if (openWinTrigger) {
			const winId = openWinTrigger.dataset.openWindow;
			if (winId && cardMap.has(winId)) {
				event.preventDefault();
				openOrFocusWindow(winId);
			}
		}
	};

	// ----------------------------------------------------------------------
	// 交互事件 3：按住标题栏拖拽（限制不越出可视桌面）与边缘/角标 Resize
	// ----------------------------------------------------------------------
	let dragSession: {
		id: string;
		startPointerX: number;
		startPointerY: number;
		originX: number;
		originY: number;
		width: number;
		height: number;
		titlebarHeight: number;
		card: HTMLElement;
	} | null = null;

	let resizeSession: {
		id: string;
		direction: ResizeDirection;
		startPointerX: number;
		startPointerY: number;
		startRect: { x: number; y: number; width: number; height: number };
		card: HTMLElement;
	} | null = null;

	const handleTitlebarOrResizePointerDown = (event: PointerEvent) => {
		if (event.button !== 0) return;
		if (!isDesktopMode(window.innerWidth)) return;

		const target = event.target as HTMLElement | null;
		if (!target) return;

		// 优先检测边缘 / 右下角尺寸调整手柄
		const resizeHandle = target.closest<HTMLElement>('[data-win-resize]');
		if (resizeHandle) {
			const card = resizeHandle.closest<HTMLElement>('[data-window-card]');
			const id = card?.dataset.windowId;
			const direction = resizeHandle.dataset.winResize as ResizeDirection | undefined;
			if (!card || !id || !direction) return;

			const winState = store.getSnapshot().windows[id];
			if (!winState || winState.maximized) return;

			store.bringToFront(id);
			resizeSession = {
				id,
				direction,
				startPointerX: event.clientX,
				startPointerY: event.clientY,
				startRect: {
					x: winState.x,
					y: winState.y,
					width: winState.width,
					height: winState.height,
				},
				card,
			};
			card.dataset.resizing = 'true';
			document.body.classList.add('win-is-resizing');
			event.preventDefault();
			return;
		}

		// 标题栏拖拽（忽略右侧按钮与链接）
		if (target.closest('a, button, input, select, textarea, [data-no-drag]')) {
			return;
		}

		const handle = target.closest<HTMLElement>('[data-window-drag-handle]');
		if (!handle) return;

		const card = handle.closest<HTMLElement>('[data-window-card]');
		const id = card?.dataset.windowId;
		if (!card || !id) return;

		const winState = store.getSnapshot().windows[id];
		if (!winState || winState.maximized) return;

		store.bringToFront(id);
		const handleRect = handle.getBoundingClientRect();

		dragSession = {
			id,
			startPointerX: event.clientX,
			startPointerY: event.clientY,
			originX: winState.x,
			originY: winState.y,
			width: winState.width,
			height: winState.height,
			titlebarHeight: Math.round(handleRect.height) || 30,
			card,
		};

		card.dataset.dragging = 'true';
		document.body.classList.add('win-is-dragging');
		event.preventDefault();
	};

	const handleWindowPointerMove = (event: PointerEvent) => {
		if (resizeSession) {
			const dx = event.clientX - resizeSession.startPointerX;
			const dy = event.clientY - resizeSession.startPointerY;
			const nextRect = resizeWindowRect(
				resizeSession.startRect,
				resizeSession.direction,
				{ dx, dy },
				getWorkArea(),
			);
			store.resizeWindow(resizeSession.id, nextRect);
			return;
		}

		if (dragSession) {
			const dx = event.clientX - dragSession.startPointerX;
			const dy = event.clientY - dragSession.startPointerY;
			const nextPos = clampWindowPosition(
				{ x: dragSession.originX + dx, y: dragSession.originY + dy },
				{
					width: dragSession.width,
					height: dragSession.height,
					titlebarHeight: dragSession.titlebarHeight,
				},
				getWorkArea(),
			);
			store.moveWindow(dragSession.id, nextPos.x, nextPos.y);
		}
	};

	const stopPointerSessions = () => {
		if (dragSession) {
			dragSession.card.dataset.dragging = 'false';
			document.body.classList.remove('win-is-dragging');
			dragSession = null;
		}
		if (resizeSession) {
			resizeSession.card.dataset.resizing = 'false';
			document.body.classList.remove('win-is-resizing');
			resizeSession = null;
		}
	};

	// ----------------------------------------------------------------------
	// 交互事件 4：任务栏标签唤出/置顶、排列窗口与 Start 菜单
	// ----------------------------------------------------------------------
	const setStartMenuOpen = (open: boolean) => {
		if (!startMenuEl || !startToggleEl) return;
		startMenuEl.hidden = !open;
		startToggleEl.setAttribute('aria-expanded', String(open));
		startToggleEl.classList.toggle('is-open', open);
	};

	const handleTaskbarClick = (event: MouseEvent) => {
		const target = event.target as HTMLElement | null;
		if (!target) return;

		const startBtn = target.closest<HTMLElement>('[data-start-toggle]');
		if (startBtn) {
			const isOpen = startMenuEl ? !startMenuEl.hidden : false;
			setStartMenuOpen(!isOpen);
			return;
		}

		const arrangeBtn = target.closest<HTMLElement>('[data-action="arrange-windows"]');
		if (arrangeBtn) {
			setStartMenuOpen(false);
			arrangeWindows();
			return;
		}

		const tabBtn = target.closest<HTMLElement>('[data-task-window-id]');
		if (tabBtn) {
			const winId = tabBtn.dataset.taskWindowId;
			if (winId) {
				setStartMenuOpen(false);
				openOrFocusWindow(winId);
			}
			return;
		}

		const startWinBtn = target.closest<HTMLElement>('[data-start-window-id]');
		if (startWinBtn) {
			const winId = startWinBtn.dataset.startWindowId;
			if (winId) {
				setStartMenuOpen(false);
				openOrFocusWindow(winId);
			}
			return;
		}

		const openWinAnchor = target.closest<HTMLElement>('[data-open-window]');
		if (openWinAnchor) {
			const winId = openWinAnchor.dataset.openWindow;
			if (winId && cardMap.has(winId)) {
				event.preventDefault();
				setStartMenuOpen(false);
				openOrFocusWindow(winId);
				return;
			}
		}

		if (target.closest('a')) {
			setStartMenuOpen(false);
		}
	};

	const handleDocumentPointerDown = (event: PointerEvent) => {
		if (!startMenuEl || startMenuEl.hidden) return;
		const target = event.target as Node | null;
		if (target && taskbar.contains(target)) return;
		setStartMenuOpen(false);
	};

	const handleDocumentKeyDown = (event: KeyboardEvent) => {
		if (event.key === 'Escape') {
			setStartMenuOpen(false);
			clearIconSelection();
		}
	};

	// ----------------------------------------------------------------------
	// 视口缩放响应：切换桌面/移动端模式并约束窗口在工作区内
	// ----------------------------------------------------------------------
	let lastDesktopMode = isDesktopMode(window.innerWidth);
	let resizeRaf = 0;

	const handleWindowResize = () => {
		if (resizeRaf) cancelAnimationFrame(resizeRaf);
		resizeRaf = requestAnimationFrame(() => {
			const nowDesktop = isDesktopMode(window.innerWidth);
			if (nowDesktop !== lastDesktopMode) {
				lastDesktopMode = nowDesktop;
				if (nowDesktop) {
					arrangeWindows();
				} else {
					applySnapshotToDom(store.getSnapshot());
				}
				return;
			}

			if (nowDesktop) {
				const area = getWorkArea();
				const snapshot = store.getSnapshot();
				for (const id of snapshot.order) {
					const win = snapshot.windows[id];
					if (!win || win.minimized || win.closed) continue;

					if (win.maximized) {
						store.resizeWindow(id, computeMaximizedRect(area));
					} else {
						const clampedPos = clampWindowPosition(
							{ x: win.x, y: win.y },
							{ width: win.width, height: win.height, titlebarHeight: 30 },
							area,
						);
						const maxWidth = Math.max(320, area.width - clampedPos.x - 8);
						const maxHeight = Math.max(180, area.height - clampedPos.y - 8);
						store.resizeWindow(id, {
							x: clampedPos.x,
							y: clampedPos.y,
							width: Math.min(win.width, maxWidth),
							height: Math.min(win.height, maxHeight),
						});
					}
				}
			}
		});
	};

	const updateClock = () => {
		if (!clockEl) return;
		const now = new Date();
		const hh = String(now.getHours()).padStart(2, '0');
		const mm = String(now.getMinutes()).padStart(2, '0');
		clockEl.textContent = `${hh}:${mm}`;
	};
	updateClock();
	const clockTimer = window.setInterval(updateClock, 15000);

	workspace.addEventListener('click', handleWorkspaceIconClick);
	workspace.addEventListener('dblclick', handleWorkspaceIconDblClick);
	workspace.addEventListener('keydown', handleWorkspaceIconKeyDown);
	workspace.addEventListener('pointerdown', handleWorkspacePointerDown);
	workspace.addEventListener('pointerdown', handleTitlebarOrResizePointerDown);
	workspace.addEventListener('click', handleWorkspaceControlClick);
	workspace.addEventListener('click', handleWorkspaceInternalNav);
	window.addEventListener('pointermove', handleWindowPointerMove);
	window.addEventListener('pointerup', stopPointerSessions);
	window.addEventListener('pointercancel', stopPointerSessions);
	window.addEventListener('resize', handleWindowResize);
	taskbar.addEventListener('click', handleTaskbarClick);
	document.addEventListener('pointerdown', handleDocumentPointerDown);
	document.addEventListener('keydown', handleDocumentKeyDown);

	const destroy = () => {
		unsubscribe();
		stopPointerSessions();
		if (resizeRaf) cancelAnimationFrame(resizeRaf);
		window.clearInterval(clockTimer);
		workspace.removeEventListener('click', handleWorkspaceIconClick);
		workspace.removeEventListener('dblclick', handleWorkspaceIconDblClick);
		workspace.removeEventListener('keydown', handleWorkspaceIconKeyDown);
		workspace.removeEventListener('pointerdown', handleWorkspacePointerDown);
		workspace.removeEventListener('pointerdown', handleTitlebarOrResizePointerDown);
		workspace.removeEventListener('click', handleWorkspaceControlClick);
		workspace.removeEventListener('click', handleWorkspaceInternalNav);
		window.removeEventListener('pointermove', handleWindowPointerMove);
		window.removeEventListener('pointerup', stopPointerSessions);
		window.removeEventListener('pointercancel', stopPointerSessions);
		window.removeEventListener('resize', handleWindowResize);
		taskbar.removeEventListener('click', handleTaskbarClick);
		document.removeEventListener('pointerdown', handleDocumentPointerDown);
		document.removeEventListener('keydown', handleDocumentKeyDown);
	};

	return {
		arrangeWindows,
		destroy,
	};
}
