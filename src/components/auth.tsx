import Link from 'next/link';
import type { ReactNode } from 'react';
import { Seal } from './icon';
export const Auth = ({ title, text, children, foot }: { title: string; text?: string; children: ReactNode; foot?: ReactNode }) => <main className="auth"><Link href="/kham-pha" className="logo"><Seal s={44} />CHẠM</Link><div className="stack s"><h1>{title}</h1>{text && <p className="muted">{text}</p>}</div>{children}{foot && <div style={{ textAlign: 'center' }} className="stack s">{foot}</div>}</main>;
