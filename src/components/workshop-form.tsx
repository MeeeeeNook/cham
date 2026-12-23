'use client';
import { useState } from 'react';
import { saveWorkshop } from '@/actions/workshop';
import { PROVINCES } from '@/lib/format';
import type { workshops } from '@/db';
import { Field, Form, Images, Select, Submit } from './client';
import { Duo, FillEn } from './duo';
import { Icon } from './icon';
import { useF } from './lang';
import { Wizard } from './wizard';
type W = typeof workshops.$inferSelect;
type P = { w?: W; villages: { id: string; name: string; province: string }[]; phone?: string | null; allowBlankPhone?: boolean };
const Who = ({ w, phone, allowBlankPhone }: P) => { const { T, t, crafts } = useF(); return <><Field label={T("Tên xưởng")} name="name" defaultValue={w?.name} placeholder={T("Gốm nhà Thảo")} maxLength={80} /><Select label={T("Nghề")} name="craft" options={crafts} empty={T("Chọn nghề")} defaultValue={w?.craft ?? ''} /><Field label={T("Số điện thoại xưởng")} name="phone" type="tel" optional={allowBlankPhone} defaultValue={w?.phone ?? phone ?? ''} hint={allowBlankPhone ? t('Xưởng minh họa có thể để trống. Không nhập số điện thoại thật.', 'A demo workshop may leave this blank. Do not enter a real phone number.') : T("CHẠM gọi số này để xác minh. Khách cũng thấy số này trên trang của xưởng.")} /></>; };
const Where = ({ w, villages }: P) => { const { T } = useF(); return <><Select label={T("Làng nghề")} name="village" options={Object.fromEntries(villages.map((v) => [v.id, `${v.name}, ${v.province}`]))} empty={T("Không thuộc làng nào trong danh sách")} defaultValue={w?.villageId ?? ''} /><Select label={T("Tỉnh, thành phố")} name="province" options={PROVINCES} empty={T("Chọn tỉnh thành")} defaultValue={w?.province ?? ''} /><Field label={T("Địa chỉ xưởng")} name="address" defaultValue={w?.address} autoComplete="street-address" /></>; };
const yr = (n?: number | null) => (n ? (n < 0 ? `${-n} TCN` : String(n)) : '');
function Miles({ initial }: { initial: W['timeline'] }) {
  const { T } = useF();
  const [rows, set] = useState(() => (initial.length ? initial : [{ year: '', vi: '', en: '' }]).map((m, i) => ({ ...m, k: i })));
  return <div className="stack">{rows.map((m) => <div key={m.k} className="miles"><input className="in" name="mile_year" defaultValue={m.year} placeholder="1987" aria-label={T("Năm")} maxLength={30} /><input className="in" name="mile_vi" data-tr={`m${m.k}`} defaultValue={m.vi} placeholder={T("Ông nội mở lò đầu tiên")} aria-label={T("Chuyện gì, tiếng Việt")} maxLength={200} /><input className="in" lang="en" name="mile_en" data-tren={`m${m.k}`} defaultValue={m.en} placeholder={T("Grandfather opened the first kiln")} aria-label={T("Chuyện gì, tiếng Anh")} maxLength={260} /><button type="button" className="ic" aria-label={T("Bỏ mốc này")} onClick={() => set(rows.filter((x) => x.k !== m.k))}><Icon n="cross" s={17} /></button></div>)}{rows.length < 12 && <button type="button" className="btn alt sm" style={{ justifySelf: 'start' }} onClick={() => set([...rows, { year: '', vi: '', en: '', k: Date.now() }])}><Icon n="plus" s={17} />{T("Thêm mốc")}</button>}</div>;
}
/** Trang của xưởng: mọi thứ khách thấy ở /nha-ban/ten-xuong. */
export function WorkshopEditor({ w: live, villages, locked, allowBlankPhone, draftKey }: { w: W; villages: P['villages']; locked?: boolean; allowBlankPhone?: boolean; draftKey: string | undefined }) {
  const { T } = useF(), w = { ...live, ...(live.pending as Partial<W> | null) };
  return <fieldset disabled={locked} className="bare"><Form action={saveWorkshop} hidden={{ w: w.slug, full: '1' }} className="stack l" key={draftKey ?? 'preview'} keep={locked ? undefined : draftKey}>
    <section className="ss"><h2>{T("Ảnh bìa và lời chào")}</h2><Images name="cover" max={1} label={T("Ảnh bìa")} initial={w.coverId ? [w.coverId] : []} hint={T("Ảnh ngang, chụp xưởng hoặc sản phẩm bày cùng nhau. Khung bên trên là phần khách nhìn thấy.")} wide /><Duo name="tagline" label={T("Một câu về xưởng")} vi={w.tagline} en={w.taglineEn} max={140} ph="Ba đời vẽ men lam bên sông Hồng" phEn="Three generations of blue-and-white by the Red River" /><Duo name="about" label={T("Giới thiệu")} vi={w.about} en={w.aboutEn} area rows={8} max={4000} voice ph="Xưởng bắt đầu thế nào, ai đang làm, làm khác nhà khác ở chỗ nào" phEn="How it began, who works here, what you do differently" /></section>
    <section className="ss"><h2>{T("Lịch sử")}</h2><div className="duo"><Field label={T("Xưởng mở từ năm")} name="founded" defaultValue={yr(w.founded)} optional hint={T("Năm của riêng xưởng, ví dụ 1987.")} /></div><Duo name="heritage" label={T("Nghề có từ khi nào")} vi={w.heritage} en={w.heritageEn} max={160} optional hint={T("Ghi tự do, vì nghề thường già hơn xưởng: thế kỷ 15, khoảng 500 năm trước Công nguyên, từ đời cụ tổ.")} ph="Khoảng thế kỷ 14, 15" phEn="Around the 14th or 15th century" /><div><b className="legend">{T("Các mốc đáng nhớ")}</b><div style={{ marginTop: 8 }}><Miles initial={w.timeline} /></div></div></section>
    <section className="ss"><h2>{T("Hình ảnh xưởng")}</h2><Images name="gallery" max={12} label={T("Ảnh xưởng, người làm, lò, khung dệt")} initial={w.gallery} hint={T("Hỏi người trong ảnh trước khi đăng.")} /></section>
    <section className="ss"><h2>{T("Ghé thăm")}</h2><label className="opt"><input type="checkbox" name="visits" value="1" defaultChecked={w.visits} /><span><b>{T("Nhận khách đến thăm")}</b><br /><span className="small muted">{T("Trang xưởng có nút Đặt lịch thăm. Lịch hẹn vào mục Khách hỏi.")}</span></span></label><Duo name="hours" label={T("Giờ mở cửa")} vi={w.hours} en={w.hoursEn} max={120} optional ph="8 giờ đến 17 giờ, nghỉ chủ nhật" phEn="8 am to 5 pm, closed on Sundays" /><Duo name="visitNote" label={T("Khách đến được xem, được làm gì")} vi={w.visitNote} en={w.visitNoteEn} area rows={3} max={900} optional /></section>
    <section className="ss"><h2>{T("Thông tin cơ bản")}</h2><div className="duo"><Who w={w} villages={villages} allowBlankPhone={allowBlankPhone} /><Where w={w} villages={villages} /><Field label={T("Website")} name="website" type="url" defaultValue={w.website} optional placeholder="https://" /><Field label={T("Facebook")} name="facebook" type="url" defaultValue={w.facebook} optional placeholder="https://facebook.com/" /></div></section>
    <section className="ss"><FillEn /><div className="acts"><Submit className="btn">{w.status === 'rejected' ? T("Gửi lại hồ sơ") : T("Lưu trang của xưởng")}</Submit></div></section></Form></fieldset>;
}
export function WorkshopWizard(p: P) {
  const { T } = useF();
  const { t } = useF();
  return <Wizard submit={<Submit className="btn">{t("Gửi hồ sơ", 'Send application')}</Submit>} steps={[
    { title: t("Xưởng của bạn", 'Your workshop'), need: { name: t("tên xưởng", 'the workshop name'), craft: t("nghề", 'your craft'), phone: t("số điện thoại", 'a phone number') }, check: (fd) => (/^(?:\+?84|0)\d{9}$/.test(String(fd.get('phone') ?? '').replace(/[\s.()-]/g, '')) ? null : ['phone', t('Số điện thoại chưa đúng. Cần 10 số, bắt đầu bằng 0.', 'That phone number does not look right. It needs 10 digits, starting with 0.')]), node: <Who {...p} /> },
    { title: t("Xưởng ở đâu?", 'Where is it?'), need: { province: t("tỉnh thành", 'the province'), address: t("địa chỉ", 'the address') }, node: <Where {...p} /> },
    { title: t("Kể về xưởng", 'Tell us about it'), text: t("Bỏ trống cũng được. Duyệt xong bạn vào trang của xưởng bổ sung lịch sử, hình ảnh và tiếng Anh.", 'You can skip this. After approval you can add history, photos and English on your workshop page.'), node: <><Images name="cover" max={1} label={T("Ảnh xưởng")} /><Field label={T("Giới thiệu")} name="about" area optional voice maxLength={4000} hint={T("Bấm micro để nói thay vì gõ.")} /><Field label={T("Xưởng mở từ năm")} name="founded" optional hint={T("Ví dụ 1987. Nghề có từ xa xưa thì ghi được sau, ở mục Nghề có từ khi nào.")} /></> },
  ]} />;
}
