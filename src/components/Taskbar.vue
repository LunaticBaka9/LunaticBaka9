<!--
  模块用途：
    Win95 / Win98 固定单层底部任务栏组件（Taskbar.vue）。
    左侧提供经典灰底凹陷感 Start 按钮与弹出式开始菜单（含 5 大模块、主题皮肤槽位选择、
    窗口恢复清单及外链），中间仅展示当前已打开/最小化的窗口标签，
    右侧凹陷状态栏包含 `排列窗口`、主题切换、系统静音开关与时钟。

  使用方法：
    <Taskbar
      :site-title="SITE_TITLE"
      :windows="orderedWindows"
      :active-id="activeWindowId"
      :social-links="SOCIAL_LINKS"
      :rss-href="rssHref"
      :theme="currentTheme"
      :sound-muted="soundMuted"
      @open-window="openWindow"
      @arrange="arrangeWindows"
      @toggle-theme="handleToggleTheme"
      @select-theme="handleSelectTheme"
    />
-->
<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import type { SocialLink } from '../consts';
import { THEME_OPTIONS, type ThemeId } from '../utils/themeService';
import type { WindowRuntimeState } from '../utils/windowStateStore';
import SvgIcon from './SvgIcon.vue';
import ThemeToggle from './ThemeToggle.vue';

const props = defineProps<{
	siteTitle: string;
	windows: readonly WindowRuntimeState[];
	activeId: string | null;
	socialLinks: readonly SocialLink[];
	rssHref: string;
	theme: ThemeId;
	soundMuted: boolean;
}>();

const emit = defineEmits<{
	'open-window': [windowId: string];
	arrange: [];
	'toggle-theme': [];
	'select-theme': [theme: ThemeId];
}>();

const startOpen = ref(false);
const taskbarRef = ref<HTMLElement | null>(null);
const clockText = ref('--:--');
let clockTimer: number | null = null;

const openTabs = computed(() => props.windows.filter((w) => !w.closed));

function updateClock() {
	const now = new Date();
	const hh = String(now.getHours()).padStart(2, '0');
	const mm = String(now.getMinutes()).padStart(2, '0');
	clockText.value = `${hh}:${mm}`;
}

function handleDocumentPointerDown(event: PointerEvent) {
	if (!startOpen.value) return;
	const target = event.target as Node | null;
	if (target && taskbarRef.value && taskbarRef.value.contains(target)) return;
	startOpen.value = false;
}

function handleDocumentKeyDown(event: KeyboardEvent) {
	if (event.key === 'Escape' && startOpen.value) {
		startOpen.value = false;
	}
}

function handleSelectWindow(id: string) {
	startOpen.value = false;
	emit('open-window', id);
}

function handleArrange() {
	startOpen.value = false;
	emit('arrange');
}

function handleChooseTheme(themeId: ThemeId) {
	emit('select-theme', themeId);
}

onMounted(() => {
	updateClock();
	clockTimer = window.setInterval(updateClock, 15000);
	document.addEventListener('pointerdown', handleDocumentPointerDown);
	document.addEventListener('keydown', handleDocumentKeyDown);
});

onBeforeUnmount(() => {
	if (clockTimer !== null) {
		window.clearInterval(clockTimer);
	}
	document.removeEventListener('pointerdown', handleDocumentPointerDown);
	document.removeEventListener('keydown', handleDocumentKeyDown);
});
</script>

<template>
	<aside ref="taskbarRef" class="win-taskbar" data-taskbar aria-label="系统任务栏">
		<!-- 开始菜单弹出面板 -->
		<div v-show="startOpen" class="start-menu" role="menu" aria-label="开始菜单">
			<div class="start-banner" aria-hidden="true">
				<span class="start-banner-text">{{ siteTitle }} 98</span>
			</div>

			<div class="start-menu-content">
				<div class="start-section-label">WINDOWS / 桌面模块</div>
				<div class="start-windows-list">
					<button
						v-for="win in windows"
						:key="win.id"
						type="button"
						class="start-menu-item start-menu-item--win"
						:data-start-window-id="win.id"
						role="menuitem"
						@click="handleSelectWindow(win.id)"
					>
						<span class="start-win-name">{{ win.taskLabel }}</span>
						<span class="start-win-state">
							{{ win.closed ? '[未打开]' : win.minimized ? '[已最小化]' : '[显示中]' }}
						</span>
					</button>
				</div>

				<div class="start-divider" role="separator" />
				<div class="start-section-label">THEMES / 主题皮肤</div>
				<div class="start-theme-grid" role="group" aria-label="主题切换">
					<button
						v-for="opt in THEME_OPTIONS"
						:key="opt.id"
						type="button"
						:class="['start-theme-chip', { 'is-active': theme === opt.id }]"
						:title="opt.description"
						@click="handleChooseTheme(opt.id)"
					>
						{{ opt.shortLabel }}
					</button>
				</div>

				<div class="start-divider" role="separator" />
				<div class="start-actions-row">
					<button
						type="button"
						class="start-menu-item start-menu-item--action"
						role="menuitem"
						@click="handleArrange"
					>
						<SvgIcon name="arrange" :size="14" />
						<span>排列窗口</span>
					</button>
					<a
						class="start-menu-item"
						:href="rssHref"
						target="_blank"
						rel="noopener noreferrer"
						role="menuitem"
						@click="startOpen = false"
					>
						<span>RSS Feed ↗</span>
					</a>
				</div>

				<div class="start-divider" role="separator" />
				<div class="start-social-row">
					<a
						v-for="link in socialLinks"
						:key="link.name"
						class="start-social-link"
						:href="link.href"
						target="_blank"
						rel="noopener noreferrer"
						:title="link.name"
						@click="startOpen = false"
					>
						<SvgIcon :name="link.icon" :size="14" />
						<span>{{ link.name }}</span>
					</a>
				</div>
			</div>
		</div>

		<!-- 单层任务栏主体：左 Start + 中已开窗口标签 + 右凹陷状态栏 -->
		<div class="taskbar-bar">
			<div class="start-slot">
				<button
					type="button"
					:class="['start-btn', { 'is-open': startOpen }]"
					data-start-toggle
					:aria-expanded="startOpen"
					aria-haspopup="menu"
					title="打开开始菜单"
					@click="startOpen = !startOpen"
				>
					<SvgIcon name="winFlag" :size="15" />
					<span class="start-btn-text">Start</span>
				</button>
			</div>

			<div class="taskbar-divider" aria-hidden="true" />

			<div class="taskbar-windows" role="group" aria-label="已打开窗口">
				<button
					v-for="win in openTabs"
					:key="win.id"
					type="button"
					:class="[
						'taskbar-tab',
						{
							'is-active': activeId === win.id && !win.minimized,
							'is-minimized': win.minimized,
						},
					]"
					:data-task-window-id="win.id"
					:aria-pressed="activeId === win.id && !win.minimized"
					:title="win.title"
					@click="emit('open-window', win.id)"
				>
					<span class="taskbar-tab-glyph" aria-hidden="true">
						{{ win.minimized ? '_' : '■' }}
					</span>
					<span class="taskbar-tab-label">{{ win.taskLabel }}</span>
				</button>
			</div>

			<div class="taskbar-tray" aria-label="系统状态区">
				<button
					type="button"
					class="tray-arrange-btn"
					title="恢复并整齐排列已打开窗口"
					@click="emit('arrange')"
				>
					<SvgIcon name="arrange" :size="13" />
					<span class="tray-arrange-text">排列窗口</span>
				</button>

				<ThemeToggle :theme="theme" @toggle="emit('toggle-theme')" />

				<button
					type="button"
					class="tray-sound-btn"
					data-sound-toggle
					:aria-pressed="soundMuted"
					:aria-label="soundMuted ? '打开系统音效' : '关闭系统音效'"
					:title="soundMuted ? '系统音效：关' : '系统音效：开'"
				>
					<span class="tray-sound-on" aria-hidden="true">🔊</span>
					<span class="tray-sound-off" aria-hidden="true">🔇</span>
				</button>

				<span class="tray-clock" aria-label="当前时间">{{ clockText }}</span>
			</div>
		</div>
	</aside>
</template>

<style scoped>
.win-taskbar {
	position: fixed;
	left: 0;
	right: 0;
	bottom: 0;
	height: var(--win-taskbar-height);
	z-index: 9999;
	background: var(--win-face);
	border-top: 1px solid var(--win-light);
	box-shadow: inset 0 1px 0 var(--win-highlight);
	font-family: var(--font-mono);
	user-select: none;
}

.taskbar-bar {
	height: 100%;
	padding: 3px 6px;
	display: flex;
	align-items: center;
	gap: 5px;
}

.start-slot {
	display: inline-flex;
	align-items: center;
	padding: 2px;
	background: var(--win-face);
	border: 1px solid;
	border-color: var(--win-shadow) var(--win-highlight) var(--win-highlight) var(--win-shadow);
	box-shadow:
		inset 1px 1px 0 var(--win-dark),
		inset -1px -1px 0 var(--win-light);
	flex-shrink: 0;
}

.start-btn {
	display: inline-flex;
	align-items: center;
	gap: 0.36rem;
	height: 24px;
	padding: 0 0.55rem;
	background: var(--win-face);
	color: var(--retro-heading);
	font-family: var(--font-mono);
	font-size: 0.8rem;
	font-weight: 700;
	border: 1px solid;
	border-color: var(--win-light) var(--win-dark) var(--win-dark) var(--win-light);
	box-shadow:
		inset 1px 1px 0 var(--win-highlight),
		inset -1px -1px 0 var(--win-shadow);
	cursor: pointer;
}

.start-btn:hover {
	background: var(--win-face-hover);
}

.start-btn:active,
.start-btn.is-open {
	border-color: var(--win-dark) var(--win-light) var(--win-light) var(--win-dark);
	box-shadow:
		inset 1px 1px 0 var(--win-shadow),
		inset -1px -1px 0 var(--win-highlight);
	transform: translate(1px, 1px);
}

.taskbar-divider {
	width: 2px;
	height: 24px;
	border-left: 1px solid var(--win-shadow);
	border-right: 1px solid var(--win-highlight);
	flex-shrink: 0;
}

.taskbar-windows {
	flex: 1;
	min-width: 0;
	display: flex;
	align-items: center;
	gap: 4px;
	overflow-x: auto;
}

@supports (-moz-appearance: none) {
	.taskbar-windows {
		scrollbar-width: none;
	}
}

.taskbar-windows::-webkit-scrollbar {
	display: none;
}

.taskbar-tab {
	display: inline-flex;
	align-items: center;
	gap: 0.35rem;
	height: 28px;
	min-width: 100px;
	max-width: 200px;
	padding: 0 0.55rem;
	background: var(--win-face);
	color: var(--retro-heading);
	font-family: var(--font-mono);
	font-size: 0.76rem;
	text-align: left;
	border: 1px solid;
	border-color: var(--win-light) var(--win-dark) var(--win-dark) var(--win-light);
	box-shadow:
		inset 1px 1px 0 var(--win-highlight),
		inset -1px -1px 0 var(--win-shadow);
	cursor: pointer;
	flex-shrink: 0;
}

.taskbar-tab:hover {
	background: var(--win-face-hover);
}

.taskbar-tab:active,
.taskbar-tab.is-active {
	background: var(--retro-panel-alt);
	font-weight: 700;
	border-color: var(--win-dark) var(--win-light) var(--win-light) var(--win-dark);
	box-shadow:
		inset 1px 1px 0 var(--win-shadow),
		inset -1px -1px 0 var(--win-highlight);
	color: var(--retro-accent);
}

.taskbar-tab.is-minimized {
	color: var(--retro-muted);
}

.taskbar-tab-glyph {
	flex-shrink: 0;
	font-size: 0.7rem;
}

.taskbar-tab-label {
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
}

.taskbar-tray {
	display: inline-flex;
	align-items: center;
	gap: 4px;
	height: 30px;
	padding: 2px 5px;
	background: var(--win-face);
	border: 1px solid;
	border-color: var(--win-shadow) var(--win-highlight) var(--win-highlight) var(--win-shadow);
	box-shadow:
		inset 1px 1px 0 var(--win-dark),
		inset -1px -1px 0 var(--win-light);
	flex-shrink: 0;
}

.tray-arrange-btn {
	display: inline-flex;
	align-items: center;
	gap: 0.3rem;
	height: 24px;
	padding: 0 0.5rem;
	background: var(--win-face);
	color: var(--retro-heading);
	font-family: var(--font-mono);
	font-size: 0.74rem;
	font-weight: 700;
	border: 1px solid;
	border-color: var(--win-light) var(--win-dark) var(--win-dark) var(--win-light);
	box-shadow:
		inset 1px 1px 0 var(--win-highlight),
		inset -1px -1px 0 var(--win-shadow);
	cursor: pointer;
	white-space: nowrap;
}

.tray-arrange-btn:hover {
	background: var(--win-face-hover);
	color: var(--retro-accent);
}

.tray-arrange-btn:active {
	border-color: var(--win-dark) var(--win-light) var(--win-light) var(--win-dark);
	box-shadow:
		inset 1px 1px 0 var(--win-shadow),
		inset -1px -1px 0 var(--win-highlight);
	transform: translate(1px, 1px);
}

.tray-sound-btn {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	width: 24px;
	height: 24px;
	padding: 0;
	background: var(--win-face);
	color: var(--retro-heading);
	font-size: 0.82rem;
	line-height: 1;
	border: 1px solid;
	border-color: var(--win-light) var(--win-dark) var(--win-dark) var(--win-light);
	box-shadow:
		inset 1px 1px 0 var(--win-highlight),
		inset -1px -1px 0 var(--win-shadow);
	cursor: pointer;
}

.tray-sound-btn:hover {
	background: var(--win-face-hover);
}

.tray-sound-btn:active,
.tray-sound-btn[aria-pressed='true'] {
	border-color: var(--win-dark) var(--win-light) var(--win-light) var(--win-dark);
	box-shadow:
		inset 1px 1px 0 var(--win-shadow),
		inset -1px -1px 0 var(--win-highlight);
	transform: translate(1px, 1px);
}

.tray-sound-off {
	display: none;
}

:global(html[data-sound-muted='1']) .tray-sound-on {
	display: none;
}

:global(html[data-sound-muted='1']) .tray-sound-off {
	display: inline;
}

.tray-clock {
	padding: 0 0.35rem;
	font-size: 0.74rem;
	color: var(--retro-heading);
	letter-spacing: 0.03em;
}

.start-menu {
	position: fixed;
	left: 4px;
	bottom: calc(var(--win-taskbar-height) + 2px);
	width: min(310px, calc(100vw - 12px));
	display: flex;
	background: var(--win-face);
	border: 1px solid;
	border-color: var(--win-light) var(--win-dark) var(--win-dark) var(--win-light);
	box-shadow:
		inset 1px 1px 0 var(--win-highlight),
		inset -1px -1px 0 var(--win-shadow),
		4px 4px 0 rgba(0, 0, 0, 0.45);
	padding: 3px;
	z-index: 10000;
}

.start-banner {
	width: 26px;
	background: var(--win-title-active);
	color: var(--win-title-active-text);
	display: flex;
	align-items: flex-end;
	justify-content: center;
	padding: 0.65rem 0.2rem;
	flex-shrink: 0;
}

.start-banner-text {
	writing-mode: vertical-rl;
	transform: rotate(180deg);
	font-weight: 700;
	font-size: 0.85rem;
	letter-spacing: 0.08em;
	white-space: nowrap;
}

.start-menu-content {
	flex: 1;
	min-width: 0;
	padding: 0.35rem;
	display: flex;
	flex-direction: column;
	gap: 0.25rem;
	max-height: calc(100vh - 70px);
	overflow-y: auto;
}

.start-section-label {
	padding: 0.12rem 0.35rem;
	font-size: 0.68rem;
	color: var(--retro-muted);
}

.start-windows-list,
.start-actions-row {
	display: flex;
	flex-direction: column;
	gap: 2px;
}

.start-menu-item {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 0.5rem;
	width: 100%;
	padding: 0.34rem 0.5rem;
	background: transparent;
	color: var(--retro-heading);
	font-family: var(--font-mono);
	font-size: 0.78rem;
	text-align: left;
	text-decoration: none;
	border: 1px solid transparent;
	cursor: pointer;
}

.start-menu-item:hover {
	background: var(--retro-accent);
	color: #ffffff;
}

:global(html[data-theme='night']) .start-menu-item:hover {
	color: #000000;
	font-weight: 700;
}

.start-menu-item--action {
	justify-content: flex-start;
}

.start-win-name {
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
}

.start-win-state {
	flex-shrink: 0;
	font-size: 0.68rem;
	opacity: 0.85;
}

.start-theme-grid {
	display: grid;
	grid-template-columns: repeat(2, minmax(0, 1fr));
	gap: 3px;
	padding: 0.1rem 0.2rem;
}

.start-theme-chip {
	padding: 0.22rem 0.38rem;
	background: var(--win-face);
	color: var(--retro-heading);
	font-family: var(--font-mono);
	font-size: 0.72rem;
	border: 1px solid;
	border-color: var(--win-light) var(--win-dark) var(--win-dark) var(--win-light);
	cursor: pointer;
}

.start-theme-chip:hover {
	background: var(--win-face-hover);
	color: var(--retro-accent);
}

.start-theme-chip.is-active {
	background: var(--retro-accent-soft);
	color: var(--retro-accent);
	font-weight: 700;
	border-color: var(--win-dark) var(--win-light) var(--win-light) var(--win-dark);
}

.start-divider {
	border-top: 1px solid var(--win-shadow);
	border-bottom: 1px solid var(--win-highlight);
	margin: 0.15rem 0;
}

.start-social-row {
	display: flex;
	flex-wrap: wrap;
	gap: 0.3rem;
	padding: 0.2rem 0.25rem;
}

.start-social-link {
	display: inline-flex;
	align-items: center;
	gap: 0.28rem;
	padding: 0.2rem 0.45rem;
	background: var(--win-face);
	color: var(--retro-heading);
	font-size: 0.72rem;
	text-decoration: none;
	border: 1px solid;
	border-color: var(--win-light) var(--win-dark) var(--win-dark) var(--win-light);
}

.start-social-link:hover {
	background: var(--win-face-hover);
	color: var(--retro-accent);
}

@media (max-width: 819px) {
	.taskbar-tab {
		min-width: 82px;
		max-width: 135px;
		padding: 0 0.4rem;
	}
	.tray-clock {
		display: none;
	}
}

@media (max-width: 520px) {
	.tray-arrange-text {
		display: none;
	}
	.tray-arrange-btn {
		padding: 0 0.35rem;
	}
}
</style>
