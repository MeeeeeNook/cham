import { count, desc, sql } from 'drizzle-orm';
import { testAi, testMail } from '@/actions/admin';
import { Copy, Form, Submit } from '@/components/client';
import { Bar } from '@/components/ui';
import { db, dbUrl, images, payments } from '@/db';
import { aiKeySet, aiName } from '@/lib/ai';
import { pageAdmin } from '@/lib/auth';
import { ago, num } from '@/lib/format';
import { mailReady } from '@/lib/mail';
import { mediaReady } from '@/lib/media';
import { siteUrl } from '@/lib/passport';
import { platform } from '@/lib/settings';
export const metadata = { title: 'Kết nối dịch vụ' };
const Env = ({ names }: { names: string[] }) => <div className="stack s">{names.map((n) => <div key={n} className="between"><code className="hash">{n}</code><Copy text={n} /></div>)}</div>;
function Box({ t, on, state, children }: { t: string; on: boolean; state: string; children: React.ReactNode }) { return <section className="card stack"><div className="between"><h2>{t}</h2><span className={`tag ${on ? 'ok' : 'warn'}`}>{state}</span></div>{children}</section>; }
export default async function Page() {
  await pageAdmin();
  const own = dbUrl() !== process.env.DATABASE_URL;
  const [base, bank, size, [im], [last]] = await Promise.all([siteUrl(), platform(), db.execute<{ all: string; mine: string }>(sql`select pg_database_size(current_database()) as all, coalesce((select sum(pg_total_relation_size(c.oid)) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'cham' and c.relkind = 'r'), 0) as mine`), db.select({ n: count(), db: count(images.bytes) }).from(images), db.select().from(payments).orderBy(desc(payments.createdAt)).limit(1)]);
  const mb = (s: string) => `${num(Math.round(Number(s) / 1048576))} MB`;
  return <main className="page"><Bar title="Kết nối dịch vụ" back="/quan-tri/them" /><div className="stack l">
    <p>Khóa dán vào <a className="link" href="https://vercel.com/dashboard" target="_blank" rel="noreferrer">Vercel</a>, project cham, mục Settings, Environment Variables. Lưu xong bấm Redeploy ở bản mới nhất. Đừng gửi khóa qua tin nhắn.</p>
    <Box t="Cơ sở dữ liệu" on={own} state={own ? 'Kho riêng' : 'Đang chạy'}><p>CHẠM dùng {mb(size.rows[0].mine)}, cả kho {mb(size.rows[0].all)}.</p>{!own && <p className="muted">Muốn tách kho riêng: Vercel, project cham, Storage, tạo hoặc chọn một kho Neon, bấm Connect Project, ô <b>Connection Name</b> gõ <b>CHAM</b>, rồi Redeploy. Dữ liệu cũ tự chép sang.</p>}</Box>
    <Box t="Kho ảnh" on={mediaReady()} state={mediaReady() ? 'Cloudflare R2' : 'Trong cơ sở dữ liệu'}><p>{num(im.n)} ảnh, {num(im.db)} ảnh nằm trong cơ sở dữ liệu.</p></Box>
    <Box t="AI dịch và nhận diện" on={aiKeySet()} state={aiName() ?? 'Chưa có khóa'}><p>Dùng Claude. Chọn một trong hai cách:</p><ol className="steps"><li><span>Vào kho Neon của CHẠM, mục AI Gateway, nạp tối thiểu 5 đô. Không cần dán gì thêm.</span></li><li><span>Hoặc lấy khóa ở <a className="link" href="https://platform.claude.com" target="_blank" rel="noreferrer">Claude Console</a> rồi dán vào biến dưới đây. Tiền tính riêng với gói Claude dùng để chat.</span></li></ol><p className="muted">Muốn dùng Gemini thì lấy khóa ở <a className="link" href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">Google AI Studio</a>.</p><Env names={['ANTHROPIC_API_KEY', 'GEMINI_API_KEY']} /><Form action={testAi}><Submit className="btn alt" busy="Đang hỏi AI…">Thử AI</Submit></Form></Box>
    <Box t="SePay" on={Boolean(process.env.SEPAY_API_KEY)} state={process.env.SEPAY_API_KEY ? 'Có khóa' : 'Chưa nối'}><p>Tiền gói vào tài khoản CHẠM thì gói tự bật. Tạo webhook trong SePay, kiểu chứng thực <b>API Key</b>, sự kiện tiền vào, gửi tới:</p><div className="between"><code className="hash">{base}/api/sepay</code><Copy text={`${base}/api/sepay`} /></div><p>Tự đặt một chuỗi dài làm khóa, dán giống nhau ở SePay và ở biến:</p><Env names={['SEPAY_API_KEY']} />{!bank.bankAccount && <p className="msg warn">Chưa có tài khoản thu tiền gói. Thêm ở mục Cài đặt.</p>}<p className="small muted">{last ? `Giao dịch gần nhất ${ago(last.createdAt)}.` : 'Chưa nhận giao dịch nào.'} Tiền khách mua hàng vào thẳng tài khoản cơ sở nên không đi qua SePay của CHẠM.</p></Box>
    <Box t="Email" on={mailReady()} state={mailReady() ? 'Đã bật' : 'Chưa bật'}><p>Dùng <a className="link" href="https://resend.com" target="_blank" rel="noreferrer">Resend</a> để gửi link đặt lại mật khẩu. Cần một tên miền riêng đã xác minh.</p><Env names={['RESEND_API_KEY', 'EMAIL_FROM']} /><p className="small muted">EMAIL_FROM viết dạng: CHẠM &lt;xinchao@tenmien.vn&gt;</p>{mailReady() && <Form action={testMail}><Submit className="btn alt">Gửi thử cho tôi</Submit></Form>}</Box>
    <Box t="Chip NFC" on state="Có sẵn"><p>Không cần dịch vụ ngoài. Máy chủ CHẠM tự kiểm tra chữ ký của chip.</p><p className="muted">Có thẻ NFC thường ở nhà thì vào một hộ chiếu trong khu cơ sở, bấm Ghi vào thẻ NFC thường để thử.</p></Box></div></main>;
}
