'use client';
import { useState, type ReactNode } from 'react';
import { Stamp } from './icon';
import { useF } from './lang';
/** Chiếc bình có treo tem. Bấm vào tem thì hộ chiếu trượt lên, như khi chạm thật. */
export function TapDemo({ qr }: { qr: ReactNode }) {
  const { t } = useF(), [on, set] = useState(false);
  return <div className="tap" data-on={on || undefined}>
    <img src="/mau/binh-1.jpg" alt={t('Bình gốm trắng vẽ hoa sen xanh', 'White ceramic vase with blue lotus')} fetchPriority="high" />
    <button type="button" className="tagb" aria-expanded={on} onClick={() => set(!on)}>{qr}{on ? t('Cất hộ chiếu', 'Close') : t('Chạm thử vào tem', 'Tap this tag')}</button>
    <div className="sheet" aria-live="polite" aria-hidden={!on}><b className="nm">{t('Bình gốm men lam vẽ sen', 'Blue-and-white vase with lotus')}</b><span className="stampbox"><Stamp top={t('BÁT TRÀNG ĐÃ ĐÓNG DẤU', 'STAMPED IN BÁT TRÀNG')} bottom="CHẠM" /></span>
      <dl><dt>{t('Người làm', 'Made by')}</dt><dd>Nguyễn Văn Thổ</dd><dt>{t('Chất liệu', 'Materials')}</dt><dd>{t('Đất sét trắng, men tro', 'White clay, ash glaze')}</dd><dt>{t('Cách làm', 'Technique')}</dt><dd>{t('Chuốt tay, vẽ dưới men', 'Hand-thrown, painted under the glaze')}</dd><dt>{t('Chiếc thứ', 'Piece no.')}</dt><dd>1</dd></dl>
      <p className="small muted" style={{ marginTop: 12 }}>{t('Hộ chiếu mẫu, tên người làm là ví dụ.', 'Sample passport. The maker is fictional.')}</p></div>
  </div>;
}
