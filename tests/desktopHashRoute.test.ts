import assert from 'node:assert/strict';
import test from 'node:test';
import {
	createBlogPostShareUrl,
	createDesktopHash,
	parseDesktopHash,
} from '../src/utils/desktopHashRoute.ts';

const knownPosts = new Set(['first-post', '中文 文章']);
const hasBlogPost = (postId: string) => knownPosts.has(postId);

test('解析规范窗口与文章 Hash', () => {
	assert.deepEqual(parseDesktopHash('#/projects', hasBlogPost), {
		windowId: 'win-projects',
		postId: null,
	});
	assert.deepEqual(parseDesktopHash('#/blog/first-post', hasBlogPost), {
		windowId: 'win-blog',
		postId: 'first-post',
	});
});

test('兼容旧 Hash 并解析编码后的中文 slug', () => {
	assert.deepEqual(parseDesktopHash('#blog/first-post', hasBlogPost), {
		windowId: 'win-blog',
		postId: 'first-post',
	});
	assert.deepEqual(
		parseDesktopHash(`#/blog/${encodeURIComponent('中文 文章')}`, hasBlogPost),
		{ windowId: 'win-blog', postId: '中文 文章' },
	);
});

test('拒绝未知文章、非法编码与路径穿越形式', () => {
	for (const hash of [
		'#/blog/missing',
		'#/blog/',
		'#/blog/a/b',
		'#/blog/%E0%A4%A',
		'#/blog/%2Fetc',
		'#/unknown',
		'',
	]) {
		assert.equal(parseDesktopHash(hash, hasBlogPost), null, hash);
	}
});

test('生成规范 Hash 并保留 GitHub Pages 子路径和查询参数', () => {
	assert.equal(
		createDesktopHash({ windowId: 'win-blog', postId: '中文 文章' }),
		`#/blog/${encodeURIComponent('中文 文章')}`,
	);
	assert.equal(
		createBlogPostShareUrl(
			{
				origin: 'https://lunaticbaka9.github.io',
				pathname: '/LunaticBaka9/',
				search: '?from=share',
			},
			'first-post',
		),
		'https://lunaticbaka9.github.io/LunaticBaka9/?from=share#/blog/first-post',
	);
});

test('不生成未知窗口或跨窗口文章路由', () => {
	assert.equal(createDesktopHash({ windowId: 'missing', postId: null }), null);
	assert.equal(createDesktopHash({ windowId: 'win-about', postId: 'first-post' }), null);
	assert.equal(createDesktopHash({ windowId: 'win-blog', postId: 'a\\b' }), null);
	assert.throws(() => createBlogPostShareUrl(
		{ origin: 'https://example.com', pathname: '/', search: '' },
		'',
	));
});
