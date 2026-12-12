import { expect, test } from '@playwright/test';

test('blog release header links to GitHub and Apply without placeholder controls', async ({
  page,
}) => {
  await page.goto('/blog');
  const header = page.getByRole('navigation', { name: '주 메뉴' });
  await expect(header.getByRole('link', { name: 'GitHub' })).toHaveAttribute(
    'href',
    'https://github.com/kgu-developers',
  );
  await expect(header.getByRole('button')).toHaveCount(0);
  await expect(
    header.getByRole('link', { name: 'Apply', exact: true }),
  ).toHaveAttribute('href', 'https://forms.gle/M1bY16WLQYtC2Hdo6');
  await expect(header.locator('a[href="/"], a[href="/apply"]')).toHaveCount(0);
  await expect(
    page.locator('footer').locator('a[href="/"], a[href="/apply"]'),
  ).toHaveCount(0);
});
test('the KD logo in the header loads and links to the blog', async ({
  page,
}) => {
  await page.goto('/blog');
  const brand = page.locator('header').getByRole('link', {
    name: 'kgu developers 블로그',
  });
  await expect(brand).toHaveAttribute('href', '/blog');
  const logo = brand.locator('img');
  await expect(logo).toHaveAttribute('src', '/images/kd-logo.svg');
  expect(
    await logo.evaluate(async image => {
      if (!(image instanceof HTMLImageElement)) return false;
      await image.decode();
      return image.naturalWidth > 0;
    }),
  ).toBe(true);
});

test('the Apply link keeps a readable primary button label at rest and on hover', async ({
  page,
}) => {
  await page.goto('/blog');
  const apply = page.getByRole('link', { name: 'Apply', exact: true });
  await expect(apply).toHaveCSS('color', 'rgb(255, 255, 255)');
  await apply.hover();
  await expect(apply).toHaveCSS('color', 'rgb(255, 255, 255)');
});

test('legacy entry routes temporarily redirect', async ({ request }) => {
  for (const [path, destination] of [
    ['/', '/blog'],
    ['/apply', 'https://forms.gle/M1bY16WLQYtC2Hdo6'],
  ]) {
    const response = await request.get(path, { maxRedirects: 0 });
    expect(response.status()).toBe(307);
    expect(response.headers().location).toBe(destination);
  }
});
