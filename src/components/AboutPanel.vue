<!--
  模块用途：
    `~/about` 关于我与站点/联系信息大窗口内部面板组件（AboutPanel.vue）。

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
		<div class="about-hero">
			<h2 class="about-heading">关于 {{ siteTitle }}</h2>
			<p class="about-tagline">{{ profile.tagline }}</p>
		</div>

		<section class="about-box">
			<h3 class="box-title">当前折腾方向</h3>
			<ul class="focus-list">
				<li v-for="area in profile.focusAreas" :key="area">
					<span class="bullet" aria-hidden="true">&gt;</span>
					<span>{{ area }}</span>
				</li>
			</ul>
		</section>

		<section class="about-box">
			<h3 class="box-title">常用技术栈</h3>
			<ul class="stack-tags">
				<li v-for="tech in profile.stack" :key="tech" class="retro-tag">{{ tech }}</li>
			</ul>
		</section>

		<section class="about-box">
			<h3 class="box-title">找到我 &amp; 订阅</h3>
			<div class="links">
				<a
					v-for="link in socialLinks"
					:key="link.name"
					class="retro-btn"
					:href="link.href"
					target="_blank"
					rel="noopener noreferrer"
				>
					{{ link.name }} ↗
				</a>
				<a
					class="retro-btn"
					:href="rssHref"
					target="_blank"
					rel="noopener noreferrer"
				>
					RSS 订阅 ↗
				</a>
			</div>
		</section>

		<p class="about-copyright">
			&copy; {{ currentYear }} {{ siteTitle }} · Vite + Vue 3 Win98 Desktop Shell
		</p>
	</div>
</template>

<style scoped>
.about-panel {
	display: flex;
	flex-direction: column;
	gap: 0.95rem;
}

.about-heading {
	margin: 0 0 0.35rem;
	font-size: 1.32rem;
}

.about-tagline {
	margin: 0;
	color: var(--retro-text);
}

.about-box {
	padding: 0.85rem 1rem;
	background: var(--win-field);
	border: 1px solid;
	border-color: var(--win-dark) var(--win-light) var(--win-light) var(--win-dark);
	box-shadow:
		inset 1px 1px 0 var(--win-shadow),
		inset -1px -1px 0 var(--win-highlight);
}

.box-title {
	margin: 0 0 0.6rem;
	font-size: 0.96rem;
	color: var(--retro-signal);
}

.focus-list {
	list-style: none;
	margin: 0;
	padding: 0;
	display: flex;
	flex-direction: column;
	gap: 0.45rem;
	font-size: 0.92rem;
	color: var(--retro-text);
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

.stack-tags {
	display: flex;
	flex-wrap: wrap;
	gap: 0.4rem;
	list-style: none;
	margin: 0;
	padding: 0;
}

.links {
	display: flex;
	flex-wrap: wrap;
	gap: 0.55rem;
}

.about-copyright {
	margin: 0;
	font-family: var(--font-mono);
	font-size: 0.76rem;
	color: var(--retro-muted);
}
</style>
