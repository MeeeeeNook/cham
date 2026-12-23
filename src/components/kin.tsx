import { kinOf } from '@/lib/kin';
import { getF } from '@/lib/lang';
import { ProductCard } from './ui';
export async function Kin({ id }: { id: string }) {
  const [{ t }, list] = await Promise.all([getF(), kinOf(id)]);
  if (!list.length) return null;
  const why = { materials: t('Gần về chất liệu', 'Similar materials'), technique: t('Gần về cách làm', 'Similar technique'), pattern: t('Gần về hoa văn', 'Similar pattern'), craft: t('Cùng nghề', 'Same craft'), near: t('Làng nghề khác', 'Another craft village') };
  return <section className="stack"><div className="stack s"><h2>{t('Họ hàng của món này', 'Relatives of this piece')}</h2><p className="small muted">{t('Gợi ý theo chất liệu, cách làm và hoa văn, không theo lượt bán.', 'Chosen by material, technique and pattern, not by sales.')}</p></div><div className="grid">{list.map(({ p, why: w }) => <div key={p.id} className="stack s" style={{ alignContent: 'start' }}><ProductCard p={p} /><span className="tag" style={{ justifySelf: 'start' }}>{why[w]}</span></div>)}</div></section>;
}
