import Link from 'next/link';
import { Auth } from '@/components/auth';
export default function NotFound() { return <Auth title="Không có trang này" text="Đường dẫn sai, hoặc bạn không có quyền xem."><Link className="btn" href="/kham-pha">Về trang chính</Link><Link className="btn alt" href="/quet">Quét tem</Link></Auth>; }
