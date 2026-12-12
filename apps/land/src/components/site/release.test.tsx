import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import SiteFooter from './SiteFooter';
import SiteHeader from './SiteHeader';
import SiteProvider from './SiteProvider';

vi.mock('next/navigation', () => ({ usePathname: () => '/blog' }));

it('keeps blog navigation and exposes only working header links', () => {
  const { container } = render(
    <SiteProvider>
      <SiteHeader />
      <SiteFooter />
    </SiteProvider>,
  );
  expect(screen.getByRole('link', { name: 'Apply' })).toHaveAttribute(
    'href',
    'https://forms.gle/M1bY16WLQYtC2Hdo6',
  );
  expect(
    container.querySelectorAll('a[href="/"], a[href="/apply"]'),
  ).toHaveLength(0);
  expect(screen.getAllByRole('link', { name: 'Blog' })).toHaveLength(2);
  for (const name of ['검색', '테마 변경', '커뮤니티']) {
    expect(screen.queryByRole('button', { name })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name })).not.toBeInTheDocument();
  }
  expect(screen.getByRole('link', { name: 'GitHub' })).toHaveAttribute(
    'href',
    'https://github.com/kgu-developers',
  );
});
