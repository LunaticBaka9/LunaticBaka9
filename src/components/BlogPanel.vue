<!--
  模块用途：
    `~/blog` 博客与折腾日志大窗口内部面板组件（老派 BBS 版块与帖子阅读楼层风格）。
    顶部带 BBS 版块公告条，内部包含主题列表与帖文阅读子视图，切换均在窗口内完成。

  使用方法：
    <BlogPanel
      :posts="content.posts"
      :categories="content.categories"
      :selected-post-id="activeBlogPostId"
      @select-post="selectBlogPost"
      @scroll-top="scrollBlogToTop"
    />
-->
<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { getAdjacentPosts, type CategorySummary } from "../utils/blogService";
import type { LoadedBlogPost } from "../utils/contentLoader";
import { createBlogPostShareUrl } from "../utils/desktopHashRoute";
import { withBase } from "../utils/paths";
import FilterBar, { type FilterablePost } from "./FilterBar.vue";
import SharePostButton from "./SharePostButton.vue";

const props = defineProps<{
    posts: readonly LoadedBlogPost[];
    categories: readonly CategorySummary[];
    selectedPostId: string | null;
}>();

const emit = defineEmits<{
    "select-post": [postId: string | null];
    "scroll-top": [];
}>();

const rootEl = ref<HTMLElement | null>(null);
const lightboxEl = ref<HTMLElement | null>(null);
const lightboxSrc = ref<string | null>(null);
const lightboxAlt = ref("");

const imageLayoutModifiers = new Set(["sm", "left", "right", "frame", "full", "pair", "row"]);

const filterablePosts = computed<FilterablePost[]>(() =>
    props.posts.map((post) => ({
        id: post.id,
        title: post.data.title,
        description: post.data.description,
        dateLabel: post.dateLabel,
        category: post.category,
        categoryHref: withBase(`#/blog/category/${post.categorySlug}`),
        tags: post.tags,
        readingTimeLabel: post.readingTimeLabel,
        href: withBase(`#/blog/${post.id}`),
    })),
);

const activePost = computed<LoadedBlogPost | null>(() => {
    if (!props.selectedPostId) return null;
    return props.posts.find((p) => p.id === props.selectedPostId) ?? null;
});

// 根据当前站点地址生成完整链接，保留 GitHub Pages 子路径，但不复用可能滞后的旧 hash。
const activePostShareUrl = computed(() => {
    if (!activePost.value) return "";
    return createBlogPostShareUrl(window.location, activePost.value.id);
});

const adjacent = computed(() => {
    if (!activePost.value) return { prev: null, next: null };
    return getAdjacentPosts(props.posts, activePost.value.id);
});

function openPost(postId: string) {
    emit("select-post", postId);
}

function handleFilterBarOpenPost(event: Event) {
    const detail = (event as CustomEvent<{ postId?: string }>).detail;
    if (detail?.postId) {
        openPost(detail.postId);
    }
}

function parseImageAlt(rawAlt: string): {
    caption: string;
    modifiers: Set<string>;
} {
    const parts = rawAlt.split("|");
    const caption = parts.shift()?.trim() ?? "";
    const modifiers = new Set<string>();

    for (const part of parts) {
        for (const modifier of part.trim().toLowerCase().split(/\s+/)) {
            if (imageLayoutModifiers.has(modifier)) modifiers.add(modifier);
        }
    }

    return { caption, modifiers };
}

function enhanceMarkdownImages() {
    const prose = rootEl.value?.querySelector<HTMLElement>(".reader-prose");
    if (!prose) return;

    const images = prose.querySelectorAll<HTMLImageElement>("img:not([data-markdown-image-enhanced])");

    for (const image of images) {
        image.dataset.markdownImageEnhanced = "true";
        image.classList.add("markdown-image");

        const { caption, modifiers } = parseImageAlt(image.alt);
        image.alt = caption;

        const figure = document.createElement("figure");
        figure.classList.add("markdown-image-figure");
        if (modifiers.has("pair") || modifiers.has("row")) {
            figure.dataset.markdownImagePair = "true";
        }
        if (modifiers.has("sm")) figure.classList.add("markdown-image-figure--sm");
        if (modifiers.has("frame")) figure.classList.add("markdown-image-figure--frame");
        if (modifiers.has("full")) {
            figure.classList.add("markdown-image-figure--full");
        } else if (modifiers.has("left")) {
            figure.classList.add("markdown-image-figure--left");
        } else if (modifiers.has("right")) {
            figure.classList.add("markdown-image-figure--right");
        }

        const parent = image.parentElement;
        const isImageOnlyParagraph =
            parent?.tagName === "P" &&
            Array.from(parent.childNodes).every(
                (node) => node === image || (node.nodeType === Node.TEXT_NODE && !node.textContent?.trim()),
            );

        if (isImageOnlyParagraph && parent) {
            parent.replaceWith(figure);
        } else {
            image.replaceWith(figure);
        }
        figure.append(image);

        if (caption) {
            const captionElement = document.createElement("figcaption");
            captionElement.className = "markdown-image-caption";
            captionElement.textContent = caption;
            figure.append(captionElement);
        }
    }

    groupPairImages(prose);
}

function getNextSignificantSibling(element: Element): Element | null {
    let sibling = element.nextSibling;
    while (sibling) {
        if (sibling.nodeType === Node.TEXT_NODE && !sibling.textContent?.trim()) {
            sibling = sibling.nextSibling;
            continue;
        }
        if (sibling.nodeType === Node.COMMENT_NODE) {
            sibling = sibling.nextSibling;
            continue;
        }
        return sibling instanceof Element ? sibling : null;
    }
    return null;
}

function groupPairImages(prose: HTMLElement) {
    const pairFigures = Array.from(
        prose.querySelectorAll<HTMLElement>('figure[data-markdown-image-pair="true"]'),
    );

    for (const figure of pairFigures) {
        if (figure.parentElement?.classList.contains("md-img-row")) continue;

        const nextFigure = getNextSignificantSibling(figure);
        if (!nextFigure?.matches('figure[data-markdown-image-pair="true"]')) continue;

        const row = document.createElement("div");
        row.className = "md-img-row";
        figure.replaceWith(row);
        row.append(figure, nextFigure);

        for (const pairFigure of [figure, nextFigure]) {
            const card = document.createElement("div");
            card.className = "md-img-card";
            const caption = pairFigure.querySelector<HTMLElement>(
                ":scope > .markdown-image-caption",
            );

            pairFigure.replaceWith(card);
            card.append(pairFigure);
            if (caption) card.append(caption);
        }
    }
}

function openLightbox(image: HTMLImageElement) {
    lightboxSrc.value = image.currentSrc || image.src;
    lightboxAlt.value = image.alt;
    nextTick(() => lightboxEl.value?.focus());
}

function closeLightbox() {
    lightboxSrc.value = null;
    lightboxAlt.value = "";
}

function handleReaderClick(event: MouseEvent) {
    const target = event.target;
    if (!(target instanceof Element)) return;

    const image = target.closest<HTMLImageElement>("img.markdown-image");
    if (!image || !rootEl.value?.contains(image)) return;

    event.stopPropagation();
    openLightbox(image);
}

function handleKeydown(event: KeyboardEvent) {
    if (event.key === "Escape" && lightboxSrc.value) {
        event.stopPropagation();
        closeLightbox();
    }
}

onMounted(() => {
    document.addEventListener("keydown", handleKeydown);
});

onBeforeUnmount(() => {
    document.removeEventListener("keydown", handleKeydown);
});

watch(
    () => props.selectedPostId,
    async () => {
        await nextTick();
        emit("scroll-top");
    },
);

watch(
    () => activePost.value?.html,
    async () => {
        await nextTick();
        enhanceMarkdownImages();
    },
    { immediate: true },
);
</script>

<template>
    <div ref="rootEl" class="blog-explorer" @blog:open-post="handleFilterBarOpenPost">
        <div v-if="!activePost" class="blog-list-view">
            <div class="bbs-notice-bar" role="status">
                <div>
                    <span class="bbs-notice-tag">版块公告</span>
                    <span>当前版块：<strong>技术日志讨论区</strong> · 点击主题直接在窗内阅读</span>
                </div>
                <span class="bbs-notice-meta"> 主题: {{ posts.length }} · 分类: {{ categories.length }} </span>
            </div>

            <FilterBar :posts="filterablePosts" :categories="[...categories]" :in-window="true" />
        </div>

        <div v-else class="blog-reader-view">
            <div class="reader-toolbar">
                <button type="button" class="retro-btn bbs-btn-sm reader-back-btn" @click="emit('select-post', null)">
                    ← 返回主题列表
                </button>
                <span class="reader-indicator" :title="`~/blog/${activePost.id}.md`">
                    ~/blog/{{ activePost.id }}.md
                </span>
                <SharePostButton :share-url="activePostShareUrl" />
            </div>

            <article class="bbs-board reader-article">
                <header class="bbs-cat-banner reader-cat-banner">
                    <div class="bbs-cat-left">
                        <h1 class="bbs-cat-title reader-cat-title">■ 主题：{{ activePost.data.title }}</h1>
                    </div>
                    <span class="bbs-cat-count reader-cat-count">#1 楼主</span>
                </header>

                <div class="reader-post-bar">
                    <span>作者：<strong>LunaticBaka9</strong></span>
                    <span>发表于：{{ activePost.dateLabel }}</span>
                    <span class="retro-tag retro-tag--accent">#{{ activePost.category }}</span>
                    <span>{{ activePost.wordCount }} 字 · {{ activePost.readingTimeLabel }}</span>
                </div>

                <div class="reader-body-wrap">
                    <p class="reader-desc">{{ activePost.data.description }}</p>

                    <ul v-if="activePost.tags.length > 0" class="bbs-chips reader-tags">
                        <li v-for="tag in activePost.tags" :key="tag" class="bbs-chip">
                            {{ tag }}
                        </li>
                    </ul>

                    <div v-if="activePost.heroImageSrc" class="reader-hero">
                        <img :src="activePost.heroImageSrc" :alt="activePost.data.title" />
                    </div>

                    <div class="retro-prose reader-prose" v-html="activePost.html" @click="handleReaderClick" />
                </div>

                <footer class="reader-footer">
                    <button
                        v-if="adjacent.prev"
                        type="button"
                        class="retro-btn bbs-btn-sm reader-adj-btn"
                        :title="adjacent.prev.data.title"
                        @click="openPost(adjacent.prev.id)">
                        ← 上一帖：{{ adjacent.prev.data.title }}
                    </button>
                    <span v-else class="reader-end">← 已是最新一帖</span>

                    <button
                        v-if="adjacent.next"
                        type="button"
                        class="retro-btn bbs-btn-sm reader-adj-btn"
                        :title="adjacent.next.data.title"
                        @click="openPost(adjacent.next.id)">
                        下一帖：{{ adjacent.next.data.title }} →
                    </button>
                    <span v-else class="reader-end">已是更早的终点 →</span>
                </footer>
            </article>
        </div>
    </div>

    <Teleport to="body">
        <div
            v-if="lightboxSrc"
            ref="lightboxEl"
            class="image-lightbox"
            role="dialog"
            aria-modal="true"
            aria-label="图片预览"
            tabindex="-1"
            @click.self="closeLightbox">
            <button type="button" class="image-lightbox-close" aria-label="关闭图片预览" @click="closeLightbox">
                ×
            </button>
            <img :src="lightboxSrc" :alt="lightboxAlt" />
        </div>
    </Teleport>
</template>

<style scoped>
.blog-explorer {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    min-width: 0;
    max-width: 100%;
}

.blog-list-view {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    min-width: 0;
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
    flex-wrap: nowrap;
    min-width: 0;
    margin-bottom: 0.75rem;
}

.reader-back-btn {
    flex-shrink: 0;
}

.reader-indicator {
    flex: 1 1 auto;
    min-width: 0;
    text-align: right;
    font-family: var(--font-mono);
    font-size: 0.75rem;
    color: var(--retro-muted);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.reader-cat-banner {
    flex-wrap: nowrap;
    align-items: flex-start;
    gap: 0.75rem;
    padding: 0.62rem 0.85rem;
}

.reader-cat-title {
    font-size: clamp(1.125rem, 1.8vw, 1.375rem);
    font-weight: 700;
    line-height: 1.38;
    letter-spacing: 0;
    padding: 0.08rem 0;
    white-space: normal;
    overflow-wrap: break-word;
    word-break: break-word;
}

.reader-cat-count {
    margin-top: 0.16rem;
    white-space: nowrap;
}

.reader-post-bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.45rem 0.9rem;
    padding: 0.42rem 0.75rem;
    background: var(--bbs-subhead-bg);
    border-bottom: 1px solid var(--bbs-grid-line);
    font-family: var(--font-mono);
    font-size: 0.75rem;
    color: var(--retro-text);
}

.reader-body-wrap {
    padding: 0.9rem 1rem;
    background: var(--win-field);
    min-width: 0;
}

.reader-desc {
    margin: 0 0 0.6rem;
    padding: 0.45rem 0.65rem;
    background: var(--bbs-notice-bg);
    border-left: 3px solid var(--retro-accent);
    color: var(--retro-text);
    font-size: 0.9rem;
}

.reader-tags {
    margin-bottom: 0.8rem;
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
    font-size: 0.96rem;
}

.image-lightbox {
    position: fixed;
    inset: 0;
    z-index: 2000;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 1.25rem;
    background: rgb(0 0 0 / 82%);
    cursor: zoom-out;
}

.image-lightbox img {
    max-width: calc(100vw - 2.5rem);
    max-height: calc(100vh - 2.5rem);
    object-fit: contain;
    border: 2px solid;
    border-color: var(--win-light) var(--win-dark) var(--win-dark) var(--win-light);
    box-shadow:
        inset 1px 1px 0 var(--win-shadow),
        inset -1px -1px 0 var(--win-highlight),
        0 0 0 3px rgb(0 0 0 / 55%);
    cursor: default;
}

.image-lightbox-close {
    position: absolute;
    top: 0.75rem;
    right: 0.75rem;
    width: 2rem;
    height: 2rem;
    padding: 0;
    border: 2px solid;
    border-color: var(--win-light) var(--win-dark) var(--win-dark) var(--win-light);
    background: var(--win-face);
    color: var(--retro-text);
    font-family: var(--font-mono);
    font-size: 1.15rem;
    line-height: 1;
    cursor: pointer;
}

.reader-prose :deep(h2) {
    font-size: clamp(1.02rem, 1.3vw, 1.125rem);
    line-height: 1.35;
    margin-top: 1.75rem;
}

.reader-prose :deep(h3) {
    font-size: 1rem;
    line-height: 1.35;
    margin-top: 1.4rem;
}

.reader-footer {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 0.65rem;
    padding: 0.65rem 0.85rem;
    background: var(--win-face);
    border-top: 1px solid var(--bbs-grid-line);
}

.reader-adj-btn {
    display: block;
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.reader-end {
    font-family: var(--font-mono);
    font-size: 0.78rem;
    color: var(--retro-muted);
}

@media (max-width: 560px) {
    .reader-body-wrap {
        padding: 0.75rem 0.65rem;
    }
}
</style>
