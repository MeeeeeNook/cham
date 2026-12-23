import type { DemoGuide } from './demo-guides';
export const HANOI_TRAVEL_GUIDE_MARKER = 'demo_guides_20261224_hanoi_travel_v1';
export const HANOI_TRAVEL_GUIDE_LINKS = {
  'phu-vinh-doc-mot-chiec-ro': { village: 'phu-vinh', name: 'Phú Vinh', craft: 'may' },
  'kieu-ky-tu-la-quy-den-mat-thep': { village: 'kieu-ky', name: 'Kiêu Kỵ', craft: 'khac' },
  'dao-thuc-tu-con-roi-go-den-mat-nuoc': { village: 'dao-thuc', name: 'Đào Thục', craft: 'go' },
} as const;
export const HANOI_TRAVEL_GUIDE_SLUGS = Object.keys(HANOI_TRAVEL_GUIDE_LINKS) as (keyof typeof HANOI_TRAVEL_GUIDE_LINKS)[];
export const HANOI_TRAVEL_LABELS = ['[Bài biên tập minh họa của CHẠM]\n\nẢnh bìa là minh họa AI, không phải ảnh chụp địa điểm thực tế.','[Illustrative CHẠM editorial post]\n\nThe cover is an AI-generated illustration, not a photograph of the actual location.'] as const;
export function assertHanoiTravelGuideRelease(guides: DemoGuide[]) {
  if(guides.length!==HANOI_TRAVEL_GUIDE_SLUGS.length || !HANOI_TRAVEL_GUIDE_SLUGS.every(slug=>{
    const g=guides.find(g=>g.slug===slug), link=HANOI_TRAVEL_GUIDE_LINKS[slug];
    return g?.kind==='travel' && g.village===link.village && g.craft===link.craft &&
      g.body[0].startsWith(HANOI_TRAVEL_LABELS[0]) && g.body[1].startsWith(HANOI_TRAVEL_LABELS[1]) && g.sources.length>=3;
  })) throw new Error('Bộ bài Hà Nội phải gồm đúng ba bài du lịch đã duyệt, có hồ sơ làng và ghi rõ minh họa.');
}
