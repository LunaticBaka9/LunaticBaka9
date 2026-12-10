<!--
  模块用途：
    `~/timeline` 时间轴归档大窗口内部面板组件（老派 BBS 按月分版归档列表风格）。
    顶部带版块公告条与类型/月份筛选条，各月份以经典论坛版块横幅与紧凑帖子行呈现，
    点击站内文章在 `~/blog` 窗口内阅读，点击无外部链接的作品直接打开 `~/projects`。

  使用方法：
    <TimelinePanel
      :groups="content.timelineGroups"
      :total-entries="content.totalTimelineEntries"
      @open-post="openBlogPost"
      @open-window="openWindow"
    />
-->
<script setup lang="ts">
import { computed, ref } from 'vue';
import type { TimelineMonthGroup } from '../utils/timelineService';

const props = defineProps<{
	groups: readonly TimelineMonthGroup[];
	totalEntries: number;
}>();

const emit = defineEmits<{
	'open-post': [postId: string];
	'open-window': [windowId: string];
}>();

const activeKind = ref<'all' | 'post' | 'project'>('all');
const activeMonth = ref<string>('all');

function formatDate(date: Date): string {
	const y = date.getFullYear();
	const m = String(date.getMonth() + 1).padStart(2, '0');
	const d = String(date.getDate()).padStart(2, '0');
	return `${y}-${m}-${d}`;
}

const filteredGroups = computed(() =>
	props.groups
		.filter((group) => activeMonth.value === 'all' || group.monthKey === activeMonth.value)
		.map((group) => ({
			...group,
			items: group.items.filter(
				(item) => activeKind.value === 'all' || item.kind === activeKind.value,
			),
		}))
		.filter((group) => group.items.length > 0),
);
</script>

<template>
	<div class="timeline-panel">
		<div class="bbs-notice-bar" role="status">
			<div>
				<span class="bbs-notice-tag">版块公告</span>
				<span>当前版块：<strong>站点时间轴档案库</strong> · 按年月串联日志与作品</span>
			</div>
			<span class="bbs-notice-meta">总动态: {{ totalEntries }} · 月份: {{ groups.length }}</span>
		</div>

		<div class="timeline-toolbar">
			<div class="timeline-filter-tabs" role="tablist" aria-label="时间轴类型筛选">
				<button
					type="button"
					:class="['tl-tab', { 'is-active': activeKind === 'all' }]"
					:aria-selected="activeKind === 'all'"
					@click="activeKind = 'all'"
				>
					[全部] ({{ totalEntries }})
				</button>
				<button
					type="button"
					:class="['tl-tab', { 'is-active': activeKind === 'post' }]"
					:aria-selected="activeKind === 'post'"
					@click="activeKind = 'post'"
				>
					文章动态
				</button>
				<button
					type="button"
					:class="['tl-tab', { 'is-active': activeKind === 'project' }]"
					:aria-selected="activeKind === 'project'"
					@click="activeKind = 'project'"
				>
					作品里程碑
				</button>
			</div>

			<div class="timeline-month-pills" aria-label="月份筛选">
				<button
					type="button"
					:class="['tl-month-pill', { 'is-active': activeMonth === 'all' }]"
					@click="activeMonth = 'all'"
				>
					全部月份
				</button>
				<button
					v-for="group in groups"
					:key="group.monthKey"
					type="button"
					:class="['tl-month-pill', { 'is-active': activeMonth === group.monthKey }]"
					@click="activeMonth = group.monthKey"
				>
					{{ group.monthKey }} ({{ group.items.length }})
				</button>
			</div>
		</div>

		<div class="timeline-groups">
			<section v-for="group in filteredGroups" :key="group.monthKey" class="bbs-board">
				<header class="bbs-cat-banner">
					<div class="bbs-cat-left">
						<h3 class="bbs-cat-title">■ {{ group.monthLabel }}</h3>
					</div>
					<span class="bbs-cat-count">{{ group.items.length }} 条动态</span>
				</header>

				<div class="bbs-col-head" aria-hidden="true">
					<span>类型 / 日期</span>
					<span>动态主题与摘要</span>
					<span>直达</span>
				</div>

				<ul class="bbs-thread-list">
					<li v-for="item in group.items" :key="item.id" class="bbs-thread-row">
						<div class="bbs-col-badge">
							<span class="bbs-row-num">{{ formatDate(item.date) }}</span>
							<span
								:class="[
									'retro-tag',
									'tl-badge',
									{ 'retro-tag--accent': item.kind === 'project' },
								]"
							>
								{{ item.badge }}
							</span>
						</div>

						<div class="bbs-col-topic">
							<h4 class="bbs-topic-title">
								<button
									v-if="item.kind === 'post' && item.postId"
									type="button"
									class="axis-post-btn"
									:title="item.title"
									:data-open-blog-post="item.postId"
									@click="emit('open-post', item.postId)"
								>
									{{ item.title }}
								</button>
								<button
									v-else-if="item.kind === 'project' && !item.external"
									type="button"
									class="axis-post-btn"
									:title="item.title"
									data-open-window="win-projects"
									@click="emit('open-window', 'win-projects')"
								>
									{{ item.title }}
								</button>
								<a
									v-else
									:href="item.href"
									:title="item.title"
									target="_blank"
									rel="noopener noreferrer"
								>
									{{ item.title }} ↗
								</a>
							</h4>
							<p class="bbs-topic-summary" :title="item.summary">{{ item.summary }}</p>
						</div>

						<div class="bbs-col-actions">
							<button
								v-if="item.kind === 'post' && item.postId"
								type="button"
								class="retro-btn bbs-btn-sm"
								:data-open-blog-post="item.postId"
								@click="emit('open-post', item.postId)"
							>
								阅读 →
							</button>
							<button
								v-else-if="item.kind === 'project' && !item.external"
								type="button"
								class="retro-btn bbs-btn-sm"
								data-open-window="win-projects"
								@click="emit('open-window', 'win-projects')"
							>
								查看 →
							</button>
							<a
								v-else
								class="retro-btn bbs-btn-sm"
								:href="item.href"
								target="_blank"
								rel="noopener noreferrer"
							>
								访问 ↗
							</a>
						</div>
					</li>
				</ul>
			</section>
		</div>
	</div>
</template>

<style scoped>
.timeline-panel {
	display: flex;
	flex-direction: column;
	gap: 0.75rem;
	min-width: 0;
	max-width: 100%;
}

.timeline-toolbar {
	display: flex;
	flex-direction: column;
	gap: 0.45rem;
}

.timeline-filter-tabs,
.timeline-month-pills {
	display: flex;
	flex-wrap: wrap;
	gap: 0.38rem;
}

.tl-tab,
.tl-month-pill {
	padding: 0.24rem 0.56rem;
	font-family: var(--font-mono);
	font-size: 0.76rem;
	color: var(--retro-heading);
	background: var(--win-face);
	border: 1px solid;
	border-color: var(--win-light) var(--win-dark) var(--win-dark) var(--win-light);
	box-shadow:
		inset 1px 1px 0 var(--win-highlight),
		inset -1px -1px 0 var(--win-shadow);
	cursor: pointer;
}

.tl-month-pill {
	font-size: 0.7rem;
	padding: 0.16rem 0.45rem;
}

.tl-tab:hover,
.tl-month-pill:hover {
	background: var(--win-face-hover);
	color: var(--retro-accent);
}

.tl-tab.is-active,
.tl-month-pill.is-active {
	color: var(--retro-accent);
	background: var(--retro-accent-soft);
	font-weight: 700;
	border-color: var(--win-dark) var(--win-light) var(--win-light) var(--win-dark);
	box-shadow:
		inset 1px 1px 0 var(--win-shadow),
		inset -1px -1px 0 var(--win-highlight);
}

.timeline-groups {
	display: flex;
	flex-direction: column;
	gap: 0.9rem;
}

.tl-badge {
	padding: 0.08rem 0.36rem;
	font-size: 0.68rem;
}

.axis-post-btn {
	padding: 0;
	border: none;
	background: transparent;
	font-family: var(--font-mono);
	font-size: inherit;
	font-weight: 700;
	color: var(--retro-heading);
	text-align: left;
	cursor: pointer;
}

.axis-post-btn:hover {
	color: var(--retro-accent);
	text-decoration: underline;
}

.bbs-topic-title a {
	color: var(--retro-heading);
	text-decoration: none;
}

.bbs-topic-title a:hover {
	color: var(--retro-accent);
	text-decoration: underline;
}
</style>
