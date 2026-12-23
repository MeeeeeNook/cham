import Link from 'next/link';
import { PagerText } from './pager-text';
export const Pager = ({ page, more, href }: { page: number; more: boolean; href: (p: number) => string }) => (page > 1 || more ? (
  <div className="btns">{page > 1 && <Link className="btn alt" href={href(page - 1)}><PagerText next={false} /></Link>}{more && <Link className="btn alt" href={href(page + 1)}><PagerText next /></Link>}</div>
) : null);
