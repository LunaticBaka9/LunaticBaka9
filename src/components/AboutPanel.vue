<!--
  模块用途：
    `~/about` 关于我与站点/联系信息大窗口内部面板组件（老派 BBS 站长资料布告栏风格）。

  使用方法：
    <AboutPanel
      :site-title="SITE_TITLE"
      :profile="PROFILE"
      :social-links="SOCIAL_LINKS"
      :rss-href="rssHref"
    />
-->
<script setup lang="ts">
import type { ProfileConfig, SocialLink } from '../consts';

defineProps<{
	siteTitle: string;
	profile: ProfileConfig;
	socialLinks: readonly SocialLink[];
	rssHref: string;
}>();

const currentYear = new Date().getFullYear();
</script>

<template>
	<div class="about-panel">
		<div class="bbs-notice-bar" role="status">
			<div>
				<span class="bbs-notice-tag">站务布告</span>
				<span>站点档案：<strong>{{ siteTitle }}</strong> · 个人桌面与技术日志</span>
			</div>
			<span class="bbs-notice-meta">&copy; {{ currentYear }}</span>
		</div>

		<section class="bbs-board">
			<header class="bbs-cat-banner">
				<div class="bbs-cat-left">
					<h2 class="bbs-cat-title">■ 站长简介</h2>
				</div>
				<span class="bbs-cat-count">{{ profile.handle }}</span>
			</header>
			<div class="board-body">
				<p class="about-tagline">{{ profile.tagline }}</p>
			</div>
		</section>

		<section class="bbs-board">
			<header class="bbs-cat-banner">
				<div class="bbs-cat-left">
					<h3 class="bbs-cat-title">■ 当前折腾方向</h3>
				</div>
				<span class="bbs-cat-count">{{ profile.focusAreas.length }} 项</span>
			</header>
			<ul class="bbs-thread-list">
				<li
					v-for="(area, idx) in profile.focusAreas"
					:key="area"
					class="bbs-thread-row about-row"
				>
					<span class="bbs-row-num">#{{ String(idx + 1).padStart(2, '0') }}</span>
					<span class="bbs-topic-summary bbs-topic-summary--wrap">{{ area }}</span>
				</li>
			</ul>
		</section>

		<section class="bbs-board">
			<header class="bbs-cat-banner">
				<div class="bbs-cat-left">
					<h3 class="bbs-cat-title">■ 常用技术栈与外部入口</h3>
				</div>
				<span class="bbs-cat-count">LINKS</span>
			</header>
			<div class="board-body board-stack">
				<ul class="bbs-chips">
					<li v-for="tech in profile.stack" :key="tech" class="bbs-chip">{{ tech }}</li>
				</ul>
				<div class="links">
					<a
						v-for="link in socialLinks"
						:key="link.name"
						class="retro-btn bbs-btn-sm"
						:href="link.href"
						target="_blank"
						rel="noopener noreferrer"
					>
						{{ link.name }} ↗
					</a>
					<a
						class="retro-btn bbs-btn-sm"
						:href="rssHref"
						target="_blank"
						rel="noopener noreferrer"
					>
						RSS 订阅 ↗
					</a>
				</div>
			</div>
		</section>
	</div>
</template>

<style scoped>
.about-panel {
	display: flex;
	flex-direction: column;
	gap: 0.78rem;
}

.board-body {
	padding: 0.75rem 0.9rem;
	background: var(--win-field);
}

.board-stack {
	display: flex;
	flex-direction: column;
	gap: 0.75rem;
}

.about-tagline {
	margin: 0;
	color: var(--retro-text);
	font-size: 0.94rem;
}

.about-row {
	grid-template-columns: 44px minmax(0, 1fr);
}

.links {
	display: flex;
	flex-wrap: wrap;
	gap: 0.45rem;
}
</style>
