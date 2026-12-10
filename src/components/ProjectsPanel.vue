<!--
  模块用途：
    `~/projects` 作品与实验归档大窗口内部面板组件（老派 BBS / phpBB / Discuz! 版块与帖子行风格）。
    顶部显示论坛版块公告条与分类切换标签；每个小分类以鲜明版块横幅条作为分区头，
    内部项目以“编号/状态徽章 + 标题/简介/标签 + 右侧操作按钮”的紧凑帖子列表行对齐呈现。

  使用方法：
    <ProjectsPanel :groups="projectGroups" :total-count="projects.length" />
-->
<script setup lang="ts">
import { computed, ref } from 'vue';

export interface ProjectCardItem {
	id: string;
	title: string;
	summary: string;
	status: 'active' | 'wip' | 'archived';
	stack: string[];
	demoUrl?: string;
	repoUrl?: string;
	notes?: string;
}

export interface ProjectCategoryGroup {
	type: string;
	title: string;
	description: string;
	items: ProjectCardItem[];
}

const props = defineProps<{
	groups: ProjectCategoryGroup[];
	totalCount: number;
}>();

const ALL_TAB = 'all';
const activeTab = ref<string>(ALL_TAB);

const STATUS_LABELS: Record<ProjectCardItem['status'], string> = {
	active: 'ACTIVE',
	wip: 'WIP',
	archived: 'ARCHIVED',
};

const TYPE_PREFIX: Record<string, string> = {
	'game-web': '[DEMO]',
	'system-tool': '[SYS]',
	experiment: '[EXP]',
};

const visibleGroups = computed(() => {
	if (activeTab.value === ALL_TAB) {
		return props.groups;
	}
	return props.groups.filter((g) => g.type === activeTab.value);
});

const activeTabLabel = computed(() => {
	if (activeTab.value === ALL_TAB) return '全部版块';
	return props.groups.find((g) => g.type === activeTab.value)?.title ?? '全部版块';
});

function formatIndex(idx: number): string {
	return `#${String(idx + 1).padStart(2, '0')}`;
}
</script>

<template>
	<div class="projects-panel">
		<!-- 论坛版块公告/状态细条 -->
		<div class="bbs-notice-bar" role="status">
			<div>
				<span class="bbs-notice-tag">版块公告</span>
				<span>当前版块：<strong>{{ activeTabLabel }}</strong> · 切换标签不刷新桌面</span>
			</div>
			<span class="bbs-notice-meta">
				主题: {{ totalCount }} · 版块: {{ groups.length }}
			</span>
		</div>

		<!-- 分类筛选标签条 -->
		<div class="sub-tabs" role="tablist" aria-label="作品版块筛选">
			<button
				type="button"
				role="tab"
				:aria-selected="activeTab === ALL_TAB"
				:class="['tab-btn', { 'tab-btn--active': activeTab === ALL_TAB }]"
				@click="activeTab = ALL_TAB"
			>
				<span>[全部]</span>
				<span class="tab-count">{{ totalCount }}</span>
			</button>

			<button
				v-for="group in groups"
				:key="group.type"
				type="button"
				role="tab"
				:aria-selected="activeTab === group.type"
				:class="['tab-btn', { 'tab-btn--active': activeTab === group.type }]"
				@click="activeTab = group.type"
			>
				<span>{{ group.title }}</span>
				<span class="tab-count">{{ group.items.length }}</span>
			</button>
		</div>

		<!-- 版块列表 -->
		<div class="groups-stack">
			<section v-for="group in visibleGroups" :key="group.type" class="bbs-board">
				<header class="bbs-cat-banner">
					<div class="bbs-cat-left">
						<h3 class="bbs-cat-title">■ {{ group.title }}</h3>
						<p class="bbs-cat-desc">— {{ group.description }}</p>
					</div>
					<span class="bbs-cat-count">主题: {{ group.items.length }}</span>
				</header>

				<div class="bbs-col-head" aria-hidden="true">
					<span>编号 / 状态</span>
					<span>项目主题与技术栈</span>
					<span>操作入口</span>
				</div>

				<ul class="bbs-thread-list">
					<li
						v-for="(project, idx) in group.items"
						:key="project.id"
						class="bbs-thread-row"
					>
						<div class="bbs-col-badge">
							<span class="bbs-row-num">
								{{ formatIndex(idx) }} {{ TYPE_PREFIX[group.type] ?? '[MOD]' }}
							</span>
							<span :class="['status-badge', `status-badge--${project.status}`]">
								{{ STATUS_LABELS[project.status] }}
							</span>
						</div>

						<div class="bbs-col-topic">
							<h4 class="bbs-topic-title" :title="project.title">{{ project.title }}</h4>
							<p class="bbs-topic-summary" :title="project.summary">
								{{ project.summary }}
							</p>
							<p v-if="project.notes" class="bbs-post-quote">
								&gt; {{ project.notes }}
							</p>
							<ul v-if="project.stack.length > 0" class="bbs-chips" aria-label="技术栈">
								<li v-for="tech in project.stack" :key="tech" class="bbs-chip">
									{{ tech }}
								</li>
							</ul>
						</div>

						<div class="bbs-col-actions">
							<a
								v-if="project.demoUrl"
								class="retro-btn bbs-btn-sm"
								:href="project.demoUrl"
								target="_blank"
								rel="noopener noreferrer"
							>
								▶ Play
							</a>
							<a
								v-if="project.repoUrl"
								class="retro-btn bbs-btn-sm"
								:href="project.repoUrl"
								target="_blank"
								rel="noopener noreferrer"
							>
								&lt;/&gt; 源码
							</a>
							<span v-if="!project.demoUrl && !project.repoUrl" class="no-link-hint">
								[本地归档]
							</span>
						</div>
					</li>
				</ul>
			</section>
		</div>
	</div>
</template>

<style scoped>
.projects-panel {
	display: flex;
	flex-direction: column;
	gap: 0.75rem;
	min-width: 0;
	max-width: 100%;
}

.sub-tabs {
	display: flex;
	flex-wrap: wrap;
	gap: 0.4rem;
}

.tab-btn {
	display: inline-flex;
	align-items: center;
	gap: 0.35rem;
	padding: 0.28rem 0.6rem;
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

.tab-btn:hover {
	background: var(--win-face-hover);
	color: var(--retro-accent);
}

.tab-btn:active,
.tab-btn--active {
	color: var(--retro-accent);
	background: var(--retro-accent-soft);
	border-color: var(--win-dark) var(--win-light) var(--win-light) var(--win-dark);
	box-shadow:
		inset 1px 1px 0 var(--win-shadow),
		inset -1px -1px 0 var(--win-highlight);
	font-weight: 700;
}

.tab-btn:active {
	transform: translate(1px, 1px);
}

.tab-count {
	font-size: 0.7rem;
	color: var(--retro-muted);
}

.groups-stack {
	display: flex;
	flex-direction: column;
	gap: 0.95rem;
}

.status-badge {
	display: inline-block;
	padding: 0.08rem 0.38rem;
	font-family: var(--font-mono);
	font-size: 0.68rem;
	font-weight: 700;
	background: var(--win-face);
	border: 1px solid;
	border-color: var(--win-dark) var(--win-light) var(--win-light) var(--win-dark);
	color: var(--retro-muted);
}

.status-badge--active {
	color: var(--retro-signal);
}

.status-badge--wip {
	color: var(--retro-warn);
}

.no-link-hint {
	font-family: var(--font-mono);
	font-size: 0.72rem;
	color: var(--retro-muted);
}
</style>
