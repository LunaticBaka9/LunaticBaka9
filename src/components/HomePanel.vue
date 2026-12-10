<!--
  模块用途：
    `~/home` 控制台主窗口内部面板组件（融合老派 BBS 站务公告与近期主题列表）。
    展示个人简介、技术方向、系统统计卡片、快捷导航按钮与最新主题列表（点击直达 `~/blog` 阅读）。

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
		<div class="bbs-notice-bar" role="status">
			<div>
				<span class="bbs-notice-tag">站务公告</span>
				<span>欢迎进入 <strong>{{ siteTitle }}</strong> 桌面终端 · 双击左侧图标或下方按钮切换版块</span>
			</div>
			<span class="bbs-notice-meta">STATUS: {{ profile.status }}</span>
		</div>

		<div class="bbs-board profile-board">
			<header class="bbs-cat-banner">
				<div class="bbs-cat-left">
					<h2 class="bbs-cat-title">■ 站长名片 — {{ profile.handle }}</h2>
				</div>
				<span class="bbs-cat-count">ONLINE</span>
			</header>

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
							class="retro-btn bbs-btn-sm"
							data-open-window="win-projects"
							@click="emit('open-window', 'win-projects')"
						>
							打开作品集 →
						</button>
						<button
							type="button"
							class="retro-btn bbs-btn-sm"
							data-open-window="win-blog"
							@click="emit('open-window', 'win-blog')"
						>
							打开技术日志 →
						</button>
						<button
							type="button"
							class="retro-btn bbs-btn-sm"
							data-open-window="win-timeline"
							@click="emit('open-window', 'win-timeline')"
						>
							查看时间轴 →
						</button>
						<a
							v-if="githubLink"
							class="retro-btn bbs-btn-sm"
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
						<ul class="bbs-chips">
							<li v-for="tech in profile.stack" :key="tech" class="bbs-chip">
								{{ tech }}
							</li>
						</ul>
					</div>
				</aside>
			</div>
		</div>

		<section class="bbs-board">
			<header class="bbs-cat-banner">
				<div class="bbs-cat-left">
					<h3 class="bbs-cat-title">■ 最近更新主题</h3>
					<p class="bbs-cat-desc">— 点击任意标题直接在 ~/blog 窗口内阅读</p>
				</div>
				<button
					type="button"
					class="retro-btn bbs-btn-sm"
					data-open-window="win-blog"
					@click="emit('open-window', 'win-blog')"
				>
					进入讨论区 →
				</button>
			</header>

			<ul class="bbs-thread-list">
				<li v-for="post in latestPosts" :key="post.id" class="bbs-thread-row">
					<div class="bbs-col-badge">
						<span class="bbs-row-num">{{ post.dateLabel }}</span>
						<span class="retro-tag retro-tag--accent home-cat-tag">#{{ post.category }}</span>
					</div>

					<div class="bbs-col-topic">
						<h4 class="bbs-topic-title">
							<button
								type="button"
								class="quick-log-btn"
								:title="post.data.title"
								:data-open-blog-post="post.id"
								@click="emit('open-post', post.id)"
							>
								{{ post.data.title }}
							</button>
						</h4>
						<p class="bbs-topic-summary" :title="post.data.description">
							{{ post.data.description }}
						</p>
					</div>

					<div class="bbs-col-actions">
						<span class="quick-log-reading">{{ post.readingTimeLabel }}</span>
						<button
							type="button"
							class="retro-btn bbs-btn-sm"
							:data-open-blog-post="post.id"
							@click="emit('open-post', post.id)"
						>
							阅读 →
						</button>
					</div>
				</li>
			</ul>
		</section>
	</div>
</template>

<style scoped>
.home-panel {
	display: flex;
	flex-direction: column;
	gap: 0.8rem;
	min-width: 0;
}

.profile-grid {
	display: grid;
	grid-template-columns: minmax(0, 1fr) 230px;
	gap: 1.05rem;
	padding: 0.85rem 0.95rem;
	background: var(--win-field);
	align-items: start;
}

.prompt-line {
	margin: 0 0 0.35rem;
	font-family: var(--font-mono);
	font-size: 0.8rem;
	color: var(--retro-muted);
}

.prompt-symbol {
	color: var(--retro-signal);
	margin-right: 0.35rem;
}

.hero-title {
	margin: 0 0 0.4rem;
	font-size: 1.45rem;
}

.hero-tagline {
	margin: 0 0 0.75rem;
	font-size: 0.92rem;
	color: var(--retro-text);
}

.focus-list {
	list-style: none;
	margin: 0 0 0.9rem;
	padding: 0;
	display: flex;
	flex-direction: column;
	gap: 0.36rem;
	font-size: 0.86rem;
	color: var(--retro-muted);
}

.focus-list li {
	display: flex;
	gap: 0.45rem;
}

.bullet {
	font-family: var(--font-mono);
	color: var(--retro-accent);
	flex-shrink: 0;
}

.profile-actions {
	display: flex;
	flex-wrap: wrap;
	gap: 0.45rem;
}

.profile-side {
	display: flex;
	flex-direction: column;
	gap: 0.65rem;
}

.stat-box,
.stack-panel {
	padding: 0.65rem 0.72rem;
	background: var(--win-face);
	border: 1px solid var(--bbs-grid-line);
	box-shadow: inset 1px 1px 0 var(--win-highlight);
}

.stat-box {
	display: flex;
	flex-direction: column;
	gap: 0.3rem;
	font-family: var(--font-mono);
	font-size: 0.75rem;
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
	margin-bottom: 0.4rem;
	font-family: var(--font-mono);
	font-size: 0.72rem;
	font-weight: 700;
	color: var(--retro-muted);
}

.home-cat-tag {
	padding: 0.08rem 0.36rem;
	font-size: 0.68rem;
}

.quick-log-btn {
	border: none;
	background: transparent;
	padding: 0;
	font-family: var(--font-mono);
	font-size: inherit;
	font-weight: 700;
	color: var(--retro-heading);
	text-align: left;
	cursor: pointer;
}

.quick-log-btn:hover {
	color: var(--retro-accent);
	text-decoration: underline;
}

.quick-log-reading {
	font-family: var(--font-mono);
	font-size: 0.72rem;
	color: var(--retro-muted);
	white-space: nowrap;
}

@media (max-width: 800px) {
	.profile-grid {
		grid-template-columns: 1fr;
	}
}
</style>
