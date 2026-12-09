<!--
  模块用途：
    作品与实验归档大窗口内部面板组件（Vue 3 SFC）。
    将“可玩 Demo / 网页应用”、“系统与工具折腾”、“实验性小玩意”等小分类收进同一大窗口内，
    通过窗口内分类 Tab 即时切换查看，不弹出独立子窗口，也不触发整页刷新。

  使用方法：
    <ProjectsPanel client:load groups={groupedData} totalCount={allProjects.length} />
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

const visibleGroups = computed(() => {
	if (activeTab.value === ALL_TAB) {
		return props.groups;
	}
	return props.groups.filter((g) => g.type === activeTab.value);
});
</script>

<template>
	<div class="projects-panel">
		<div class="panel-intro">
			<h2 class="panel-heading">作品与实验归档</h2>
			<p class="panel-desc">
				按形态划分为可玩原型、系统折腾与小型实验三类。通过下方分类标签在同一窗口内切换查看。
			</p>
		</div>

		<div class="sub-tabs" role="tablist" aria-label="作品小分类切换">
			<button
				type="button"
				role="tab"
				:aria-selected="activeTab === ALL_TAB"
				:class="['tab-btn', { 'tab-btn--active': activeTab === ALL_TAB }]"
				@click="activeTab = ALL_TAB"
			>
				<span>全部</span>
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

		<div class="groups-stack">
			<section v-for="group in visibleGroups" :key="group.type" class="group-section">
				<header class="group-header">
					<h3 class="group-title">{{ group.title }}</h3>
					<p class="group-desc">{{ group.description }}</p>
				</header>

				<div class="cards-grid">
					<article v-for="project in group.items" :key="project.id" class="project-card">
						<header class="project-header">
							<h4 class="project-title">{{ project.title }}</h4>
							<span :class="['status-badge', `status-badge--${project.status}`]">
								{{ STATUS_LABELS[project.status] }}
							</span>
						</header>

						<p class="project-summary">{{ project.summary }}</p>

						<p v-if="project.notes" class="project-notes">
							<span class="notes-prefix">&gt;</span> {{ project.notes }}
						</p>

						<ul v-if="project.stack.length > 0" class="stack-list" aria-label="技术栈">
							<li v-for="tech in project.stack" :key="tech" class="retro-tag">
								{{ tech }}
							</li>
						</ul>

						<footer v-if="project.demoUrl || project.repoUrl" class="project-links">
							<a
								v-if="project.demoUrl"
								class="retro-btn"
								:href="project.demoUrl"
								target="_blank"
								rel="noopener noreferrer"
							>
								▶ Play ↗
							</a>
							<a
								v-if="project.repoUrl"
								class="retro-btn"
								:href="project.repoUrl"
								target="_blank"
								rel="noopener noreferrer"
							>
								&lt;/&gt; 源码 ↗
							</a>
						</footer>
					</article>
				</div>
			</section>
		</div>
	</div>
</template>

<style scoped>
.projects-panel {
	display: flex;
	flex-direction: column;
	gap: 1rem;
}

.panel-heading {
	margin: 0 0 0.35rem;
	font-size: 1.28rem;
}

.panel-desc {
	margin: 0;
	font-size: 0.92rem;
	color: var(--retro-muted);
}

.sub-tabs {
	display: flex;
	flex-wrap: wrap;
	gap: 0.45rem;
	padding-bottom: 0.75rem;
	border-bottom: 1px solid var(--win-shadow);
	box-shadow: 0 1px 0 var(--win-highlight);
}

.tab-btn {
	display: inline-flex;
	align-items: center;
	gap: 0.4rem;
	padding: 0.3rem 0.65rem;
	font-family: var(--font-mono);
	font-size: 0.8rem;
	color: var(--retro-heading);
	background: var(--win-face);
	border: 1px solid;
	border-color: var(--win-light) var(--win-dark) var(--win-dark) var(--win-light);
	box-shadow:
		inset 1px 1px 0 var(--win-highlight),
		inset -1px -1px 0 var(--win-shadow);
	border-radius: 0;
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
	font-size: 0.72rem;
	color: var(--retro-muted);
}

.groups-stack {
	display: flex;
	flex-direction: column;
	gap: 1.25rem;
}

.group-section {
	padding: 0.85rem 0.95rem;
	background: var(--win-field);
	border: 1px solid;
	border-color: var(--win-dark) var(--win-light) var(--win-light) var(--win-dark);
	box-shadow:
		inset 1px 1px 0 var(--win-shadow),
		inset -1px -1px 0 var(--win-highlight);
}

.group-header {
	margin-bottom: 0.85rem;
}

.group-title {
	margin: 0 0 0.2rem;
	font-size: 1.05rem;
	color: var(--retro-signal);
}

.group-desc {
	margin: 0;
	font-size: 0.86rem;
	color: var(--retro-muted);
}

.cards-grid {
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
	gap: 0.9rem;
}

.project-card {
	display: flex;
	flex-direction: column;
	gap: 0.65rem;
	padding: 0.9rem 1rem;
	background: var(--retro-panel-alt);
	border: 1px solid;
	border-color: var(--win-light) var(--win-dark) var(--win-dark) var(--win-light);
	box-shadow:
		inset 1px 1px 0 var(--win-highlight),
		inset -1px -1px 0 var(--win-shadow);
}

.project-card:hover {
	background: var(--win-face-hover);
}

.project-header {
	display: flex;
	align-items: flex-start;
	justify-content: space-between;
	gap: 0.65rem;
}

.project-title {
	margin: 0;
	font-size: 1rem;
	color: var(--retro-heading);
}

.status-badge {
	flex-shrink: 0;
	padding: 0.1rem 0.42rem;
	font-family: var(--font-mono);
	font-size: 0.7rem;
	background: var(--win-field);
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

.project-summary {
	margin: 0;
	font-size: 0.9rem;
	line-height: 1.6;
	color: var(--retro-text);
}

.project-notes {
	margin: 0;
	padding: 0.5rem 0.68rem;
	font-size: 0.82rem;
	line-height: 1.55;
	color: var(--retro-muted);
	background: var(--win-field);
	border-left: 2px solid var(--retro-accent);
}

.notes-prefix {
	font-family: var(--font-mono);
	color: var(--retro-accent);
	margin-right: 0.25rem;
}

.stack-list {
	display: flex;
	flex-wrap: wrap;
	gap: 0.35rem;
	list-style: none;
	margin: 0;
	padding: 0;
}

.project-links {
	display: flex;
	flex-wrap: wrap;
	gap: 0.55rem;
	margin-top: auto;
	padding-top: 0.25rem;
}
</style>
