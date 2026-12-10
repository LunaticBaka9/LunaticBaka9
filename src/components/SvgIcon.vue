<!--
  模块用途：
    通用 SVG 图标渲染组件（SvgIcon.vue）。
    消费 `src/components/icons/icons.ts` 注册表，按 `name` 与 `size` 渲染图标。

  使用方法：
    <SvgIcon name="folder" :size="28" />
-->
<script setup lang="ts">
import { computed } from 'vue';
import { icons, type IconName } from './icons/icons';

const props = withDefaults(
	defineProps<{
		name: IconName;
		size?: number | string;
	}>(),
	{
		size: 20,
	},
);

const icon = computed(() => icons[props.name]);
const isStroke = computed(() => icon.value.mode === 'stroke');
</script>

<template>
	<svg
		:viewBox="icon.viewBox"
		aria-hidden="true"
		:width="size"
		:height="size"
		:fill="isStroke ? 'none' : undefined"
		:stroke="isStroke ? 'currentColor' : undefined"
		:stroke-width="isStroke ? '2' : undefined"
		:stroke-linecap="isStroke ? 'round' : undefined"
		:stroke-linejoin="isStroke ? 'round' : undefined"
		v-html="icon.body"
	/>
</template>
