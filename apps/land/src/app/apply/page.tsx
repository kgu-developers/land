import { redirect } from 'next/navigation';

import { applyUrl } from '../../lib/site';

export default function ApplyPage() {
  redirect(applyUrl);
}
