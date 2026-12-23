import Link from 'next/link';
import { notFound } from 'next/navigation';
import { desc, eq } from 'drizzle-orm';
import { addCollectionItem, deleteCollection, enableCollectionShare, removeCollectionItem, renameCollection, revokeCollectionShare } from '@/actions/collections';
import { ActButton, Copy, Field, Form, Select, Submit } from '@/components/client';
import { Bar, Empty, ProductCard } from '@/components/ui';
import styles from '@/components/collections.module.css';
import { db, favorites } from '@/db';
import { pageUser } from '@/lib/auth';
import { collectionItemIds, collectionPieces, ownedCollection } from '@/lib/collection-view';
import { collectionSharePath, collectionPath, MAX_COLLECTION_NAME } from '@/lib/collections';
import { getF, meta } from '@/lib/lang';
import { siteUrl } from '@/lib/passport';
import { isId } from '@/lib/util';
export const dynamic = 'force-dynamic';
export const generateMetadata = meta('Bộ sưu tập của tôi', 'My collection', { robots: { index: false, follow: false } });
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isId(id)) notFound();
  const u = await pageUser(collectionPath(id)), { t, c } = await getF();
  const col = await ownedCollection(id, u.id);
  if (!col) notFound();
  const ids = await collectionItemIds(id), pieces = await collectionPieces(ids);
  const saved = await db.select({ id: favorites.productId }).from(favorites).where(eq(favorites.userId, u.id)).orderBy(desc(favorites.createdAt)).limit(100);
  const choices = await collectionPieces(saved.map(r => r.id).filter(x => !ids.includes(x)));
  const missing = ids.filter(x => !pieces.some(p => p.id === x));
  const url = col.shareToken ? new URL(collectionSharePath(col.shareToken), await siteUrl()).href : null;
  return <main className="page wide"><Bar title={t('Bộ sưu tập của tôi', 'My collection')} back="/yeu-thich" />
    <div className="stack l"><header className={styles.section}>
      <span className={styles.tag}>{url ? t('Ai có đường dẫn đều xem được', 'Anyone with the link') : t('Riêng tư', 'Private')}</span>
      <h2 className={styles.heading}>{col.name}</h2>
      <p className={styles.lead}>{t(`${pieces.length} món đang hiển thị`, `${pieces.length} available piece${pieces.length === 1 ? '' : 's'}`)}</p>
    </header>
    {!u.guest && <div className={styles.settings}>
      <section className={styles.panel}>
        <h2>{t('Thêm món đã lưu', 'Add saved pieces')}</h2>
        {choices.length ? <Form action={addCollectionItem} hidden={{ id }} reset>
          <Select name="product" label={t('Chọn món', 'Choose a piece')} empty={t('Chọn trong món đã lưu', 'Select a saved piece')} options={Object.fromEntries(choices.map(p => [p.id, c(p.name,p.nameEn)]))} required />
          <Submit className="btn">{t('Thêm vào bộ sưu tập', 'Add to collection')}</Submit>
        </Form> : <p className={styles.lead}>{t('Không còn món đã lưu để thêm. Bấm Lưu trên trang sản phẩm rồi trở lại đây.', 'No saved pieces to add. Save a product first, then return here.')} <Link className="link" href="/san-pham">{t('Xem sản phẩm', 'Browse products')}</Link></p>}
      </section>
      <details className={styles.panel}>
        <summary>{t('Đổi tên bộ sưu tập', 'Rename collection')}</summary>
        <Form action={renameCollection} hidden={{ id }}><Field label={t('Tên bộ sưu tập', 'Collection name')} name="name" defaultValue={col.name} required maxLength={MAX_COLLECTION_NAME}/><Submit className="btn">{t('Lưu tên mới', 'Save name')}</Submit></Form>
      </details>
    </div>}
    <section className={styles.section}><h2>{t('Các món trong bộ sưu tập', 'Pieces in this collection')}</h2>
      {pieces.length ? <div className="pgrid">{pieces.map(p => <div className={styles.item} key={p.id}><ProductCard p={p} />{!u.guest && <ActButton action={removeCollectionItem} hidden={{ id, product: p.id }} className="btn alt sm" label={t(`Bỏ ${c(p.name,p.nameEn)} khỏi bộ sưu tập`, `Remove ${c(p.name,p.nameEn)} from collection`)}>{t('Bỏ món', 'Remove')}</ActButton>}</div>)}</div>
        : <Empty title={t('Chưa có món nào', 'No pieces yet')} text={t('Thêm món từ danh sách đã lưu ở trên.', 'Add a piece from your saved list above.')} craft="khac" />}
      {missing.length > 0 && <div className={styles.panel}><p>{t('Một số món không còn hiển thị trên CHẠM. Khách có đường dẫn sẽ không thấy các món đó.', 'Some pieces are no longer available on CHẠM. Link visitors cannot see them.')}</p>{!u.guest && missing.map((product, i) => <ActButton key={product} action={removeCollectionItem} hidden={{ id, product }} className="btn alt sm" label={t(`Bỏ món không khả dụng số ${i+1}`, `Remove unavailable item ${i+1}`)}>{t('Bỏ món không khả dụng', 'Remove unavailable item')}</ActButton>)}</div>}
    </section>
    {!u.guest && <section className={styles.panel}><h2>{t('Chia sẻ bộ sưu tập', 'Share collection')}</h2>
      {url ? <>
        <p className={styles.lead}>{t('Bất kỳ ai có đường dẫn đều xem được tên và các món đang hiển thị. Họ không sửa được danh sách; thông tin tài khoản không được chia sẻ.', 'Anyone with the link can see the title and available pieces. They cannot change the list; your account details are not shared.')}</p>
        <label className="field"><span>{t('Đường dẫn chia sẻ', 'Sharing link')}</span><input className="in" type="text" readOnly value={url}/></label>
        <div className={styles.actions}><Copy text={url}>{t('Chép đường dẫn', 'Copy link')}</Copy><Link className="btn alt sm" href={collectionSharePath(col.shareToken!)}>{t('Xem trang chia sẻ', 'Preview shared page')}</Link><ActButton action={revokeCollectionShare} hidden={{ id }} className="btn alt sm">{t('Tắt chia sẻ', 'Turn off sharing')}</ActButton></div>
        <p className={styles.lead}>{t('Tắt chia sẻ sẽ vô hiệu hóa đường dẫn này. Khi bật lại bạn sẽ nhận một đường dẫn khác.', 'Turning sharing off disables this link. Turning it on again creates a different link.')}</p>
      </> : <>
        <p className={styles.lead}>{t('Bộ sưu tập chỉ mình bạn xem được. Khi bật chia sẻ, người có đường dẫn sẽ xem được tên và danh sách món đang hiển thị, kể cả thay đổi sau này.', 'This collection is private. Sharing allows anyone with the link to view its title and available pieces, including future changes.')}</p>
        <Form action={enableCollectionShare} hidden={{ id }}><label className={styles.check}><input type="checkbox" name="consent" required/><span>{t('Tôi đồng ý cho người có đường dẫn xem bộ sưu tập này.', 'I agree that anyone with the link can view this collection.')}</span></label><Submit className="btn">{t('Tạo đường dẫn chia sẻ', 'Create sharing link')}</Submit></Form>
      </>}
    </section>}
    {!u.guest && <details className={`${styles.panel} ${styles.delete}`}><summary>{t('Xóa bộ sưu tập', 'Delete collection')}</summary>
      <p className={styles.lead}>{t('Chỉ xóa bộ sưu tập này và vô hiệu hóa đường dẫn của nó. Các món đã lưu vẫn ở danh sách yêu thích.', 'Only this collection and its sharing link will be removed. Your saved favorites stay untouched.')}</p>
      <Form action={deleteCollection} hidden={{ id }}><label className={styles.check}><input type="checkbox" name="confirm" required/><span>{t('Tôi muốn xóa bộ sưu tập này.', 'I want to delete this collection.')}</span></label><Submit className="btn bad">{t('Xóa bộ sưu tập', 'Delete collection')}</Submit></Form>
    </details>}
    </div>
  </main>;
}
