import { L } from './fmt';
import { normPhone, Oops, str } from './util';

type WorkshopPhoneContext = { demo: boolean; status: string };
type EditorPhoneContext = { demo: boolean; isOwner: boolean };

/** A missing phone is allowed solely for an approved demo workshop's demo owner. */
export function canLeaveDemoPhoneBlank(workshop: WorkshopPhoneContext, editor: EditorPhoneContext) {
  return workshop.demo && workshop.status === 'approved' && editor.demo && editor.isOwner;
}

export function readWorkshopPhone(fd: FormData, allowBlank = false) {
  const raw = str(fd, 'phone', 'số điện thoại', { required: !allowBlank });
  if (!raw && allowBlank) return '';
  const phone = normPhone(raw);
  if (!phone) throw new Oops(L('Số điện thoại chưa đúng. Cần 10 số, bắt đầu bằng 0.', 'That phone number does not look right. It needs 10 digits, starting with 0.'));
  return phone;
}
