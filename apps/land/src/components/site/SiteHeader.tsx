'use client';

import { Button, IconButton, TopNav, TopNavItem } from '@aics/design-system';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

import * as styles from './SiteHeader.css';
import { applyUrl, teamGithub, teamName } from '../../lib/site';

export default function SiteHeader() {
  const pathname = usePathname();
  return (
    <header className={styles.header}>
      <TopNav
        label='주 메뉴'
        className={styles.navigation}
        heading={
          <Link
            href='/blog'
            aria-label={`${teamName} 블로그`}
            className={styles.brand}
          >
            <Image
              src='/images/logo-placeholder.svg'
              width={32}
              height={32}
              alt=''
            />
          </Link>
        }
        centerContent={
          <TopNavItem
            as={Link}
            href='/blog'
            label='Blog'
            isSelected={pathname === '/blog' || pathname.startsWith('/blog/')}
          />
        }
        endContent={
          <div className={styles.actions}>
            <IconButton
              label='GitHub'
              variant='ghost'
              size='sm'
              icon={
                <Image src='/icons/code.svg' alt='' width={16} height={16} />
              }
              href={teamGithub}
            />
            <Button
              label='Apply'
              variant='primary'
              size='sm'
              href={applyUrl}
              className={styles.apply}
            />
          </div>
        }
      />
    </header>
  );
}
