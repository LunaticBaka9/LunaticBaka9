/**
 * 模块用途：
 *   桌面 Hash 路由的纯编解码模块。负责在窗口/文章状态与 `#/blog/<slug>` 等地址之间转换，
 *   并基于调用方传入的当前地址生成保留 GitHub Pages 子路径的文章分享 URL。
 *   不读取或修改浏览器地址，也不持有窗口状态。
 *
 * 使用方法：
 *   const route = parseDesktopHash(location.hash, (id) => posts.some((post) => post.id === id));
 *   const hash = createDesktopHash({ windowId: 'win-blog', postId: 'first-post' });
 *   const url = createBlogPostShareUrl(window.location, 'first-post');
 */

const WINDOW_PATHS: Readonly<Record<string, string>> = {
	'win-whoami': 'home',
	'win-projects': 'projects',
	'win-blog': 'blog',
	'win-timeline': 'timeline',
	'win-about': 'about',
};

const WINDOW_IDS_BY_PATH = new Map(
	Object.entries(WINDOW_PATHS).map(([windowId, path]) => [path, windowId]),
);

export interface DesktopRoute {
	windowId: string;
	/** 仅博客文章路由携带 slug；普通窗口路由为 null。 */
	postId: string | null;
}

export interface ShareUrlLocation {
	origin: string;
	pathname: string;
	search: string;
}

/** 解析新旧两种 Hash；无效文章 slug 或未知窗口一律返回 null。 */
export function parseDesktopHash(
	hash: string,
	hasBlogPost: (postId: string) => boolean,
): DesktopRoute | null {
	const path = hash.replace(/^#/, '').replace(/^\//, '');
	const windowId = WINDOW_IDS_BY_PATH.get(path);
	if (windowId) return { windowId, postId: null };

	if (!path.startsWith('blog/')) return null;
	const encodedPostId = path.slice('blog/'.length);
	if (!encodedPostId || encodedPostId.includes('/')) return null;

	try {
		const postId = decodeURIComponent(encodedPostId);
		if (!postId || postId.includes('/') || postId.includes('\\') || !hasBlogPost(postId)) {
			return null;
		}
		return { windowId: 'win-blog', postId };
	} catch {
		return null;
	}
}

/** 生成规范 Hash；未知窗口或“非博客窗口 + 文章”组合不生成地址。 */
export function createDesktopHash(route: DesktopRoute): string | null {
	const path = WINDOW_PATHS[route.windowId];
	if (!path) return null;
	if (route.postId !== null) {
		if (
			route.windowId !== 'win-blog' ||
			!route.postId ||
			route.postId.includes('/') ||
			route.postId.includes('\\')
		) {
			return null;
		}
		return `#/blog/${encodeURIComponent(route.postId)}`;
	}
	return `#/${path}`;
}

/** 保留当前站点的 origin、部署子路径和查询参数，仅替换文章 Hash。 */
export function createBlogPostShareUrl(location: ShareUrlLocation, postId: string): string {
	const hash = createDesktopHash({ windowId: 'win-blog', postId });
	if (!hash) throw new Error('无效的博客文章 slug');
	return `${location.origin}${location.pathname}${location.search}${hash}`;
}
