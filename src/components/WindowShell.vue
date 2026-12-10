<!--
  模块用途：
    Windows 95 / 98 经典窗口外壳组件（WindowShell.vue）。
    负责双层斜面边框、渐变标题栏、`_` / `□` / `×` 3D 凸起按钮、内部独立滚动区、
    四向/右下角斜纹 Resize 手柄，以及与桌面管理器的状态绑定。

  使用方法：
    <WindowShell
      :win="winState"
      :active="isActive"
      :is-desktop="isDesktop"
      @focus="onFocus"
      @minimize="onMinimize"
      @maximize="onMaximize"
      @close="onClose"
      @start-drag="onStartDrag"
      @start-resize="onStartResize"
    >
      <HomePanel ... />
    </WindowShell>
-->
<script setup lang="ts">
import { computed, ref } from 'vue';
import type { ResizeDirection } from '../utils/windowLayoutService';
import type { WindowRuntimeState } from '../utils/windowStateStore';

const props = defineProps<{
	win: WindowRuntimeState;
	active: boolean;
	isDesktop: boolean;
}>();

const emit = defineEmits<{
	focus: [id: string];
	minimize: [id: string];
	maximize: [id: string];
	close: [id: string];
	'start-drag': [id: string, event: PointerEvent];
	'start-resize': [id: string, direction: ResizeDirection, event: PointerEvent];
}>();

const bodyRef = ref<HTMLElement | null>(null);
const isHidden = computed(() => props.win.minimized || props.win.closed);

const cardStyle = computed(() => {
	if (!props.isDesktop) {
		return {};
	}
	return {
		position: 'absolute' as const,
		left: `${props.win.x}px`,
		top: `${props.win.y}px`,
		width: `${props.win.width}px`,
		height: `${props.win.height}px`,
		zIndex: props.win.zIndex,
	};
});

function handleTitlebarPointerDown(event: PointerEvent) {
	if (event.button !== 0 || !props.isDesktop) return;
	const target = event.target as HTMLElement | null;
	if (target && target.closest('a, button, input, select, textarea, [data-no-drag]')) {
		return;
	}
	emit('start-drag', props.win.id, event);
}

function handleResizePointerDown(direction: ResizeDirection, event: PointerEvent) {
	if (event.button !== 0 || !props.isDesktop) return;
	emit('start-resize', props.win.id, direction, event);
}

function scrollBodyToTop() {
	if (bodyRef.value) {
		bodyRef.value.scrollTop = 0;
	}
}

defineExpose({
	scrollBodyToTop,
});
</script>

<template>
	<section
		v-show="!isHidden"
		class="window-card"
		data-window-card
		:data-window-id="win.id"
		:data-window-title="win.title"
		:data-active="String(active)"
		:data-minimized="String(win.minimized)"
		:data-closed="String(win.closed)"
		:data-maximized="String(win.maximized)"
		:style="cardStyle"
		@pointerdown="emit('focus', win.id)"
	>
		<header
			class="window-titlebar"
			data-window-drag-handle
			@pointerdown="handleTitlebarPointerDown"
		>
			<div class="window-title-group">
				<span class="window-glyph" aria-hidden="true">▪</span>
				<span class="window-title" :title="win.title">{{ win.title }}</span>
			</div>

			<div class="window-right" data-no-drag>
				<div class="window-meta">
					<slot name="meta" />
				</div>

				<div class="window-controls" role="group" aria-label="窗口控制按钮">
					<button
						type="button"
						class="win-ctrl-btn"
						:aria-label="`最小化 ${win.title}`"
						title="最小化 (_)"
						@click.stop="emit('minimize', win.id)"
					>
						<span aria-hidden="true">_</span>
					</button>
					<button
						type="button"
						class="win-ctrl-btn win-ctrl-btn--max"
						:aria-label="`最大化或还原 ${win.title}`"
						:aria-pressed="win.maximized"
						:title="win.maximized ? '还原窗口' : '最大化窗口'"
						@click.stop="emit('maximize', win.id)"
					>
						<span aria-hidden="true">□</span>
					</button>
					<button
						type="button"
						class="win-ctrl-btn win-ctrl-btn--close"
						:aria-label="`关闭窗口 ${win.title}`"
						title="关闭 (×)"
						@click.stop="emit('close', win.id)"
					>
						<span aria-hidden="true">×</span>
					</button>
				</div>
			</div>
		</header>

		<div ref="bodyRef" class="window-body window-body--padded">
			<slot />
		</div>

		<footer class="window-statusbar" aria-hidden="true">
			<span class="window-statusbar-hint">拖拽标题栏移动 · 拖拽边缘/右下角调整尺寸</span>
			<div
				class="win-resize-grip"
				title="拖动调整窗口大小"
				@pointerdown.stop="handleResizePointerDown('se', $event)"
			>
				<svg viewBox="0 0 14 14" width="13" height="13" aria-hidden="true">
					<line x1="12" y1="3" x2="3" y2="12" stroke="var(--win-highlight)" stroke-width="1.2" />
					<line x1="13" y1="4" x2="4" y2="13" stroke="var(--win-shadow)" stroke-width="1.2" />
					<line x1="12" y1="7" x2="7" y2="12" stroke="var(--win-highlight)" stroke-width="1.2" />
					<line x1="13" y1="8" x2="8" y2="13" stroke="var(--win-shadow)" stroke-width="1.2" />
					<line x1="12" y1="11" x2="11" y2="12" stroke="var(--win-highlight)" stroke-width="1.2" />
					<line x1="13" y1="12" x2="12" y2="13" stroke="var(--win-shadow)" stroke-width="1.2" />
				</svg>
			</div>
		</footer>

		<div
			class="win-edge-handle win-edge-handle--e"
			aria-hidden="true"
			@pointerdown.stop="handleResizePointerDown('e', $event)"
		/>
		<div
			class="win-edge-handle win-edge-handle--w"
			aria-hidden="true"
			@pointerdown.stop="handleResizePointerDown('w', $event)"
		/>
		<div
			class="win-edge-handle win-edge-handle--s"
			aria-hidden="true"
			@pointerdown.stop="handleResizePointerDown('s', $event)"
		/>
	</section>
</template>

<style scoped>
.window-card {
	position: relative;
	display: flex;
	flex-direction: column;
	min-width: 320px;
	min-height: 180px;
	background: var(--win-face);
	border: 1px solid;
	border-color: var(--win-light) var(--win-dark) var(--win-dark) var(--win-light);
	box-shadow:
		inset 1px 1px 0 var(--win-highlight),
		inset -1px -1px 0 var(--win-shadow),
		var(--retro-shadow);
	padding: 3px;
	border-radius: 0;
}

.window-titlebar {
	flex-shrink: 0;
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 0.6rem;
	padding: 0.28rem 0.35rem 0.28rem 0.5rem;
	background: var(--win-title-active);
	color: var(--win-title-active-text);
	font-family: var(--font-mono);
	font-size: 0.82rem;
	line-height: 1.25;
	user-select: none;
	touch-action: none;
	cursor: grab;
}

.window-card[data-active='false'] .window-titlebar {
	background: var(--win-title-inactive);
	color: var(--win-title-inactive-text);
}

.window-title-group {
	display: flex;
	align-items: center;
	gap: 0.45rem;
	min-width: 0;
	flex: 1 1 auto;
	overflow: hidden;
}

.window-glyph {
	flex-shrink: 0;
	font-size: 0.72rem;
	line-height: 1;
	opacity: 0.9;
}

.window-title {
	color: inherit;
	font-weight: 700;
	letter-spacing: 0.02em;
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;
}

.window-right {
	display: inline-flex;
	align-items: center;
	gap: 0.45rem;
	flex-shrink: 0;
}

.window-meta {
	display: inline-flex;
	align-items: center;
	gap: 0.4rem;
	font-size: 0.72rem;
}

.window-meta :global(.window-status) {
	padding: 0.08rem 0.38rem;
	background: var(--win-face);
	color: var(--retro-heading);
	border: 1px solid;
	border-color: var(--win-dark) var(--win-light) var(--win-light) var(--win-dark);
	box-shadow:
		inset 1px 1px 0 var(--win-shadow),
		inset -1px -1px 0 var(--win-highlight);
	line-height: 1.2;
}

.window-controls {
	display: inline-flex;
	align-items: center;
	gap: 2px;
}

.win-ctrl-btn {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	width: 20px;
	height: 18px;
	padding: 0;
	background: var(--win-face);
	color: var(--retro-heading);
	font-family: var(--font-mono);
	font-size: 0.78rem;
	font-weight: 700;
	line-height: 1;
	border: 1px solid;
	border-color: var(--win-light) var(--win-dark) var(--win-dark) var(--win-light);
	box-shadow:
		inset 1px 1px 0 var(--win-highlight),
		inset -1px -1px 0 var(--win-shadow);
	border-radius: 0;
	cursor: pointer;
}

.win-ctrl-btn:hover {
	background: var(--win-face-hover);
}

.win-ctrl-btn:active,
.win-ctrl-btn[aria-pressed='true'] {
	border-color: var(--win-dark) var(--win-light) var(--win-light) var(--win-dark);
	box-shadow:
		inset 1px 1px 0 var(--win-shadow),
		inset -1px -1px 0 var(--win-highlight);
	transform: translate(1px, 1px);
}

.window-body {
	flex: 1 1 auto;
	min-width: 0;
	min-height: 0;
	max-width: 100%;
	overflow-y: auto;
	overflow-x: auto;
	background: var(--retro-panel);
}

.window-body--padded {
	padding: 1.05rem 1.15rem;
}

.window-statusbar {
	flex-shrink: 0;
	height: 20px;
	margin-top: 2px;
	padding: 0 2px 0 6px;
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 0.5rem;
	background: var(--win-face);
	border-top: 1px solid var(--win-shadow);
	box-shadow: inset 0 1px 0 var(--win-highlight);
	font-family: var(--font-mono);
	font-size: 0.68rem;
	color: var(--retro-muted);
	user-select: none;
}

.window-statusbar-hint {
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
}

.win-resize-grip {
	width: 16px;
	height: 16px;
	flex-shrink: 0;
	display: inline-flex;
	align-items: center;
	justify-content: center;
	cursor: nwse-resize;
	touch-action: none;
}

.win-edge-handle {
	position: absolute;
	z-index: 6;
	touch-action: none;
}

.win-edge-handle--e {
	top: 28px;
	bottom: 16px;
	right: -2px;
	width: 6px;
	cursor: ew-resize;
}

.win-edge-handle--w {
	top: 28px;
	bottom: 16px;
	left: -2px;
	width: 6px;
	cursor: ew-resize;
}

.win-edge-handle--s {
	left: 8px;
	right: 18px;
	bottom: -2px;
	height: 6px;
	cursor: ns-resize;
}

@media (max-width: 819px) {
	.window-card {
		min-width: 0;
		min-height: 0;
		width: 100%;
		height: auto;
	}

	.window-titlebar {
		cursor: default;
		touch-action: auto;
		flex-wrap: wrap;
	}

	.win-ctrl-btn--max,
	.window-statusbar,
	.win-edge-handle {
		display: none;
	}

	.window-body {
		overflow-y: visible;
		overflow-x: hidden;
		flex: none;
	}

	.window-body--padded {
		padding: 0.9rem;
	}
}

@media (max-width: 560px) {
	.window-meta {
		display: none;
	}
}
</style>
