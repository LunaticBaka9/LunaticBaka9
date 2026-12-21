<!--
  模块用途：
    博客文章分享按钮。接收完整分享 URL，调用注入浏览器能力的复制服务，
    并仅维护自身短暂的“已复制 / 复制失败”反馈，不参与文章选择或路由同步。

  使用方法：
    <SharePostButton :share-url="activePostShareUrl" />
-->
<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { copyTextToClipboard } from '../utils/clipboardService';

const props = withDefaults(
	defineProps<{
		shareUrl: string;
		feedbackDuration?: number;
	}>(),
	{ feedbackDuration: 1600 },
);

type CopyStatus = 'idle' | 'copied' | 'error';
const status = ref<CopyStatus>('idle');
const copying = ref(false);
let feedbackTimer: ReturnType<typeof setTimeout> | null = null;
let copyOperation = 0;

const label = computed(() => {
	if (status.value === 'copied') return '已复制';
	if (status.value === 'error') return '复制失败';
	return '复制链接';
});

function clearFeedbackTimer() {
	if (feedbackTimer !== null) {
		clearTimeout(feedbackTimer);
		feedbackTimer = null;
	}
}

function showTemporaryStatus(nextStatus: CopyStatus) {
	status.value = nextStatus;
	clearFeedbackTimer();
	feedbackTimer = setTimeout(() => {
		status.value = 'idle';
		feedbackTimer = null;
	}, props.feedbackDuration);
}

async function handleCopy() {
	if (copying.value) return;
	const operation = ++copyOperation;
	copying.value = true;
	clearFeedbackTimer();

	try {
		await copyTextToClipboard(props.shareUrl, {
			clipboard: navigator.clipboard,
			document,
		});
		if (operation !== copyOperation) return;
		showTemporaryStatus('copied');
	} catch {
		if (operation !== copyOperation) return;
		showTemporaryStatus('error');
	} finally {
		if (operation === copyOperation) copying.value = false;
	}
}

watch(
	() => props.shareUrl,
	() => {
		copyOperation += 1;
		copying.value = false;
		clearFeedbackTimer();
		status.value = 'idle';
	},
);

onBeforeUnmount(() => {
	copyOperation += 1;
	clearFeedbackTimer();
});
</script>

<template>
	<button
		type="button"
		class="retro-btn bbs-btn-sm share-post-button"
		:class="`share-post-button--${status}`"
		:disabled="copying || !shareUrl"
		:title="`复制文章直达链接：${shareUrl}`"
		:data-share-url="shareUrl"
		aria-live="polite"
		@click="handleCopy"
	>
		<span aria-hidden="true">{{ status === 'copied' ? '✓' : '↗' }}</span>
		<span>{{ label }}</span>
	</button>
</template>

<style scoped>
.share-post-button {
	flex: 0 0 auto;
	min-width: 6.5rem;
	min-height: 28px;
	padding: 0.3rem 0.55rem;
	font-size: 0.76rem;
	white-space: nowrap;
}

.share-post-button--copied {
	color: var(--retro-signal);
	font-weight: 700;
}

.share-post-button--error {
	color: var(--retro-accent);
}

.share-post-button:disabled {
	cursor: wait;
	opacity: 0.72;
}
</style>
