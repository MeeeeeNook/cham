import Link from 'next/link';
import { getF } from '@/lib/lang';
import { REGIONS, VISIT, type Region } from '@/lib/visit';
import { at, VN } from '@/lib/vn-path';
type V = { slug: string; name: string };
const BOX: Record<'hanoi' | 'hoian', { lng: [number, number]; lat: [number, number]; city: [number, number, string][] }> = {
  hanoi: { lng: [105.42, 106.62], lat: [20.58, 21.24], city: [[21.028, 105.852, 'Hà Nội']] }, hoian: { lng: [108.02, 108.52], lat: [15.82, 16.12], city: [[16.068, 108.215, 'Đà Nẵng'], [15.8795, 108.333, 'Hội An']] },
};
const LEFT = new Set(['van-phuc', 'phu-vinh', 'chuong', 'thanh-ha', 'bau-truc', 'dong-ho']);
const Dot = ({ x, y, v, left, r = 6, f = 15 }: { x: number; y: number; v: V; left?: boolean; r?: number; f?: number }) => <a href={`/lang-nghe/${v.slug}`} aria-label={v.name}><circle cx={x} cy={y} r={r * 2.6} fill="transparent" /><circle className="d" cx={x} cy={y} r={r} /><text x={x + (left ? -r - 6 : r + 6)} y={y + f / 3} fontSize={f} textAnchor={left ? 'end' : 'start'}>{v.name}</text></a>;
/** Bản đồ làng nghề: cả nước, kèm hai khung phóng to nơi các làng nằm sát nhau. */
export async function VillageMap({ list }: { list: V[] }) {
  const { t, c } = await getF(), has = (r: Region) => list.filter((v) => VISIT[v.slug]?.r === r);
  const zoom = (r: 'hanoi' | 'hoian') => { const b = BOX[r], W = 520, H = r === 'hanoi' ? 306 : 324, x = (g: number) => ((g - b.lng[0]) / (b.lng[1] - b.lng[0])) * W, y = (a: number) => ((b.lat[1] - a) / (b.lat[1] - b.lat[0])) * H;
    return <figure key={r} className="vz"><figcaption>{c(...REGIONS[r])}</figcaption><svg viewBox={`0 0 ${W} ${H}`} role="group" aria-label={c(...REGIONS[r])}>{b.city.map(([a, g, n]) => <g key={n} className="ct"><rect x={x(g) - 5} y={y(a) - 5} width="10" height="10" /><text x={x(g) + (n === 'Hà Nội' ? -11 : 11)} y={y(a) + 5} textAnchor={n === 'Hà Nội' ? 'end' : 'start'} fontSize="14">{n}</text></g>)}{has(r).map((v) => <Dot key={v.slug} x={x(VISIT[v.slug].at[1])} y={y(VISIT[v.slug].at[0])} v={v} left={LEFT.has(v.slug)} f={16} />)}</svg></figure>; };
  const mark = (r: 'hanoi' | 'hoian') => { const b = BOX[r], [x0, y0] = at(b.lat[1], b.lng[0]), [x1, y1] = at(b.lat[0], b.lng[1]); return <g key={r} className="bx"><rect x={x0 - 4} y={y0 - 4} width={x1 - x0 + 8} height={y1 - y0 + 8} rx="4" /><text x={x1 + 12} y={(y0 + y1) / 2 + 6} fontSize="19">{t(`${has(r).length} làng`, `${has(r).length} villages`)}</text></g>; };
  return <div className="vmap"><svg className="vn" viewBox="0 0 660 800" role="group" aria-label={t('Bản đồ làng nghề Việt Nam', 'Map of craft villages in Vietnam')}><path d={VN} />{(['hanoi', 'hoian'] as const).map(mark)}{has('khac').map((v) => { const [x, y] = at(...VISIT[v.slug].at); return <Dot key={v.slug} x={x} y={y} v={v} left={LEFT.has(v.slug)} r={7} f={20} />; })}
    <g className="isl">{[[505, 368], [516, 377], [498, 380], [520, 362]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="2.4" />)}<text x="535" y="404" textAnchor="middle" fontSize="16">{t('Quần đảo Hoàng Sa', 'Hoàng Sa Islands')}</text>{[[585, 690], [598, 706], [612, 698], [604, 724], [590, 716]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="2.4" />)}<text x="652" y="748" textAnchor="end" fontSize="16">{t('Quần đảo Trường Sa', 'Trường Sa Islands')}</text></g></svg>
    <div className="stack">{zoom('hanoi')}{zoom('hoian')}</div></div>;
}
export const VisitLink = ({ slug, name }: V) => <Link className="link" href={`/lang-nghe/${slug}`}>{name}</Link>;
