<!--
  模块用途：
    Windows 95 / 98 桌面操作系统单页应用主壳（App.vue）。
    通过依赖注入组合内容加载器、窗口状态存储、纯几何布局引擎、系统音效与多主题服务，
    驱动桌面图标、5 大分类窗口（`~/home` 默认唯一展开）、拖拽/缩放与单层底部任务栏。

  使用方法：
    由 `src/main.ts` 挂载到 `#app`。
-->
<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue';
import AboutPanel from './components/AboutPanel.vue';
import BlogPanel from './components/BlogPanel.vue';
import DesktopIcons, { type DesktopAppIcon } from './components/DesktopIcons.vue';
import HomePanel from './components/HomePanel.vue';
import ProjectsPanel, { type ProjectCategoryGroup } from './components/ProjectsPanel.vue';
import Taskbar from './components/Taskbar.vue';
import TimelinePanel from './components/TimelinePanel.vue';
import WindowShell from './components/WindowShell.vue';
import { PROFILE, SITE_TITLE, SOCIAL_LINKS } from './consts';
import { initSystemSounds, type SystemSoundsHandle } from './scripts/systemSounds';
import { loadSiteContent } from './utils/contentLoader';
import { createDesktopHash, parseDesktopHash } from './utils/desktopHashRoute';
import { withBase } from './utils/paths';
import { readSoundMuted } from './utils/soundPreference';
import {
	applyTheme,
	readStoredTheme,
	togglePrimaryTheme,
	type ThemeId,
} from './utils/themeService';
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
} from './utils/windowLayoutService';
import {
	createWindowStateStore,
	type WindowDescriptor,
	type WindowRuntimeState,
	type WindowStoreSnapshot,
} from './utils/windowStateStore';

const content = loadSiteContent();
const latestPosts = computed(() => content.posts.slice(0, 4));
const rssHref = withBase('/rss.xml');

const projectGroups = computed<ProjectCategoryGroup[]>(() =>
	content.projectGroups.map((group) => ({
		type: group.meta.type,
		title: group.meta.title,
		description: group.meta.description,
		items: group.items.map((p) => ({
			id: p.id,
			title: p.data.title,
			summary: p.data.summary,
			status: p.data.status,
			stack: p.data.stack,
			demoUrl: p.data.demoUrl,
			repoUrl: p.data.repoUrl,
			notes: p.data.notes,
		})),
	})),
);

const appIcons: readonly DesktopAppIcon[] = [
	{ id: 'icon-home', label: '~/home', windowId: 'win-whoami', icon: 'computer' },
	{ id: 'icon-projects', label: '~/projects', windowId: 'win-projects', icon: 'folder' },
	{ id: 'icon-blog', label: '~/blog', windowId: 'win-blog', icon: 'terminal' },
	{ id: 'icon-timeline', label: '~/timeline', windowId: 'win-timeline', icon: 'clock' },
	{ id: 'icon-about', label: '~/about', windowId: 'win-about', icon: 'user' },
];

const windowDescriptors: readonly WindowDescriptor[] = [
	{
		id: 'win-whoami',
		title: `~/whoami — ${PROFILE.handle}`,
		taskLabel: '~/home',
		defaultOpen: true,
	},
	{
		id: 'win-projects',
		title: '~/projects — 作品与实验归档',
		taskLabel: '~/projects',
		defaultOpen: false,
	},
	{
		id: 'win-blog',
		title: '~/blog — 博客与折腾日志',
		taskLabel: '~/blog',
		defaultOpen: false,
	},
	{
		id: 'win-timeline',
		title: '~/timeline.log — 时间轴归档',
		taskLabel: '~/timeline',
		defaultOpen: false,
	},
	{
		id: 'win-about',
		title: '~/about.txt — 关于与联系',
		taskLabel: '~/about',
		defaultOpen: false,
	},
];

const workspaceRef = ref<HTMLElement | null>(null);
const blogShellRef = ref<InstanceType<typeof WindowShell> | null>(null);
const selectedIconId = ref<string | null>(null);
const activeBlogPostId = ref<string | null>(null);
const isDesktop = ref(
	typeof window !== 'undefined' ? isDesktopMode(window.innerWidth) : true,
);
const fallbackStorage = {
	getItem: () => null,
	setItem: () => {},
};

function safeLocalStorage(): Storage | null {
	try {
		return window.localStorage;
	} catch {
		return null;
	}
}

const currentTheme = ref<ThemeId>(
	typeof window !== 'undefined' ? readStoredTheme(safeLocalStorage()) : 'light',
);
const soundMuted = ref<boolean>(
	typeof window !== 'undefined' ? readSoundMuted(safeLocalStorage() ?? fallbackStorage) : false,
);

const store = createWindowStateStore();
const snapshot = ref<WindowStoreSnapshot>(store.getSnapshot());

const orderedWindows = computed<WindowRuntimeState[]>(() =>
	snapshot.value.order
		.map((id) => snapshot.value.windows[id])
		.filter((w): w is WindowRuntimeState => Boolean(w)),
);

const winStateMap = computed(() => snapshot.value.windows);

function getWorkArea(): DesktopWorkArea {
	const ws = workspaceRef.value;
	const wsRect = ws ? ws.getBoundingClientRect() : null;
	const iconListEl = ws?.querySelector<HTMLElement>('[data-desktop-icon-list]') ?? null;
	const iconWidth = iconListEl ? Math.round(iconListEl.getBoundingClientRect().width) : 92;
	const width = Math.max(320, Math.round(wsRect?.width || window.innerWidth));
	const height = Math.max(240, Math.round(wsRect?.height || window.innerHeight - 40));
	return {
		width,
		height,
		iconColumnWidth: Math.max(88, iconWidth),
		rightMargin: width >= 1100 ? 112 : 24,
		topMargin: 18,
		bottomMargin: 16,
	};
}

function initializeWindows() {
	const area = getWorkArea();
	const base = computeBaseWindowRect(area);
	const defaultOpenIds = windowDescriptors.filter((d) => d.defaultOpen).map((d) => d.id);
	const neat = computeNeatLayout(defaultOpenIds, area);
	const neatMap = new Map(neat.map((p) => [p.id, p]));

	const initialPlacements = windowDescriptors.map((desc, idx) => {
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

	store.registerWindows(windowDescriptors, initialPlacements);
}

function syncWindowHash(id: string) {
	const nextHash = createDesktopHash({
		windowId: id,
		postId: id === 'win-blog' ? activeBlogPostId.value : null,
	});
	if (!nextHash || window.location.hash === nextHash) return;
	window.location.hash = nextHash;
}

function openWindow(id: string, updateRoute = true) {
	const snap = store.getSnapshot();
	const target = snap.windows[id];
	if (!target) return;
	if (updateRoute) syncWindowHash(id);

	if (!isDesktop.value) {
		store.restoreWindow(id);
		nextTick(() => {
			const el = workspaceRef.value?.querySelector<HTMLElement>(
				`[data-window-id="${id}"]`,
			);
			el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
		});
		return;
	}

	if (target.closed) {
		const openRects = snap.order
			.map((winId) => snap.windows[winId])
			.filter((w) => w && !w.closed && !w.minimized)
			.map((w) => ({ x: w.x, y: w.y }));
		const cascadeRect = computeOpenCascadeRect(openRects, getWorkArea());
		store.openWindow(id, cascadeRect);
	} else {
		store.restoreWindow(id);
	}
}

function openBlogPost(postId: string) {
	activeBlogPostId.value = postId;
	openWindow('win-blog');
}

function selectBlogPost(postId: string | null) {
	activeBlogPostId.value = postId;
	syncWindowHash('win-blog');
}

function scrollBlogToTop() {
	blogShellRef.value?.scrollBodyToTop();
}

function focusWindow(id: string) {
	selectedIconId.value = null;
	syncWindowHash(id);
	if (!isDesktop.value) return;
	store.bringToFront(id);
}

function minimizeWindow(id: string) {
	store.minimizeWindow(id);
}

function maximizeWindow(id: string) {
	if (!isDesktop.value) return;
	store.toggleMaximize(id, computeMaximizedRect(getWorkArea()));
}

function closeWindow(id: string) {
	store.closeWindow(id);
}

function arrangeWindows() {
	const snap = store.getSnapshot();
	const activeIds = snap.order.filter((id) => !snap.windows[id]?.closed);
	const fallbackIds =
		activeIds.length > 0
			? activeIds
			: windowDescriptors.filter((d) => d.defaultOpen).map((d) => d.id);
	const placements = computeNeatLayout(fallbackIds, getWorkArea());
	store.arrangeAll(placements);
}

function handleToggleTheme() {
	const next = togglePrimaryTheme(currentTheme.value);
	currentTheme.value = applyTheme(document.documentElement, next, safeLocalStorage());
}

function handleSelectTheme(themeId: ThemeId) {
	currentTheme.value = applyTheme(document.documentElement, themeId, safeLocalStorage());
}

function handleToggleSound() {
	if (soundsHandle) {
		soundMuted.value = soundsHandle.toggleMuted();
	}
}

// --------------------------------------------------------------------------
// 桌面端窗口拖拽与边缘/右下角缩放交互
// --------------------------------------------------------------------------
let dragSession: {
	id: string;
	startX: number;
	startY: number;
	originX: number;
	originY: number;
	width: number;
	height: number;
	titlebarHeight: number;
} | null = null;

let resizeSession: {
	id: string;
	direction: ResizeDirection;
	startX: number;
	startY: number;
	startRect: { x: number; y: number; width: number; height: number };
} | null = null;

function handleStartDrag(id: string, event: PointerEvent) {
	const win = store.getSnapshot().windows[id];
	if (!win || win.maximized || !isDesktop.value) return;

	store.bringToFront(id);
	const handleEl = (event.target as HTMLElement | null)?.closest<HTMLElement>(
		'[data-window-drag-handle]',
	);
	const titlebarHeight = handleEl ? Math.round(handleEl.getBoundingClientRect().height) : 30;

	dragSession = {
		id,
		startX: event.clientX,
		startY: event.clientY,
		originX: win.x,
		originY: win.y,
		width: win.width,
		height: win.height,
		titlebarHeight: titlebarHeight || 30,
	};
	document.body.classList.add('win-is-dragging');
	event.preventDefault();
}

function handleStartResize(id: string, direction: ResizeDirection, event: PointerEvent) {
	const win = store.getSnapshot().windows[id];
	if (!win || win.maximized || !isDesktop.value) return;

	store.bringToFront(id);
	resizeSession = {
		id,
		direction,
		startX: event.clientX,
		startY: event.clientY,
		startRect: {
			x: win.x,
			y: win.y,
			width: win.width,
			height: win.height,
		},
	};
	document.body.classList.add('win-is-resizing');
	event.preventDefault();
}

function handleWindowPointerMove(event: PointerEvent) {
	if (resizeSession) {
		const dx = event.clientX - resizeSession.startX;
		const dy = event.clientY - resizeSession.startY;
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
		const dx = event.clientX - dragSession.startX;
		const dy = event.clientY - dragSession.startY;
		const clamped = clampWindowPosition(
			{ x: dragSession.originX + dx, y: dragSession.originY + dy },
			{
				width: dragSession.width,
				height: dragSession.height,
				titlebarHeight: dragSession.titlebarHeight,
			},
			getWorkArea(),
		);
		store.moveWindow(dragSession.id, clamped.x, clamped.y);
	}
}

function stopPointerSessions() {
	if (dragSession) {
		dragSession = null;
		document.body.classList.remove('win-is-dragging');
	}
	if (resizeSession) {
		resizeSession = null;
		document.body.classList.remove('win-is-resizing');
	}
}

function handleWorkspacePointerDown(event: PointerEvent) {
	const target = event.target as HTMLElement | null;
	if (!target) return;
	if (!target.closest('[data-desktop-icon]') && !target.closest('[data-window-card]')) {
		selectedIconId.value = null;
	}
}

let lastDesktopMode = isDesktop.value;
let resizeRaf = 0;

function handleViewportResize() {
	if (resizeRaf) cancelAnimationFrame(resizeRaf);
	resizeRaf = requestAnimationFrame(() => {
		const nowDesktop = isDesktopMode(window.innerWidth);
		isDesktop.value = nowDesktop;

		if (nowDesktop !== lastDesktopMode) {
			lastDesktopMode = nowDesktop;
			if (nowDesktop) {
				arrangeWindows();
			}
			return;
		}

		if (nowDesktop) {
			const area = getWorkArea();
			const snap = store.getSnapshot();
			for (const id of snap.order) {
				const win = snap.windows[id];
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
}

function applyHashRoute() {
	const route = parseDesktopHash(window.location.hash, (postId) =>
		content.posts.some((post) => post.id === postId),
	);
	if (!route) return;

	if (route.windowId === 'win-blog') {
		activeBlogPostId.value = route.postId;
	}
	// hashchange 已经代表目标地址，这里只还原窗口状态，避免再次写入历史记录。
	openWindow(route.windowId, false);
}

let unsubscribeStore: (() => void) | null = null;
let soundsHandle: SystemSoundsHandle | null = null;

onMounted(() => {
	currentTheme.value = applyTheme(
		document.documentElement,
		readStoredTheme(safeLocalStorage()),
		safeLocalStorage(),
	);
	isDesktop.value = isDesktopMode(window.innerWidth);
	lastDesktopMode = isDesktop.value;

	unsubscribeStore = store.subscribe((nextSnap) => {
		snapshot.value = nextSnap;
	});
	initializeWindows();
	applyHashRoute();

	soundsHandle = initSystemSounds({
		storage: safeLocalStorage() ?? fallbackStorage,
		onMutedChange: (muted) => {
			soundMuted.value = muted;
		},
	});

	window.addEventListener('pointermove', handleWindowPointerMove);
	window.addEventListener('pointerup', stopPointerSessions);
	window.addEventListener('pointercancel', stopPointerSessions);
	window.addEventListener('resize', handleViewportResize);
	window.addEventListener('hashchange', applyHashRoute);
});

onBeforeUnmount(() => {
	unsubscribeStore?.();
	soundsHandle?.destroy();
	stopPointerSessions();
	if (resizeRaf) cancelAnimationFrame(resizeRaf);
	window.removeEventListener('pointermove', handleWindowPointerMove);
	window.removeEventListener('pointerup', stopPointerSessions);
	window.removeEventListener('pointercancel', stopPointerSessions);
	window.removeEventListener('resize', handleViewportResize);
	window.removeEventListener('hashchange', applyHashRoute);
});
</script>

<template>
	<div class="os-shell">
		<main
			ref="workspaceRef"
			class="desktop-workspace"
			data-desktop-workspace
			@pointerdown="handleWorkspacePointerDown"
		>
			<DesktopIcons
				:icons="appIcons"
				:external-links="SOCIAL_LINKS"
				:rss-href="rssHref"
				:selected-id="selectedIconId"
				:is-desktop="isDesktop"
				@select="selectedIconId = $event"
				@open="openWindow"
			/>

			<div class="console-stack">
				<WindowShell
					v-if="winStateMap['win-whoami']"
					:win="winStateMap['win-whoami']"
					:active="snapshot.activeId === 'win-whoami'"
					:is-desktop="isDesktop"
					@focus="focusWindow"
					@minimize="minimizeWindow"
					@maximize="maximizeWindow"
					@close="closeWindow"
					@start-drag="handleStartDrag"
					@start-resize="handleStartResize"
				>
					<template #meta>
						<span class="window-status">{{ PROFILE.status }}</span>
					</template>
					<HomePanel
						:site-title="SITE_TITLE"
						:profile="PROFILE"
						:social-links="SOCIAL_LINKS"
						:project-count="content.projects.length"
						:post-count="content.posts.length"
						:latest-posts="latestPosts"
						@open-window="openWindow"
						@open-post="openBlogPost"
					/>
				</WindowShell>

				<WindowShell
					v-if="winStateMap['win-projects']"
					:win="winStateMap['win-projects']"
					:active="snapshot.activeId === 'win-projects'"
					:is-desktop="isDesktop"
					@focus="focusWindow"
					@minimize="minimizeWindow"
					@maximize="maximizeWindow"
					@close="closeWindow"
					@start-drag="handleStartDrag"
					@start-resize="handleStartResize"
				>
					<template #meta>
						<span class="window-status">{{ content.projects.length }} ITEMS</span>
					</template>
					<ProjectsPanel
						:groups="projectGroups"
						:total-count="content.projects.length"
					/>
				</WindowShell>

				<WindowShell
					v-if="winStateMap['win-blog']"
					ref="blogShellRef"
					:win="winStateMap['win-blog']"
					:active="snapshot.activeId === 'win-blog'"
					:is-desktop="isDesktop"
					@focus="focusWindow"
					@minimize="minimizeWindow"
					@maximize="maximizeWindow"
					@close="closeWindow"
					@start-drag="handleStartDrag"
					@start-resize="handleStartResize"
				>
					<template #meta>
						<span class="window-status">{{ content.posts.length }} POSTS</span>
					</template>
					<BlogPanel
						:posts="content.posts"
						:categories="content.categories"
						:selected-post-id="activeBlogPostId"
						@select-post="selectBlogPost"
						@scroll-top="scrollBlogToTop"
					/>
				</WindowShell>

				<WindowShell
					v-if="winStateMap['win-timeline']"
					:win="winStateMap['win-timeline']"
					:active="snapshot.activeId === 'win-timeline'"
					:is-desktop="isDesktop"
					@focus="focusWindow"
					@minimize="minimizeWindow"
					@maximize="maximizeWindow"
					@close="closeWindow"
					@start-drag="handleStartDrag"
					@start-resize="handleStartResize"
				>
					<template #meta>
						<span class="window-status">{{ content.totalTimelineEntries }} EVENTS</span>
					</template>
					<TimelinePanel
						:groups="content.timelineGroups"
						:total-entries="content.totalTimelineEntries"
						@open-post="openBlogPost"
						@open-window="openWindow"
					/>
				</WindowShell>

				<WindowShell
					v-if="winStateMap['win-about']"
					:win="winStateMap['win-about']"
					:active="snapshot.activeId === 'win-about'"
					:is-desktop="isDesktop"
					@focus="focusWindow"
					@minimize="minimizeWindow"
					@maximize="maximizeWindow"
					@close="closeWindow"
					@start-drag="handleStartDrag"
					@start-resize="handleStartResize"
				>
					<template #meta>
						<span class="window-status">{{ PROFILE.status }}</span>
					</template>
					<AboutPanel
						:site-title="SITE_TITLE"
						:profile="PROFILE"
						:social-links="SOCIAL_LINKS"
						:rss-href="rssHref"
					/>
				</WindowShell>
			</div>
		</main>

		<Taskbar
			:site-title="SITE_TITLE"
			:windows="orderedWindows"
			:active-id="snapshot.activeId"
			:social-links="SOCIAL_LINKS"
			:rss-href="rssHref"
			:theme="currentTheme"
			:sound-muted="soundMuted"
			@open-window="openWindow"
			@arrange="arrangeWindows"
			@toggle-theme="handleToggleTheme"
			@select-theme="handleSelectTheme"
			@toggle-sound="handleToggleSound"
		/>
	</div>
</template>

<style scoped>
.os-shell {
	display: flex;
	flex-direction: column;
	flex: 1 1 auto;
	min-height: 0;
	width: 100%;
}

.console-stack {
	display: flex;
	flex-direction: column;
	gap: 1.15rem;
}
</style>
