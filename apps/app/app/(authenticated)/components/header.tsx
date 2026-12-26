import type { ReactNode } from 'react';
import { PageBar } from './page-bar';

type HeaderProps = {
  pages: { title: string; url: string }[];
  page: string;
  children?: ReactNode;
};

export const Header = ({ pages, page, children }: HeaderProps) => (
  <PageBar title={page} back={pages.at(-1)}>
    {children}
  </PageBar>
);
