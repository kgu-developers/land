import { describe, expect, it } from 'vitest';

import { discussionFixture } from './fixtures';
import {
  discussionToPost,
  openGraphImage,
  parseDiscussionForm,
  safeImageUrl,
  selectPosts,
} from './model';

describe('Discussion publication contract', () => {
  it('maps the GitHub form, preserves code and derives metadata', () => {
    const post = discussionToPost(discussionFixture);
    expect(post).toMatchObject({
      number: 337,
      type: '개발',
      tags: ['Next.js', '협업'],
      readingMinutes: 1,
      cover: '/images/blog-cover.svg',
    });
    expect(post?.content).toContain('```ts');
    expect(post?.content).not.toContain('### 요약');
  });
  it('excludes unpublished discussions and discussions from another category', () => {
    expect(
      discussionToPost({ ...discussionFixture, labels: { nodes: [] } }),
    ).toBeNull();
    expect(
      discussionToPost({ ...discussionFixture, category: { slug: 'general' } }),
    ).toBeNull();
  });
  it('does not mistake a heading inside a code fence for a form field', () => {
    const body = discussionFixture.body.replace(
      '### 태그',
      '```md\n### 본문\n```\n\n### 태그',
    );
    expect(parseDiscussionForm(body)?.['본문']).toMatch(/^## 공통의 기준/);
  });
  it.each([
    [
      '요약 누락',
      '공통 컴포넌트를 만들며 배운 점을 정리합니다.',
      '_No response_',
    ],
    [
      '너무 긴 요약',
      '공통 컴포넌트를 만들며 배운 점을 정리합니다.',
      '가'.repeat(241),
    ],
    ['지원하지 않는 유형', '\n개발\n', '\n기타\n'],
    ['형식 누락', '### 요약', '## 요약'],
  ])('%s 글을 제외한다', (_name, from, to) => {
    expect(
      discussionToPost({
        ...discussionFixture,
        body: discussionFixture.body.replace(from, to),
      }),
    ).toBeNull();
  });
  it('requires image descriptions for supplied covers', () => {
    const body = discussionFixture.body.replace(
      '_No response_',
      'https://example.com/cover.png',
    );
    expect(discussionToPost({ ...discussionFixture, body })).toBeNull();
    expect(
      discussionToPost({
        ...discussionFixture,
        body: body.replace('_No response_', '팀 협업 장면'),
      })?.cover,
    ).toBe('https://example.com/cover.png');
  });
  it('uses a raster Open Graph fallback without changing the UI cover', () => {
    const fallbackPost = discussionToPost(discussionFixture)!;
    expect(fallbackPost.cover).toBe('/images/blog-cover.svg');
    expect(openGraphImage(fallbackPost)).toBe('/images/blog-cover-og.png');
    expect(
      openGraphImage({
        ...fallbackPost,
        cover: 'https://example.com/cover.png',
      }),
    ).toBe('https://example.com/cover.png');
  });
  it('rejects unsafe image protocols and local path traversal', () => {
    for (const src of [
      'javascript:alert(1)',
      'data:image/svg+xml,test',
      '//example.com/x',
      '/images/../file',
      'http://example.com/x',
    ])
      expect(safeImageUrl(src)).toBeUndefined();
    expect(
      safeImageUrl('https://github.com/user-attachments/assets/abc'),
    ).toBeTruthy();
  });
  it('filters before paginating and clamps invalid page bounds', () => {
    const post = discussionToPost(discussionFixture)!;
    const posts = Array.from({ length: 15 }, (_, i) => ({
      ...post,
      number: i,
      type: i < 7 ? ('개발' as const) : ('소식' as const),
    }));
    expect(selectPosts(posts, '개발', 99)).toMatchObject({
      currentPage: 2,
      totalPages: 2,
      total: 7,
      posts: [{ number: 6 }],
    });
    expect(selectPosts(posts, '팀 이야기', 1).posts).toEqual([]);
  });
});

describe('optional team form section', () => {
  it.each([
    ['FE', ['FE']],
    ['BE', ['BE']],
    ['FE, BE', ['FE', 'BE']],
    ['FE, invalid, BE, FE, fe, BEE', ['FE', 'BE']],
    ['frontend', []],
    ['_No response_', []],
    ['', []],
  ])('maps exact tokens from %s without changing markdown', (value, roles) => {
    const body = discussionFixture.body.replace(
      '### 본문',
      `### 팀\n\n${value}\n\n### 본문`,
    );
    const post = discussionToPost({ ...discussionFixture, body });
    expect(post?.roles).toEqual(roles);
    expect(post?.tags).toEqual(['Next.js', '협업']);
    expect(post?.content).toBe(discussionToPost(discussionFixture)?.content);
  });
  it('also recognizes the earlier 직군 heading', () => {
    const body = discussionFixture.body.replace(
      '### 본문',
      '### 직군\n\nFE\n\n### 본문',
    );
    expect(discussionToPost({ ...discussionFixture, body })?.roles).toEqual([
      'FE',
    ]);
  });
  it('keeps legacy posts untagged and preserves team headings inside content and fences', () => {
    const post = discussionToPost(discussionFixture);
    expect(post?.roles).toEqual([]);
    const body =
      discussionFixture.body.replace(
        '### 태그',
        '~~~md\n### 직군\nFE\n~~~\n\n### 태그',
      ) + '\n\n### 직군\n\nBE';
    expect(discussionToPost({ ...discussionFixture, body })?.roles).toEqual([]);
    expect(discussionToPost({ ...discussionFixture, body })?.content).toContain(
      '### 직군\n\nBE',
    );
  });
  it('does not relax required field validation for tagged posts', () => {
    const body = discussionFixture.body
      .replace('### 본문', '### 직군\n\nFE\n\n### 본문')
      .replace('### 요약', '## 요약');
    expect(discussionToPost({ ...discussionFixture, body })).toBeNull();
  });
});

it('intersects category and role before slicing and includes dual roles', () => {
  const base = discussionToPost(discussionFixture)!;
  const posts = [
    { ...base, number: 1, roles: ['BE'] as ('FE' | 'BE')[] },
    { ...base, number: 2, roles: ['FE', 'BE'] as ('FE' | 'BE')[] },
    { ...base, number: 3, roles: ['FE'] as ('FE' | 'BE')[] },
    { ...base, number: 4, roles: [] },
  ];
  expect(selectPosts(posts, '개발', 2, 1, 'FE')).toMatchObject({
    total: 2,
    totalPages: 2,
    posts: [{ number: 3 }],
  });
  expect(
    selectPosts(posts, '전체', 1, 6, 'BE').posts.map(post => post.number),
  ).toEqual([1, 2]);
  expect(selectPosts(posts, '전체', 1).total).toBe(4);
});
