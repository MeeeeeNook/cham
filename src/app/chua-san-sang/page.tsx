import { Auth } from '@/components/auth';
export const metadata = { title: 'Đang chuẩn bị' };
export default function Page() { return <Auth title="CHẠM đang được chuẩn bị" text="Máy chủ chưa nối cơ sở dữ liệu. Quản trị viên cần thêm biến DATABASE_URL rồi triển khai lại."><a className="btn" href="/">Về trang giới thiệu</a></Auth>; }
