<!--
  模块用途：
    `~/timeline` 时间轴归档大窗口内部面板组件（TimelinePanel.vue）。
    将全部年月归档统一收进同一个大窗口内部渲染，支持按“全部 / 文章 / 作品”与月份筛选；
    点击站内文章触发 `open-post` 在 `~/blog` 窗口内阅读，点击无外部链接的作品触发 `open-window`。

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
		<div class="timeline-intro">
			<h2 class="panel-heading">时间轴归档（共 {{ totalEntries }} 条轨迹）</h2>
			<p class="panel-desc">
				按年月倒序串联博客文章与作品里程碑。所有月份归档均收于本窗口内，支持筛选与快速浏览。
			</p>
		</div>

		<div class="timeline-toolbar">
			<div class="timeline-filter-tabs" role="tablist" aria-label="时间轴类型筛选">
				<button
					type="button"
					:class="['tl-tab', { 'is-active': activeKind === 'all' }]"
					:aria-selected="activeKind === 'all'"
					@click="activeKind = 'all'"
				>
					全部 ({{ totalEntries }})
				</button>
				<button
					type="button"
					:class="['tl-tab', { 'is-active': activeKind === 'post' }]"
					:aria-selected="activeKind === 'post'"
					@click="activeKind = 'post'"
				>
					文章
				</button>
				<button
					type="button"
					:class="['tl-tab', { 'is-active': activeKind === 'project' }]"
					:aria-selected="activeKind === 'project'"
					@click="activeKind = 'project'"
				>
					作品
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
			<section v-for="group in filteredGroups" :key="group.monthKey" class="month-block">
				<h3 class="month-heading">
					<span>{{ group.monthLabel }}</span>
					<span class="month-count">{{ group.items.length }} 条</span>
				</h3>

				<ol class="axis-list">
					<li v-for="item in group.items" :key="item.id" class="axis-item">
						<span
							:class="[
								'axis-node',
								item.kind === 'project' ? 'axis-node--project' : 'axis-node--post',
							]"
							aria-hidden="true"
						/>
						<div class="axis-body">
							<div class="axis-meta">
								<span class="axis-date">{{ formatDate(item.date) }}</span>
								<span
									:class="[
										'retro-tag',
										{ 'retro-tag--accent': item.kind === 'project' },
									]"
								>
									{{ item.badge }}
								</span>
							</div>

							<h4 class="axis-title">
								<button
									v-if="item.kind === 'post' && item.postId"
									type="button"
									class="axis-post-btn"
									:data-open-blog-post="item.postId"
									@click="emit('open-post', item.postId)"
								>
									{{ item.title }}
								</button>
								<button
									v-else-if="item.kind === 'project' && !item.external"
									type="button"
									class="axis-post-btn"
									data-open-window="win-projects"
									@click="emit('open-window', 'win-projects')"
								>
									{{ item.title }}
								</button>
								<a
									v-else
									:href="item.href"
									target="_blank"
									rel="noopener noreferrer"
								>
									{{ item.title }} ↗
								</a>
							</h4>
							<p class="axis-summary">{{ item.summary }}</p>
						</div>
					</li>
				</ol>
			</section>
		</div>
	</div>
</template>

<style scoped>
.timeline-panel {
	display: flex;
	flex-direction: column;
	gap: 0.95rem;
}

.panel-heading {
	margin: 0 0 0.3rem;
	font-size: 1.25rem;
}

.panel-desc {
	margin: 0;
	font-size: 0.9rem;
	color: var(--retro-muted);
}

.timeline-toolbar {
	display: flex;
	flex-direction: column;
	gap: 0.55rem;
	padding-bottom: 0.75rem;
	border-bottom: 1px solid var(--win-shadow);
	box-shadow: 0 1px 0 var(--win-highlight);
}

.timeline-filter-tabs,
.timeline-month-pills {
	display: flex;
	flex-wrap: wrap;
	gap: 0.4rem;
}

.tl-tab,
.tl-month-pill {
	padding: 0.25rem 0.6rem;
	font-family: var(--font-mono);
	font-size: 0.78rem;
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
	font-size: 0.72rem;
	padding: 0.18rem 0.48rem;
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
	gap: 1rem;
}

.month-block {
	padding: 0.85rem 0.95rem;
	background: var(--win-face);
	border: 1px solid;
	border-color: var(--win-light) var(--win-dark) var(--win-dark) var(--win-light);
	box-shadow:
		inset 1px 1px 0 var(--win-highlight),
		inset -1px -1px 0 var(--win-shadow);
}

.month-heading {
	margin: 0 0 0.85rem;
	display: flex;
	align-items: center;
	justify-content: space-between;
	font-size: 1.02rem;
	color: var(--retro-signal);
}

.month-count {
	font-size: 0.75rem;
	color: var(--retro-muted);
}

.axis-list {
	position: relative;
	list-style: none;
	margin: 0;
	padding: 0 0 0 1.25rem;
	display: flex;
	flex-direction: column;
	gap: 0.85rem;
	border-left: 1px dashed var(--win-shadow);
}

.axis-item {
	position: relative;
}

.axis-node {
	position: absolute;
	left: calc(-1.25rem - 5px);
	top: 0.45rem;
	width: 9px;
	height: 9px;
	border: 1px solid var(--win-dark);
	background: var(--win-face);
}

.axis-node--project {
	background: var(--retro-signal);
	border-color: var(--retro-signal);
}

.axis-node--post {
	background: var(--retro-accent);
	border-color: var(--retro-accent);
}

.axis-body {
	padding: 0.72rem 0.9rem;
	background: var(--win-field);
	border: 1px solid;
	border-color: var(--win-dark) var(--win-light) var(--win-light) var(--win-dark);
	box-shadow:
		inset 1px 1px 0 var(--win-shadow),
		inset -1px -1px 0 var(--win-highlight);
}

.axis-meta {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 0.5rem;
	margin-bottom: 0.3rem;
	font-family: var(--font-mono);
	font-size: 0.76rem;
	color: var(--retro-muted);
}

.axis-title {
	margin: 0 0 0.25rem;
	font-size: 0.98rem;
}

.axis-title a,
.axis-post-btn {
	padding: 0;
	border: none;
	background: transparent;
	font-family: var(--font-mono);
	font-size: inherit;
	font-weight: 700;
	color: var(--retro-heading);
	text-align: left;
	text-decoration: none;
	cursor: pointer;
}

.axis-title a:hover,
.axis-post-btn:hover {
	color: var(--retro-accent);
	text-decoration: underline;
}

.axis-summary {
	margin: 0;
	font-size: 0.88rem;
	color: var(--retro-muted);
}
</style>
