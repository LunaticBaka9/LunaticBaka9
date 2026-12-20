/**
 * 模块用途：
 *   基于 Vite `import.meta.glob` 的内容集合与静态配图加载器。
 *   统一读取 `src/content/blog/*.md`、`src/content/projects/*.md` 与 `src/assets/*`，
 *   结合纯解析器与业务服务输出强类型的博客文章列表、分类汇总、作品分组及时间轴数据。
 *
 * 使用方法：
 *   import { loadSiteContent } from '../utils/contentLoader';
 *   const content = loadSiteContent();
 */

import { extractCategories, resolveCategory, sortPostsByDate, toCategorySlug, type BlogPostLike, type CategorySummary } from './blogService';
import { parseFrontmatter } from './frontmatterParser';
import { createMarkdownRenderer } from './markdownRenderer';
import { withBase } from './paths';
import { groupProjectsByType, sortProjects, type ProjectEntryLike, type ProjectGroup, type ProjectType } from './projectService';
import { estimateReadingTime } from './readingTime';
import { buildTimelineGroups, type TimelineMonthGroup } from './timelineService';

export interface LoadedBlogPost extends BlogPostLike {
	dateLabel: string;
	category: string;
	categorySlug: string;
	tags: string[];
	heroImageSrc?: string;
	wordCount: number;
	readingTimeLabel: string;
	html: string;
}

export interface LoadedProject extends ProjectEntryLike {
	body: string;
}

export interface SiteContentBundle {
	posts: LoadedBlogPost[];
	categories: CategorySummary[];
	projects: LoadedProject[];
	projectGroups: ProjectGroup<LoadedProject>[];
	timelineGroups: TimelineMonthGroup[];
	totalTimelineEntries: number;
}

const rawBlogModules = import.meta.glob<string>('/src/content/blog/*.md', {
	query: '?raw',
	import: 'default',
	eager: true,
});

const rawProjectModules = import.meta.glob<string>('/src/content/projects/*.md', {
	query: '?raw',
	import: 'default',
	eager: true,
});

const assetModules = import.meta.glob<string>(
	'/src/assets/*.{png,jpg,jpeg,webp,gif,svg}',
	{
		import: 'default',
		eager: true,
	},
);

const blogAssetModules = import.meta.glob<string>(
	'../content/blog/assets/*',
	{
		eager: true,
		import: 'default',
	},
);

const blogAssetUrlByFileName: Record<string, string> = {};
for (const [filePath, url] of Object.entries(blogAssetModules)) {
	const fileName = filePath.split('/').pop() ?? filePath;
	blogAssetUrlByFileName[fileName] = url;
}

function extractFileId(filePath: string): string {
	const segments = filePath.split('/');
	const fileName = segments[segments.length - 1] ?? filePath;
	return fileName.replace(/\.(md|mdx)$/i, '');
}

function resolveAssetUrl(rawPath: string): string {
	const trimmed = rawPath.trim();
	if (!trimmed) return '';
	if (/^(https?:)?\/\//i.test(trimmed) || trimmed.startsWith('data:')) {
		return trimmed;
	}
	if (/^(?:src\/content\/blog\/)?assets\/[^/]+$/.test(trimmed)) {
		const fileName = trimmed.split('/').pop();
		if (fileName && blogAssetUrlByFileName[fileName]) {
			return blogAssetUrlByFileName[fileName];
		}
	}
	const fileName = trimmed.split('/').pop();
	if (fileName) {
		const exactKey = `/src/assets/${fileName}`;
		if (assetModules[exactKey]) {
			return assetModules[exactKey];
		}
	}
	return trimmed;
}

function toStringArray(val: unknown): string[] {
	if (Array.isArray(val)) {
		return val.map((item) => String(item));
	}
	return [];
}

function toSafeDate(val: unknown): Date {
	const parsed = new Date(String(val ?? '1970-01-01'));
	return Number.isNaN(parsed.valueOf()) ? new Date(0) : parsed;
}

function formatIsoDate(date: Date): string {
	const y = date.getFullYear();
	const m = String(date.getMonth() + 1).padStart(2, '0');
	const d = String(date.getDate()).padStart(2, '0');
	return `${y}-${m}-${d}`;
}

function normalizeProjectType(raw: unknown): ProjectType {
	if (raw === 'game-web' || raw === 'system-tool' || raw === 'experiment') {
		return raw;
	}
	return 'experiment';
}

function normalizeProjectStatus(raw: unknown): 'active' | 'wip' | 'archived' {
	if (raw === 'active' || raw === 'wip' || raw === 'archived') {
		return raw;
	}
	return 'active';
}

let cachedBundle: SiteContentBundle | null = null;

/**
 * 加载并解析站点全量博客、作品与时间轴数据（惰性缓存，多次调用零重复解析）。
 */
export function loadSiteContent(): SiteContentBundle {
	if (cachedBundle) return cachedBundle;

	const renderMarkdown = createMarkdownRenderer({
		resolveImageSrc: resolveAssetUrl,
	});

	const rawPosts: LoadedBlogPost[] = Object.entries(rawBlogModules).map(([filePath, raw]) => {
		const { data, body } = parseFrontmatter(raw);
		const id = extractFileId(filePath);
		const pubDate = toSafeDate(data.pubDate);
		const updatedDate = data.updatedDate ? toSafeDate(data.updatedDate) : undefined;
		const heroImageRaw = typeof data.heroImage === 'string' ? data.heroImage : '';
		const heroImageSrc = heroImageRaw ? resolveAssetUrl(heroImageRaw) : undefined;
		const tags = toStringArray(data.tags);
		const draft = Boolean(data.draft);

		const basePost: BlogPostLike = {
			id,
			body,
			data: {
				title: String(data.title ?? id),
				description: String(data.description ?? ''),
				pubDate,
				updatedDate,
				category: typeof data.category === 'string' ? data.category : undefined,
				tags,
				draft,
			},
		};

		const category = resolveCategory(basePost);
		const reading = estimateReadingTime(body);

		return {
			...basePost,
			dateLabel: formatIsoDate(pubDate),
			category,
			categorySlug: toCategorySlug(category),
			tags,
			heroImageSrc,
			wordCount: reading.wordCount,
			readingTimeLabel: reading.label,
			html: renderMarkdown(body),
		};
	});

	const posts = sortPostsByDate(rawPosts);
	const categories = extractCategories(posts);

	const rawProjects: LoadedProject[] = Object.entries(rawProjectModules).map(
		([filePath, raw]) => {
			const { data, body } = parseFrontmatter(raw);
			const id = extractFileId(filePath);
			return {
				id,
				body,
				data: {
					title: String(data.title ?? id),
					summary: String(data.summary ?? ''),
					type: normalizeProjectType(data.type),
					status: normalizeProjectStatus(data.status),
					stack: toStringArray(data.stack),
					featured: Boolean(data.featured),
					order: typeof data.order === 'number' ? data.order : 100,
					date: toSafeDate(data.date),
					demoUrl: typeof data.demoUrl === 'string' ? data.demoUrl : undefined,
					repoUrl: typeof data.repoUrl === 'string' ? data.repoUrl : undefined,
					notes: typeof data.notes === 'string' ? data.notes : undefined,
				},
			};
		},
	);

	const projects = sortProjects(rawProjects);
	const projectGroups = groupProjectsByType(projects);
	const timelineGroups = buildTimelineGroups({
		posts,
		projects,
		resolveUrl: withBase,
	});
	const totalTimelineEntries = timelineGroups.reduce(
		(sum, group) => sum + group.items.length,
		0,
	);

	cachedBundle = {
		posts,
		categories,
		projects,
		projectGroups,
		timelineGroups,
		totalTimelineEntries,
	};

	return cachedBundle;
}
