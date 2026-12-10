<!--
  模块用途：
    `~/blog` 博客与折腾日志大窗口内部面板组件（BlogPanel.vue）。
    在同一大窗口内组合 `FilterBar.vue`（列表/分类筛选/关键词检索）与文章阅读子视图，
    点击文章标题、上一篇/下一篇或返回列表均在当前窗口内无缝切换，不刷新整页也不弹独立小窗口。

  使用方法：
    <BlogPanel
      :posts="content.posts"
      :categories="content.categories"
      :selected-post-id="activeBlogPostId"
      @select-post="selectBlogPost"
    />
-->
<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { getAdjacentPosts } from '../utils/blogService';
import type { CategorySummary } from '../utils/blogService';
import type { LoadedBlogPost } from '../utils/contentLoader';
import { withBase } from '../utils/paths';
import FilterBar, { type FilterablePost } from './FilterBar.vue';

const props = defineProps<{
	posts: readonly LoadedBlogPost[];
	categories: readonly CategorySummary[];
	selectedPostId: string | null;
}>();

const emit = defineEmits<{
	'select-post': [postId: string | null];
	'scroll-top': [];
}>();

const rootEl = ref<HTMLElement | null>(null);

const filterablePosts = computed<FilterablePost[]>(() =>
	props.posts.map((post) => ({
		id: post.id,
		title: post.data.title,
		description: post.data.description,
		dateLabel: post.dateLabel,
		category: post.category,
		categoryHref: withBase(`#blog/category/${post.categorySlug}`),
		tags: post.tags,
		readingTimeLabel: post.readingTimeLabel,
		href: withBase(`#blog/${post.id}`),
	})),
);

const activePost = computed<LoadedBlogPost | null>(() => {
	if (!props.selectedPostId) return null;
	return props.posts.find((p) => p.id === props.selectedPostId) ?? null;
});

const adjacent = computed(() => {
	if (!activePost.value) return { prev: null, next: null };
	return getAdjacentPosts(props.posts, activePost.value.id);
});

function openPost(postId: string) {
	emit('select-post', postId);
}

function handleFilterBarOpenPost(event: Event) {
	const detail = (event as CustomEvent<{ postId?: string }>).detail;
	if (detail?.postId) {
		openPost(detail.postId);
	}
}

watch(
	() => props.selectedPostId,
	async () => {
		await nextTick();
		emit('scroll-top');
	},
);
</script>

<template>
	<div ref="rootEl" class="blog-explorer" @blog:open-post="handleFilterBarOpenPost">
		<div v-if="!activePost" class="blog-list-view">
			<div class="explorer-intro">
				<h2 class="panel-heading">博客与折腾日志</h2>
				<p class="panel-desc">
					支持按分类与关键词即时过滤；点击文章标题直接在本窗口内阅读全文。
				</p>
			</div>

			<FilterBar
				:posts="filterablePosts"
				:categories="[...categories]"
				:in-window="true"
			/>
		</div>

		<div v-else class="blog-reader-view">
			<div class="reader-toolbar">
				<button type="button" class="retro-btn" @click="emit('select-post', null)">
					← 返回文章列表
				</button>
				<span class="reader-indicator">~/blog/{{ activePost.id }}.md</span>
			</div>

			<article class="reader-article">
				<header class="reader-header">
					<h2 class="reader-title">{{ activePost.data.title }}</h2>
					<p class="reader-desc">{{ activePost.data.description }}</p>

					<div class="reader-meta">
						<span>DATE: {{ activePost.dateLabel }}</span>
						<span class="retro-tag retro-tag--accent">#{{ activePost.category }}</span>
						<span>{{ activePost.wordCount }} 字 · {{ activePost.readingTimeLabel }}</span>
					</div>

					<ul v-if="activePost.tags.length > 0" class="reader-tags">
						<li v-for="tag in activePost.tags" :key="tag" class="retro-tag">
							{{ tag }}
						</li>
					</ul>
				</header>

				<div v-if="activePost.heroImageSrc" class="reader-hero">
					<img :src="activePost.heroImageSrc" :alt="activePost.data.title" />
				</div>

				<div class="retro-prose reader-prose" v-html="activePost.html" />

				<footer class="reader-footer">
					<button
						v-if="adjacent.prev"
						type="button"
						class="retro-btn"
						@click="openPost(adjacent.prev.id)"
					>
						← 上一篇：{{ adjacent.prev.data.title }}
					</button>
					<span v-else class="reader-end">← 已是最新一篇</span>

					<button
						v-if="adjacent.next"
						type="button"
						class="retro-btn"
						@click="openPost(adjacent.next.id)"
					>
						下一篇：{{ adjacent.next.data.title }} →
					</button>
					<span v-else class="reader-end">已是更早的终点 →</span>
				</footer>
			</article>
		</div>
	</div>
</template>

<style scoped>
.blog-explorer {
	display: flex;
	flex-direction: column;
	gap: 0.85rem;
	min-width: 0;
	max-width: 100%;
}

.explorer-intro {
	margin-bottom: 0.75rem;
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

.blog-reader-view,
.reader-article {
	min-width: 0;
	max-width: 100%;
}

.reader-toolbar {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 0.75rem;
	flex-wrap: wrap;
	margin-bottom: 0.9rem;
	padding-bottom: 0.65rem;
	border-bottom: 1px solid var(--win-shadow);
	box-shadow: 0 1px 0 var(--win-highlight);
}

.reader-indicator {
	font-family: var(--font-mono);
	font-size: 0.75rem;
	color: var(--retro-muted);
}

.reader-header {
	margin-bottom: 1rem;
}

.reader-title {
	margin: 0 0 0.45rem;
	font-size: 1.38rem;
}

.reader-desc {
	margin: 0 0 0.7rem;
	color: var(--retro-muted);
	font-size: 0.94rem;
}

.reader-meta {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 0.55rem 0.9rem;
	font-family: var(--font-mono);
	font-size: 0.78rem;
	color: var(--retro-muted);
}

.reader-tags {
	display: flex;
	flex-wrap: wrap;
	gap: 0.35rem;
	list-style: none;
	margin: 0.65rem 0 0;
	padding: 0;
}

.reader-hero {
	margin: 0.85rem 0;
	border: 1px solid;
	border-color: var(--win-dark) var(--win-light) var(--win-light) var(--win-dark);
}

.reader-hero img {
	display: block;
	width: 100%;
	height: auto;
}

.reader-prose {
	max-width: none;
	width: 100%;
	min-width: 0;
	padding: 1rem 1.15rem;
	background: var(--win-field);
	border: 1px solid;
	border-color: var(--win-dark) var(--win-light) var(--win-light) var(--win-dark);
	box-shadow:
		inset 1px 1px 0 var(--win-shadow),
		inset -1px -1px 0 var(--win-highlight);
}

@media (max-width: 560px) {
	.reader-prose {
		padding: 0.8rem 0.75rem;
	}
}

.reader-footer {
	display: flex;
	flex-wrap: wrap;
	justify-content: space-between;
	gap: 0.65rem;
	margin-top: 1rem;
	padding-top: 0.85rem;
	border-top: 1px solid var(--win-shadow);
	box-shadow: 0 1px 0 var(--win-highlight);
}

.reader-end {
	font-family: var(--font-mono);
	font-size: 0.8rem;
	color: var(--retro-muted);
}
</style>
