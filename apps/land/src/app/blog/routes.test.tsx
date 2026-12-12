import { render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import BlogPage, {
  generateMetadata as generateBlogMetadata,
} from './(index)/page';
import BlogPostPage, { generateMetadata } from './[number]/page';
import SiteProvider from '../../components/site/SiteProvider';
import { discussionFixture } from '../../lib/blog/fixtures';
import { discussionToPost } from '../../lib/blog/model';

const { getBlogPosts, refresh } = vi.hoisted(() => ({
  getBlogPosts: vi.fn(),
  refresh: vi.fn(),
}));

vi.mock('../../lib/blog/github', () => ({ getBlogPosts }));
vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND');
  },
  useRouter: () => ({ refresh }),
}));

const params = Promise.resolve({ number: '337' });
const searchParams = Promise.resolve({});

afterEach(() => {
  getBlogPosts.mockReset();
  refresh.mockReset();
});

describe('blog route states', () => {
  it.each([
    ['unconfigured', '첫 이야기를 준비하고 있습니다'],
    ['error', '글을 불러오지 못했습니다'],
  ] as const)('renders the /blog %s state', async (status, heading) => {
    getBlogPosts.mockResolvedValue({ status, posts: [] });
    expect(await generateBlogMetadata()).toMatchObject({
      robots: { index: false, follow: false },
    });
    render(<SiteProvider>{await BlogPage({ searchParams })}</SiteProvider>);
    expect(screen.getByRole('heading', { name: heading })).toBeInTheDocument();
    if (status === 'error')
      expect(
        screen.getByRole('button', { name: '다시 불러오기' }),
      ).toBeInTheDocument();
  });

  it.each([
    ['unconfigured', '블로그를 준비하고 있습니다'],
    ['error', '글을 불러오지 못했습니다'],
  ] as const)(
    'keeps the /blog/[number] %s route friendly and noindex',
    async (status, heading) => {
      getBlogPosts.mockResolvedValue({ status, posts: [] });
      expect(await generateMetadata({ params })).toMatchObject({
        robots: { index: false, follow: false },
      });
      render(<SiteProvider>{await BlogPostPage({ params })}</SiteProvider>);
      expect(
        screen.getByRole('heading', { name: heading }),
      ).toBeInTheDocument();
      if (status === 'error')
        expect(
          screen.getByRole('button', { name: '다시 불러오기' }),
        ).toBeInTheDocument();
    },
  );

  it('uses the raster fallback in ready metadata and preserves ready rendering', async () => {
    const post = discussionToPost(discussionFixture)!;
    getBlogPosts.mockResolvedValue({ status: 'ready', posts: [post] });
    expect(await generateMetadata({ params })).toMatchObject({
      openGraph: {
        type: 'article',
        images: [
          {
            url: '/images/blog-cover-og.png',
            alt: 'kgu developers 블로그 기본 커버',
          },
        ],
      },
    });
    render(<SiteProvider>{await BlogPostPage({ params })}</SiteProvider>);
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: '함께 만드는 첫 번째 페이지',
      }),
    ).toBeInTheDocument();
  });

  it('uses 404 only when a ready result has no matching post', async () => {
    getBlogPosts.mockResolvedValue({ status: 'ready', posts: [] });
    await expect(BlogPostPage({ params })).rejects.toThrow('NEXT_NOT_FOUND');
  });
});

it('retains Organization structured data on the blog index', async () => {
  getBlogPosts.mockResolvedValue({ status: 'ready', posts: [] });
  const { container } = render(
    <SiteProvider>{await BlogPage({ searchParams })}</SiteProvider>,
  );
  expect(
    JSON.parse(
      container.querySelector('script[type="application/ld+json"]')
        ?.textContent || '{}',
    ),
  ).toMatchObject({ '@type': 'Organization', name: 'kgu developers' });
});

describe('server role filters', () => {
  const base = discussionToPost(discussionFixture)!;
  const posts = [
    ...Array.from({ length: 8 }, (_, i) => ({
      ...base,
      number: i + 1,
      title: `FE post ${i + 1}`,
      roles: ['FE', 'BE'] as ('FE' | 'BE')[],
    })),
    {
      ...base,
      number: 9,
      title: 'BE news',
      type: '소식' as const,
      roles: ['BE'] as ('FE' | 'BE')[],
    },
    { ...base, number: 10, title: 'Legacy post', roles: [] },
  ];
  it('ANDs filters before pagination, carries both, resets only the page, and counts within role', async () => {
    getBlogPosts.mockResolvedValue({ status: 'ready', posts });
    render(
      <SiteProvider>
        {await BlogPage({
          searchParams: Promise.resolve({
            type: '개발',
            role: 'FE',
            page: '2',
          }),
        })}
      </SiteProvider>,
    );
    expect(
      screen.getByRole('heading', { name: 'FE post 7' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'Legacy post' }),
    ).not.toBeInTheDocument();
    const group = screen.getByRole('navigation', { name: '팀 필터' });
    const roles = within(group);
    expect(group).toHaveTextContent(/^FEBE$/);
    expect(roles.getAllByRole('link')).toHaveLength(2);
    expect(roles.getByRole('link', { name: 'FE' })).toHaveAttribute(
      'aria-current',
      'true',
    );
    expect(roles.getByRole('link', { name: 'BE' })).toHaveAttribute(
      'href',
      '/blog?type=%EA%B0%9C%EB%B0%9C&role=BE',
    );
    const types = within(
      screen.getByRole('navigation', { name: '글 유형 필터' }),
    );
    expect(types.getByRole('link', { name: '소식 (0)' })).toHaveAttribute(
      'href',
      '/blog?type=%EC%86%8C%EC%8B%9D&role=FE',
    );
    expect(types.getByRole('link', { name: '전체 (8)' })).toHaveAttribute(
      'href',
      '/blog?role=FE',
    );
    expect(screen.getByRole('link', { name: '← 이전' })).toHaveAttribute(
      'href',
      '/blog?type=%EA%B0%9C%EB%B0%9C&role=FE',
    );
  });
  it.each(['invalid', ['FE', 'BE']])(
    'ignores invalid or repeated role %s',
    async role => {
      getBlogPosts.mockResolvedValue({ status: 'ready', posts });
      render(
        <SiteProvider>
          {await BlogPage({
            searchParams: Promise.resolve({ role, page: '2' }),
          })}
        </SiteProvider>,
      );
      expect(
        screen.getByRole('heading', { name: 'Legacy post' }),
      ).toBeInTheDocument();
      expect(
        within(screen.getByRole('navigation', { name: '팀 필터' })).queryByRole(
          'link',
          { current: 'true' },
        ),
      ).not.toBeInTheDocument();
    },
  );
  it('offers visible filters and useful guidance on no matches', async () => {
    getBlogPosts.mockResolvedValue({ status: 'ready', posts });
    render(
      <SiteProvider>
        {await BlogPage({
          searchParams: Promise.resolve({ type: '소식', role: 'FE' }),
        })}
      </SiteProvider>,
    );
    expect(
      screen.getByText('글 유형이나 팀 필터를 변경해 보세요.'),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('navigation', { name: '팀 필터' }),
    ).toBeInTheDocument();
  });
  it('renders role badges in shared card and detail metadata', async () => {
    const post = { ...base, roles: ['FE', 'BE'] as ('FE' | 'BE')[] };
    getBlogPosts.mockResolvedValue({ status: 'ready', posts: [post] });
    const index = render(
      <SiteProvider>{await BlogPage({ searchParams })}</SiteProvider>,
    );
    expect(index.container.querySelectorAll('.astryx-badge')).toHaveLength(2);
    index.unmount();
    const detail = render(
      <SiteProvider>{await BlogPostPage({ params })}</SiteProvider>,
    );
    expect(
      detail.container.querySelectorAll('header .astryx-badge'),
    ).toHaveLength(2);
    expect(screen.getByText('FE')).toBeInTheDocument();
    expect(screen.getByText('BE')).toBeInTheDocument();
  });
});

it('carries category and role on the next page and clears role independently', async () => {
  const post = discussionToPost(discussionFixture)!;
  getBlogPosts.mockResolvedValue({
    status: 'ready',
    posts: Array.from({ length: 7 }, (_, i) => ({
      ...post,
      number: i + 1,
      roles: ['FE'],
    })),
  });
  render(
    <SiteProvider>
      {await BlogPage({
        searchParams: Promise.resolve({ type: '개발', role: 'FE' }),
      })}
    </SiteProvider>,
  );
  expect(screen.getByRole('link', { name: '다음 →' })).toHaveAttribute(
    'href',
    '/blog?type=%EA%B0%9C%EB%B0%9C&role=FE&page=2',
  );
  expect(
    within(screen.getByRole('navigation', { name: '팀 필터' })).getByRole(
      'link',
      { name: 'FE' },
    ),
  ).toHaveAttribute('href', '/blog?type=%EA%B0%9C%EB%B0%9C');
});
