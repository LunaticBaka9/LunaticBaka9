<!--
  模块用途：
    桌面左侧竖列 5 大分类应用图标与右上角独立外链区（DesktopIcons.vue）。
    桌面端（>= 820px）单击选中高亮、双击打开对应大窗口；移动端（< 820px）单击直接打开或滚动至窗口。
    保留 `data-desktop-icon` 与 `data-target-window` 属性以接入系统打开音效识别。

  使用方法：
    <DesktopIcons
      :icons="appIcons"
      :external-links="socialLinks"
      :rss-href="rssHref"
      :selected-id="selectedIconId"
      :is-desktop="isDesktop"
      @select="selectedIconId = $event"
      @open="openWindow($event)"
    />
-->
<script setup lang="ts">
import type { SocialLink } from '../consts';
import type { IconName } from './icons/icons';
import SvgIcon from './SvgIcon.vue';

export interface DesktopAppIcon {
	id: string;
	label: string;
	windowId: string;
	icon: IconName;
}

const props = defineProps<{
	icons: readonly DesktopAppIcon[];
	externalLinks: readonly SocialLink[];
	rssHref: string;
	selectedId: string | null;
	isDesktop: boolean;
}>();

const emit = defineEmits<{
	select: [id: string];
	open: [windowId: string];
}>();

function handleIconClick(entry: DesktopAppIcon) {
	emit('select', entry.id);
	if (!props.isDesktop) {
		emit('open', entry.windowId);
	}
}

function handleIconDblClick(entry: DesktopAppIcon) {
	if (!props.isDesktop) return;
	emit('select', entry.id);
	emit('open', entry.windowId);
}

function handleIconKeyDown(entry: DesktopAppIcon) {
	emit('select', entry.id);
	emit('open', entry.windowId);
}
</script>

<template>
	<header class="desktop-header" aria-label="桌面快捷图标与外链">
		<nav class="desktop-icons-column" data-desktop-icon-list aria-label="桌面应用图标">
			<button
				v-for="entry in icons"
				:key="entry.id"
				type="button"
				:class="['app-icon', { 'is-selected': selectedId === entry.id }]"
				data-desktop-icon
				:data-target-window="entry.windowId"
				:aria-selected="selectedId === entry.id"
				:title="`${entry.label}（双击打开窗口）`"
				@click.stop="handleIconClick(entry)"
				@dblclick.stop="handleIconDblClick(entry)"
				@keydown.enter.prevent="handleIconKeyDown(entry)"
				@keydown.space.prevent="handleIconKeyDown(entry)"
			>
				<span class="app-icon-box" aria-hidden="true">
					<SvgIcon :name="entry.icon" :size="28" />
				</span>
				<span class="app-icon-label">{{ entry.label }}</span>
			</button>

			<div class="desktop-icon-hint" aria-hidden="true">双击图标打开</div>
		</nav>

		<aside class="desktop-external-dock" aria-label="外部链接与订阅">
			<span class="external-dock-title">LINKS</span>
			<div class="external-dock-items">
				<a
					:href="rssHref"
					target="_blank"
					rel="noopener noreferrer"
					class="external-link-btn"
					title="RSS 订阅（新标签页打开）"
				>
					<SvgIcon name="rss" :size="16" />
					<span>RSS</span>
				</a>
				<a
					v-for="link in externalLinks"
					:key="link.name"
					:href="link.href"
					target="_blank"
					rel="noopener noreferrer"
					class="external-link-btn"
					:title="link.name"
				>
					<SvgIcon :name="link.icon" :size="16" />
					<span>{{ link.name }}</span>
					<span class="sr-only">{{ link.ariaLabel }}</span>
				</a>
			</div>
		</aside>
	</header>
</template>

<style scoped>
.desktop-header {
	pointer-events: none;
}

.desktop-icons-column {
	position: absolute;
	left: 14px;
	top: 14px;
	bottom: 14px;
	z-index: 2;
	display: flex;
	flex-direction: column;
	flex-wrap: wrap;
	align-content: flex-start;
	gap: 10px 14px;
	max-height: calc(100% - 28px);
	pointer-events: none;
}

.app-icon {
	pointer-events: auto;
	display: inline-flex;
	flex-direction: column;
	align-items: center;
	justify-content: flex-start;
	gap: 0.3rem;
	width: 104px;
	padding: 0.35rem 0.2rem;
	background: transparent;
	color: var(--win-desktop-text);
	border: 1px solid transparent;
	border-radius: 0;
	user-select: none;
	cursor: pointer;
}

.app-icon:hover {
	border: 1px dotted rgba(255, 255, 255, 0.72);
	background: rgba(0, 0, 128, 0.2);
}

.app-icon-box {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	width: 44px;
	height: 44px;
	background: var(--win-face);
	color: var(--retro-heading);
	border: 1px solid;
	border-color: var(--win-light) var(--win-dark) var(--win-dark) var(--win-light);
	box-shadow:
		inset 1px 1px 0 var(--win-highlight),
		inset -1px -1px 0 var(--win-shadow),
		2px 2px 0 rgba(0, 0, 0, 0.35);
}

.app-icon-label {
	max-width: 100%;
	padding: 0.08rem 0.26rem;
	font-family: var(--font-mono);
	font-size: 0.72rem;
	line-height: 1.25;
	text-align: center;
	text-shadow: var(--win-desktop-shadow);
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;
	border: 1px solid transparent;
}

.app-icon.is-selected,
.app-icon:focus-visible {
	outline: none;
	border: 1px dotted var(--win-highlight);
}

.app-icon.is-selected .app-icon-box {
	filter: brightness(0.92) contrast(1.08);
}

.app-icon.is-selected .app-icon-label {
	background: var(--retro-accent);
	color: #ffffff;
	text-shadow: none;
	border: 1px dotted var(--win-highlight);
}

:global(html[data-theme='night']) .app-icon.is-selected .app-icon-label {
	color: #000000;
	font-weight: 700;
}

.desktop-icon-hint {
	pointer-events: none;
	width: 104px;
	padding: 0.2rem 0.2rem;
	font-family: var(--font-mono);
	font-size: 0.66rem;
	line-height: 1.25;
	text-align: center;
	color: var(--win-desktop-text);
	text-shadow: var(--win-desktop-shadow);
	opacity: 0.86;
}

.desktop-external-dock {
	pointer-events: auto;
	position: absolute;
	right: 14px;
	top: 14px;
	z-index: 2;
	display: flex;
	flex-direction: column;
	align-items: stretch;
	gap: 4px;
	padding: 4px;
	background: var(--win-face);
	border: 1px solid;
	border-color: var(--win-light) var(--win-dark) var(--win-dark) var(--win-light);
	box-shadow:
		inset 1px 1px 0 var(--win-highlight),
		inset -1px -1px 0 var(--win-shadow),
		2px 2px 0 rgba(0, 0, 0, 0.35);
}

.external-dock-title {
	padding: 0.1rem 0.35rem;
	background: var(--win-title-inactive);
	color: var(--win-title-inactive-text);
	font-family: var(--font-mono);
	font-size: 0.66rem;
	font-weight: 700;
	letter-spacing: 0.06em;
	text-align: center;
}

.external-dock-items {
	display: flex;
	flex-direction: column;
	gap: 3px;
}

.external-link-btn {
	display: inline-flex;
	align-items: center;
	gap: 0.35rem;
	padding: 0.24rem 0.48rem;
	background: var(--win-face);
	color: var(--retro-heading);
	font-family: var(--font-mono);
	font-size: 0.72rem;
	text-decoration: none;
	border: 1px solid;
	border-color: var(--win-light) var(--win-dark) var(--win-dark) var(--win-light);
	box-shadow:
		inset 1px 1px 0 var(--win-highlight),
		inset -1px -1px 0 var(--win-shadow);
	white-space: nowrap;
}

.external-link-btn:hover {
	background: var(--win-face-hover);
	color: var(--retro-accent);
}

.external-link-btn:active {
	border-color: var(--win-dark) var(--win-light) var(--win-light) var(--win-dark);
	box-shadow:
		inset 1px 1px 0 var(--win-shadow),
		inset -1px -1px 0 var(--win-highlight);
	transform: translate(1px, 1px);
}

@media (max-width: 819px) {
	.desktop-header {
		pointer-events: auto;
		display: flex;
		flex-direction: column;
		gap: 0.55rem;
	}

	.desktop-icons-column,
	.desktop-external-dock {
		position: static;
		max-height: none;
		pointer-events: auto;
	}

	.desktop-icons-column {
		flex-direction: row;
		flex-wrap: wrap;
		gap: 0.45rem;
	}

	.app-icon {
		width: 88px;
		padding: 0.25rem 0.16rem;
	}

	.app-icon-box {
		width: 38px;
		height: 38px;
	}

	.app-icon-label {
		font-size: 0.68rem;
		padding: 0.06rem 0.2rem;
	}

	.desktop-icon-hint {
		display: none;
	}

	.desktop-external-dock {
		flex-direction: row;
		align-items: center;
		flex-wrap: wrap;
	}

	.external-dock-items {
		flex-direction: row;
		flex-wrap: wrap;
	}
}
</style>
