<!--
  模块用途：
    `~/home` 控制台主窗口内部面板组件（HomePanel.vue）。
    展示个人简介、技术方向、系统概览计数、常用技术栈，并提供无刷新打开其他大窗口或直达文章的快捷入口。

  使用方法：
    <HomePanel
      :site-title="SITE_TITLE"
      :profile="PROFILE"
      :social-links="SOCIAL_LINKS"
      :project-count="projects.length"
      :post-count="posts.length"
      :latest-posts="latestPosts"
      @open-window="openWindow"
      @open-post="openBlogPost"
    />
-->
<script setup lang="ts">
import type { ProfileConfig, SocialLink } from '../consts';
import type { LoadedBlogPost } from '../utils/contentLoader';

const props = defineProps<{
	siteTitle: string;
	profile: ProfileConfig;
	socialLinks: readonly SocialLink[];
	projectCount: number;
	postCount: number;
	latestPosts: readonly LoadedBlogPost[];
}>();

const emit = defineEmits<{
	'open-window': [windowId: string];
	'open-post': [postId: string];
}>();

const githubLink = props.socialLinks.find((link) => link.icon === 'github');
</script>

<template>
	<div class="home-panel">
		<div class="profile-grid">
			<div class="profile-main">
				<p class="prompt-line"><span class="prompt-symbol">$</span> cat profile.txt</p>
				<h1 class="hero-title">你好，我是 {{ siteTitle }}</h1>
				<p class="hero-tagline">{{ profile.tagline }}</p>

				<ul class="focus-list">
					<li v-for="item in profile.focusAreas" :key="item">
						<span class="bullet" aria-hidden="true">&gt;</span>
						<span>{{ item }}</span>
					</li>
				</ul>

				<div class="profile-actions">
					<button
						type="button"
						class="retro-btn"
						data-open-window="win-projects"
						@click="emit('open-window', 'win-projects')"
					>
						打开作品集 →
					</button>
					<button
						type="button"
						class="retro-btn"
						data-open-window="win-blog"
						@click="emit('open-window', 'win-blog')"
					>
						打开技术日志 →
					</button>
					<button
						type="button"
						class="retro-btn"
						data-open-window="win-timeline"
						@click="emit('open-window', 'win-timeline')"
					>
						查看时间轴 →
					</button>
					<a
						v-if="githubLink"
						class="retro-btn"
						:href="githubLink.href"
						target="_blank"
						rel="noopener noreferrer"
					>
						GitHub 主页 ↗
					</a>
				</div>
			</div>

			<aside class="profile-side" aria-label="系统概览">
				<div class="stat-box">
					<div class="stat-row">
						<span class="stat-key">PROJECTS</span>
						<span class="stat-val">{{ projectCount }}</span>
					</div>
					<div class="stat-row">
						<span class="stat-key">POSTS</span>
						<span class="stat-val">{{ postCount }}</span>
					</div>
					<div class="stat-row">
						<span class="stat-key">STACK</span>
						<span class="stat-val">{{ profile.stack.length }} TAGS</span>
					</div>
				</div>

				<div class="stack-panel">
					<div class="stack-heading">CORE_STACK</div>
					<ul class="stack-tags">
						<li v-for="tech in profile.stack" :key="tech" class="retro-tag">
							{{ tech }}
						</li>
					</ul>
				</div>
			</aside>
		</div>

		<div class="home-quick-logs">
			<div class="quick-logs-head">
				<span class="quick-logs-title">RECENT_LOGS (点击直达阅读)</span>
				<button
					type="button"
					class="quick-open-link"
					data-open-window="win-blog"
					@click="emit('open-window', 'win-blog')"
				>
					全部文章 →
				</button>
			</div>

			<ul class="quick-logs-list">
				<li v-for="post in latestPosts" :key="post.id" class="quick-log-item">
					<span class="quick-log-date">{{ post.dateLabel }}</span>
					<span class="retro-tag retro-tag--accent">#{{ post.category }}</span>
					<button
						type="button"
						class="quick-log-btn"
						:data-open-blog-post="post.id"
						@click="emit('open-post', post.id)"
					>
						{{ post.data.title }}
					</button>
					<span class="quick-log-reading">{{ post.readingTimeLabel }}</span>
				</li>
			</ul>
		</div>
	</div>
</template>

<style scoped>
.profile-grid {
	display: grid;
	grid-template-columns: minmax(0, 1fr) 240px;
	gap: 1.25rem;
	align-items: start;
}

.prompt-line {
	margin: 0 0 0.45rem;
	font-family: var(--font-mono);
	font-size: 0.84rem;
	color: var(--retro-muted);
}

.prompt-symbol {
	color: var(--retro-signal);
	margin-right: 0.35rem;
}

.hero-title {
	margin: 0 0 0.5rem;
}

.hero-tagline {
	margin: 0 0 0.9rem;
	font-size: 0.96rem;
	color: var(--retro-text);
}

.focus-list {
	list-style: none;
	margin: 0 0 1.1rem;
	padding: 0;
	display: flex;
	flex-direction: column;
	gap: 0.42rem;
	font-size: 0.9rem;
	color: var(--retro-muted);
}

.focus-list li {
	display: flex;
	gap: 0.5rem;
}

.bullet {
	font-family: var(--font-mono);
	color: var(--retro-accent);
	flex-shrink: 0;
}

.profile-actions {
	display: flex;
	flex-wrap: wrap;
	gap: 0.55rem;
}

.profile-side {
	display: flex;
	flex-direction: column;
	gap: 0.8rem;
}

.stat-box,
.stack-panel {
	padding: 0.78rem;
	background: var(--win-field);
	border: 1px solid;
	border-color: var(--win-dark) var(--win-light) var(--win-light) var(--win-dark);
	box-shadow:
		inset 1px 1px 0 var(--win-shadow),
		inset -1px -1px 0 var(--win-highlight);
}

.stat-box {
	display: flex;
	flex-direction: column;
	gap: 0.4rem;
	font-family: var(--font-mono);
	font-size: 0.78rem;
}

.stat-row {
	display: flex;
	justify-content: space-between;
	align-items: center;
}

.stat-key {
	color: var(--retro-muted);
}

.stat-val {
	color: var(--retro-signal);
	font-weight: 700;
}

.stack-heading {
	margin-bottom: 0.5rem;
	font-family: var(--font-mono);
	font-size: 0.74rem;
	color: var(--retro-muted);
}

.stack-tags {
	display: flex;
	flex-wrap: wrap;
	gap: 0.35rem;
	list-style: none;
	margin: 0;
	padding: 0;
}

.home-quick-logs {
	margin-top: 1.15rem;
	padding: 0.8rem 0.9rem;
	background: var(--win-field);
	border: 1px solid;
	border-color: var(--win-dark) var(--win-light) var(--win-light) var(--win-dark);
	box-shadow:
		inset 1px 1px 0 var(--win-shadow),
		inset -1px -1px 0 var(--win-highlight);
}

.quick-logs-head {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 0.5rem;
	margin-bottom: 0.55rem;
	padding-bottom: 0.35rem;
	border-bottom: 1px dashed var(--retro-border);
}

.quick-logs-title {
	font-family: var(--font-mono);
	font-size: 0.76rem;
	color: var(--retro-signal);
	font-weight: 700;
}

.quick-open-link {
	border: none;
	background: transparent;
	padding: 0;
	font-family: var(--font-mono);
	font-size: 0.76rem;
	color: var(--retro-accent);
	cursor: pointer;
}

.quick-open-link:hover {
	text-decoration: underline;
}

.quick-logs-list {
	list-style: none;
	margin: 0;
	padding: 0;
	display: flex;
	flex-direction: column;
	gap: 0.42rem;
}

.quick-log-item {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 0.45rem;
	font-size: 0.86rem;
}

.quick-log-date,
.quick-log-reading {
	font-family: var(--font-mono);
	font-size: 0.74rem;
	color: var(--retro-muted);
}

.quick-log-btn {
	border: none;
	background: transparent;
	padding: 0;
	font-family: var(--font-mono);
	font-size: 0.86rem;
	font-weight: 700;
	color: var(--retro-heading);
	text-align: left;
	cursor: pointer;
}

.quick-log-btn:hover {
	color: var(--retro-accent);
	text-decoration: underline;
}

@media (max-width: 800px) {
	.profile-grid {
		grid-template-columns: 1fr;
	}
}
</style>
