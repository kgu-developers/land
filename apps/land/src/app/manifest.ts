import type { MetadataRoute } from 'next';

import { description, teamLogo, teamName } from '../lib/site';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: teamName,
    short_name: 'KD',
    description,
    lang: 'ko',
    start_url: '/blog',
    display: 'standalone',
    icons: [{ src: teamLogo, sizes: 'any', type: 'image/svg+xml' }],
  };
}
