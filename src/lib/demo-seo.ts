/** SEO metadata and sitemap eligibility use current explicit demo flags.
 * Canonical workshop-independent editorial is reviewed educational content,
 * not fictional shop testimony. Never infer demo status from a title. */
import { DEMO_GUIDE_AUTHOR } from './demo-guides';
export const DISCLOSED_NO_INDEX={index:false,follow:true} as const;
// Explicit reviewed release allowlist, not automatic eligibility for future demo content.
export const REVIEWED_EDITORIAL_SLUGS:readonly string[]=[
  'hue-sinh-thanh-tien',
  'phan-rang-bau-truc-my-nghiep',
  'ha-giang-lung-tam',
  'hoi-an-dat-va-go',
  'hanoi-chuong-quat-dong',
  'da-nang-non-nuoc',
  'phan-biet-gom-ve-tay-va-gom-in',
  'chon-non-la',
  'chon-qua-cuoi-thu-cong',
  'dong-thau-dong-do-dong-thanh',
  'giu-do-may-tre-trong-mua-nom',
  'bao-quan-va-goi-qua-bang-khan',
  'gap-danh-trang-tu-giay-do',
  'theu-bong-hoa-dau-tien',
  'tim-hieu-nghe-nhuom-cham',
  'mot-ngay-gom-lai-thieu-son-mai-tuong-binh-hiep',
  'mang-thit-doc-kenh-thay-cai',
  'dinh-yen-mot-ngay-xem-det-chieu',
  'phu-vinh-doc-mot-chiec-ro',
  'kieu-ky-tu-la-quy-den-mat-thep',
  'dao-thuc-tu-con-roi-go-den-mat-nuoc',
  'cham-demo-chon-luc-bao-quan',
  'cham-demo-nguoi-lam-ghi-gi',
  'cham-demo-tham-lang-nghe',
  'cham-demo-bang-chung-nhan-dien',
  'cham-demo-mon-qua-giay-noi',
  'cham-demo-doc-ho-chieu-can-than',
];
type Author={email:string|null;name:string;role:string;locked:boolean;guest:boolean;demo:boolean};
export type SeoArticle={slug:string;demo:boolean;workshopId:string|null;workshop?:{demo:boolean}|null;author?:Author|null};
export const isReviewedEditorial=(p:SeoArticle)=>p.workshopId===null&&REVIEWED_EDITORIAL_SLUGS.includes(p.slug)&&p.author?.email===DEMO_GUIDE_AUTHOR.email&&p.author.name===DEMO_GUIDE_AUTHOR.name&&p.author.role==='user'&&p.author.locked&&p.author.demo&&p.author.guest;
export const articleIndexable=(p:SeoArticle)=>!p.workshop?.demo&&(!(p.demo||p.author?.demo||p.author?.guest)||isReviewedEditorial(p));
export const workshopIndexable=(w:{demo:boolean})=>!w.demo;
export const indexingMetadata=(indexable:boolean)=>indexable?{}:{robots:DISCLOSED_NO_INDEX};
