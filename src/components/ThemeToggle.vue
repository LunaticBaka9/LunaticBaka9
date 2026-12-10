<!--
  模块用途：
    任务栏主题快速切换按钮（ThemeToggle.vue）。
    通过根节点 `data-theme` 在 Win98 Classic（light）与 Night 高对比度模式间切换，
    若处于 XP / Win7 扩展槽位时点击也可直接回切。

  使用方法：
    <ThemeToggle :theme="currentTheme" @toggle="onToggleTheme" />
-->
<script setup lang="ts">
import { computed } from 'vue';
import type { ThemeId } from '../utils/themeService';
import SvgIcon from './SvgIcon.vue';

const props = defineProps<{
	theme: ThemeId;
}>();

const emit = defineEmits<{
	toggle: [];
}>();

const isNight = computed(() => props.theme === 'night');
const labelText = computed(() => {
	if (props.theme === 'night') return 'Night';
	if (props.theme === 'winxp') return 'XP';
	if (props.theme === 'win7') return 'Win7';
	return 'Classic';
});
</script>

<template>
	<button
		type="button"
		class="theme-toggle"
		:aria-pressed="isNight"
		:aria-label="
			isNight
				? '当前为 Night 高对比度模式，点击切换到 Win98 Classic 模式'
				: '当前为经典桌面模式，点击切换到 Night 高对比度模式'
		"
		title="切换 Classic / Night 高对比度主题"
		@click="emit('toggle')"
	>
		<SvgIcon :name="isNight ? 'moon' : 'sun'" :size="14" />
		<span class="label">{{ labelText }}</span>
	</button>
</template>

<style scoped>
.theme-toggle {
	display: inline-flex;
	align-items: center;
	gap: 0.32rem;
	height: 24px;
	padding: 0 0.5rem;
	background: var(--win-face);
	color: var(--retro-heading);
	font-family: var(--font-mono);
	font-size: 0.74rem;
	font-weight: 700;
	line-height: 1;
	border: 1px solid;
	border-color: var(--win-light) var(--win-dark) var(--win-dark) var(--win-light);
	box-shadow:
		inset 1px 1px 0 var(--win-highlight),
		inset -1px -1px 0 var(--win-shadow);
	border-radius: 0;
	cursor: pointer;
	white-space: nowrap;
}

.theme-toggle:hover {
	background: var(--win-face-hover);
	color: var(--retro-accent);
}

.theme-toggle:active {
	border-color: var(--win-dark) var(--win-light) var(--win-light) var(--win-dark);
	box-shadow:
		inset 1px 1px 0 var(--win-shadow),
		inset -1px -1px 0 var(--win-highlight);
	transform: translate(1px, 1px);
}

.theme-toggle:focus-visible {
	outline: 1px dotted var(--retro-heading);
	outline-offset: -3px;
}

@media (max-width: 520px) {
	.theme-toggle {
		padding: 0 0.35rem;
	}
	.label {
		display: none;
	}
}
</style>
