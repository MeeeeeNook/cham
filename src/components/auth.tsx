import Link from 'next/link';
import type { ReactNode } from 'react';
import '../app/site.css';
import { Seal, Weave } from './icon';
import { LangMenu } from './site-nav';
export const Auth = ({ title, text, children, foot }: { title: string; text?: string; children: ReactNode; foot?: ReactNode }) => <main className="auth"><div className="cover"><Weave id="bia" /><div className="between"><Link href="/" className="logo"><Seal s={44} />CHẠM</Link><LangMenu /></div><div><h1>{title}</h1>{text && <p>{text}</p>}</div></div>{children}{foot && <div style={{ textAlign: 'center' }} className="stack s">{foot}</div>}</main>;
