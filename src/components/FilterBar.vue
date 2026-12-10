<!--
  模块用途：
    博客列表客户端交互筛选组件（老派 BBS 主题列表风格）。
    支持按分类标签一键切换与按标题/摘要/标签关键词实时检索；
    当 `inWindow` 为 true 时，点击分类标签与文章标题均在同一大窗口内切换（不触发整页跳转）。

  使用方法：
    <FilterBar :posts="filterablePosts" :categories="categories" :in-window="true" />
-->
<script setup lang="ts">
import { computed, ref } from 'vue';

export interface FilterablePost {
	id: string;
	title: string;
	description: string;
	dateLabel: string;
	category: string;
	categoryHref: string;
	tags: string[];
	readingTimeLabel: string;
	href: string;
}

export interface FilterCategory {
	name: string;
	count: number;
}

const props = withDefaults(
	defineProps<{
		posts: FilterablePost[];
		categories: FilterCategory[];
		initialCategory?: string;
		inWindow?: boolean;
	}>(),
	{
		initialCategory: '全部',
		inWindow: false,
	},
);

const ALL_LABEL = '全部';
const activeCategory = ref<string>(props.initialCategory);
const keyword = ref<string>('');
const rootEl = ref<HTMLElement | null>(null);

const filteredPosts = computed(() => {
	const normalizedKeyword = keyword.value.trim().toLowerCase();

	return props.posts.filter((post) => {
		const categoryMatched =
			activeCategory.value === ALL_LABEL || post.category === activeCategory.value;
		if (!categoryMatched) return false;

		if (!normalizedKeyword) return true;

		const haystack = [post.title, post.description, post.category, ...post.tags]
			.join(' ')
			.toLowerCase();
		return haystack.includes(normalizedKeyword);
	});
});

function resetFilters() {
	activeCategory.value = ALL_LABEL;
	keyword.value = '';
}

function openPostInWindow(postId: string) {
	if (!rootEl.value) return;
	rootEl.value.dispatchEvent(
		new CustomEvent('blog:open-post', {
			detail: { postId },
			bubbles: true,
		}),
	);
}

function formatIndex(idx: number): string {
	return `#${String(idx + 1).padStart(2, '0')}`;
}
</script>

<template>
	<div ref="rootEl" class="filter-bar">
		<div class="filter-controls">
			<div class="category-tabs" role="tablist" aria-label="文章分类筛选">
				<button
					type="button"
					role="tab"
					:aria-selected="activeCategory === ALL_LABEL"
					:class="['tab-btn', { 'tab-btn--active': activeCategory === ALL_LABEL }]"
					@click="activeCategory = ALL_LABEL"
				>
					<span>[{{ ALL_LABEL }}]</span>
					<span class="tab-count">{{ posts.length }}</span>
				</button>

				<button
					v-for="cat in categories"
					:key="cat.name"
					type="button"
					role="tab"
					:aria-selected="activeCategory === cat.name"
					:class="['tab-btn', { 'tab-btn--active': activeCategory === cat.name }]"
					@click="activeCategory = cat.name"
				>
					<span>{{ cat.name }}</span>
					<span class="tab-count">{{ cat.count }}</span>
				</button>
			</div>

			<div class="search-toolbar">
				<div class="search-box">
					<span class="search-prompt" aria-hidden="true">grep&gt;</span>
					<input
						v-model="keyword"
						type="search"
						class="search-input"
						placeholder="按主题、摘要或标签过滤..."
						aria-label="关键词过滤文章"
					/>
				</div>
				<button
					v-if="activeCategory !== ALL_LABEL || keyword.trim()"
					type="button"
					class="retro-btn bbs-btn-sm"
					@click="resetFilters"
				>
					重置筛选
				</button>
			</div>
		</div>

		<section v-if="filteredPosts.length > 0" class="bbs-board">
			<header class="bbs-cat-banner">
				<div class="bbs-cat-left">
					<h3 class="bbs-cat-title">■ 帖子主题列表</h3>
					<p class="bbs-cat-desc">
						— 版块：{{ activeCategory }}（匹配 {{ filteredPosts.length }} / {{ posts.length }} 帖）
					</p>
				</div>
				<span class="bbs-cat-count">{{ filteredPosts.length }} 帖</span>
			</header>

			<div class="bbs-col-head" aria-hidden="true">
				<span>版块 / 日期</span>
				<span>主题标题与摘要</span>
				<span>操作</span>
			</div>

			<ul class="bbs-thread-list">
				<li v-for="(post, idx) in filteredPosts" :key="post.id" class="bbs-thread-row">
					<div class="bbs-col-badge">
						<span class="bbs-row-num">{{ formatIndex(idx) }} · {{ post.dateLabel }}</span>
						<button
							v-if="inWindow"
							type="button"
							class="retro-tag retro-tag--accent category-pill-btn"
							@click="activeCategory = post.category"
						>
							#{{ post.category }}
						</button>
						<a v-else class="retro-tag retro-tag--accent" :href="post.categoryHref">
							#{{ post.category }}
						</a>
					</div>

					<div class="bbs-col-topic">
						<h4 class="bbs-topic-title">
							<button
								v-if="inWindow"
								type="button"
								class="post-title-btn"
								:title="post.title"
								@click="openPostInWindow(post.id)"
							>
								{{ post.title }}
							</button>
							<a v-else :href="post.href" :title="post.title">{{ post.title }}</a>
						</h4>
						<p class="bbs-topic-summary" :title="post.description">{{ post.description }}</p>
						<ul v-if="post.tags.length > 0" class="bbs-chips" aria-label="文章标签">
							<li v-for="tag in post.tags" :key="tag" class="bbs-chip">{{ tag }}</li>
						</ul>
					</div>

					<div class="bbs-col-actions">
						<span class="post-reading-chip">{{ post.readingTimeLabel }}</span>
						<button
							v-if="inWindow"
							type="button"
							class="retro-btn bbs-btn-sm"
							@click="openPostInWindow(post.id)"
						>
							阅读 →
						</button>
						<a v-else class="retro-btn bbs-btn-sm" :href="post.href">阅读 →</a>
					</div>
				</li>
			</ul>
		</section>

		<div v-else class="empty-state">
			<p class="empty-text">&gt; 未找到匹配的主题，试试切换版块或清空检索关键词。</p>
			<button type="button" class="retro-btn bbs-btn-sm" @click="resetFilters">
				恢复全部主题
			</button>
		</div>
	</div>
</template>

<style scoped>
.filter-bar {
	display: flex;
	flex-direction: column;
	gap: 0.75rem;
	min-width: 0;
	max-width: 100%;
}

.filter-controls {
	display: flex;
	flex-direction: column;
	gap: 0.55rem;
}

.category-tabs {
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

.search-toolbar {
	display: flex;
	align-items: center;
	gap: 0.5rem;
	flex-wrap: wrap;
}

.search-box {
	flex: 1;
	min-width: 180px;
	display: flex;
	align-items: center;
	gap: 0.5rem;
	padding: 0.32rem 0.65rem;
	background: var(--win-field);
	border: 1px solid;
	border-color: var(--win-dark) var(--win-light) var(--win-light) var(--win-dark);
	box-shadow:
		inset 1px 1px 0 var(--win-shadow),
		inset -1px -1px 0 var(--win-highlight);
}

.search-box:focus-within {
	outline: 1px dotted var(--retro-accent);
	outline-offset: -3px;
}

.search-prompt {
	font-family: var(--font-mono);
	font-size: 0.8rem;
	color: var(--retro-signal);
	flex-shrink: 0;
}

.search-input {
	width: 100%;
	border: none;
	outline: none;
	background: transparent;
	color: var(--retro-heading);
	font-family: var(--font-mono);
	font-size: 0.84rem;
}

.category-pill-btn {
	cursor: pointer;
	padding: 0.08rem 0.38rem;
	font-size: 0.68rem;
}

.post-title-btn {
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

.post-title-btn:hover {
	color: var(--retro-accent);
	text-decoration: underline;
}

.post-reading-chip {
	font-family: var(--font-mono);
	font-size: 0.72rem;
	color: var(--retro-muted);
	white-space: nowrap;
}

.empty-state {
	padding: 1.25rem 1rem;
	text-align: center;
	background: var(--win-field);
	border: 1px solid;
	border-color: var(--win-dark) var(--win-light) var(--win-light) var(--win-dark);
}

.empty-text {
	margin: 0 0 0.75rem;
	font-family: var(--font-mono);
	font-size: 0.84rem;
	color: var(--retro-muted);
}
</style>
