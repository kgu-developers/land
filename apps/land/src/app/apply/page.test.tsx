import { expect, it, vi } from 'vitest';

import ApplyPage from './page';
import Home from '../page';
vi.mock('next/navigation', () => ({
  redirect: (url: string) => {
    throw new Error(url);
  },
}));
it('redirects legacy entry routes', () => {
  expect(() => ApplyPage()).toThrow('https://forms.gle/M1bY16WLQYtC2Hdo6');
  expect(() => Home()).toThrow('/blog');
});
