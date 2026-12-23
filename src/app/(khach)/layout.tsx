import '../site.css';
import type { ReactNode } from 'react';
import { Site } from '@/components/site';
export default function Layout({ children }: { children: ReactNode }) { return <Site>{children}</Site>; }
