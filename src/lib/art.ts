/** Hình vẽ nét cho sản phẩm chưa có ảnh. */
const A: Record<string, { w: string; wash: string; ink: string }> = {
 "gom": {
  "w": "#B9CBDB",
  "wash": "<path d=\"M150 30c-14 0-22 5-22 12 0 9 7 13 7 22 0 13-40 27-40 72 0 42 26 62 55 62s55-20 55-62c0-45-40-59-40-72 0-9 7-13 7-22 0-7-8-12-22-12z\"/>",
  "ink": "<path d=\"M150 30c-14 0-22 5-22 12 0 9 7 13 7 22 0 13-40 27-40 72 0 42 26 62 55 62s55-20 55-62c0-45-40-59-40-72 0-9 7-13 7-22 0-7-8-12-22-12z\" stroke-width=\"2.2\"/><path d=\"M128 42h44M135 64h30\" stroke-width=\"1.3\"/><path d=\"M98 120h104M97 154h106\" stroke-width=\"1.3\"/><path d=\"M150 124c-7 7-7 17 0 26 7-9 7-19 0-26zM150 138c-11-3-18 3-20 10 9 2 16-2 20-10zM150 138c11-3 18 3 20 10-9 2-16-2-20-10z\" stroke-width=\"1.4\"/><path d=\"M112 150c4-10 10-14 16-14M188 150c-4-10-10-14-16-14M112 136v14M188 136v14\" stroke-width=\"1.2\"/><path d=\"M104 92l14 8 5 14M178 88l6 16-8 12M122 172l14-4 12 8 16-6\" stroke-width=\".8\"/><g stroke-width=\".8\"><path d=\"M188 104l14 14M190 120l12 12M188 136l14 14M184 160l12 10M178 176l10 8\"/></g><path d=\"M114 194c22 8 50 8 72 0\" stroke-width=\"1.2\"/>"
 },
 "tre": {
  "w": "#E2C48D",
  "wash": "<path d=\"M80 96h140l-14 92H94z\"/>",
  "ink": "<path d=\"M80 96h140l-14 92H94z\" stroke-width=\"2.2\"/><path d=\"M74 88h152v10H74z\" stroke-width=\"2\"/><path d=\"M106 88c0-40 88-40 88 0M114 88c0-31 72-31 72 0\" stroke-width=\"1.8\"/><g stroke-width=\".9\"><path d=\"M82 112h136M84 128h132M86 144h128M88 160h124M90 176h120\"/><path d=\"M100 98l4 90M120 98l2 90M140 98l1 90M160 98l-1 90M180 98l-2 90M200 98l-4 90\"/></g><g stroke-width=\"1.6\"><path d=\"M100 104h20M140 120h20M120 136h20M160 152h20M100 168h20M180 104h12\"/></g><path d=\"M96 196h108\" stroke-width=\"1.2\"/>"
 },
 "lanh": {
  "w": "#5C7BA6",
  "wash": "<path d=\"M48 68h204v90H48z\"/>",
  "ink": "<path d=\"M48 68h204v90H48z\" stroke-width=\"2.2\"/><path d=\"M48 80h204M48 146h204\" stroke-width=\"1.3\"/><g stroke-width=\"1.5\"><path d=\"M72 113l14-14 14 14-14 14zM120 113l14-14 14 14-14 14zM168 113l14-14 14 14-14 14zM216 113l14-14 14 14-14 14z\"/></g><g stroke-width=\".9\"><circle cx=\"86\" cy=\"113\" r=\"3.5\"/><circle cx=\"134\" cy=\"113\" r=\"3.5\"/><circle cx=\"182\" cy=\"113\" r=\"3.5\"/><circle cx=\"230\" cy=\"113\" r=\"3.5\"/><path d=\"M48 74h204M48 152h204\" stroke-dasharray=\"4 4\"/></g><g stroke-width=\"1\"><path d=\"M56 158v14M68 158v12M80 158v14M92 158v12M104 158v14M116 158v12M128 158v14M140 158v12M152 158v14M164 158v12M176 158v14M188 158v12M200 158v14M212 158v12M224 158v14M236 158v12M248 158v14\"/></g><path d=\"M252 68l-30 0 30 26z\" stroke-width=\"1.4\"/>"
 },
 "lua": {
  "w": "#E7A0A8",
  "wash": "<path d=\"M32 66c50-22 90 18 130 4s70-30 110-12v60c-40-18-70 0-110 14s-80-26-130-6z\"/>",
  "ink": "<path d=\"M32 66c50-22 90 18 130 4s70-30 110-12v60c-40-18-70 0-110 14s-80-26-130-6z\" stroke-width=\"2.2\"/><path d=\"M60 124c40-10 70 28 110 18s60-28 90-18l-4 40c-30-10-56 8-92 18s-74-24-108-18z\" stroke-width=\"2\"/><g stroke-width=\".9\"><path d=\"M40 80c46-16 86 20 124 8s66-28 104-12M44 98c46-16 86 20 124 8s66-28 100-12M70 140c38-8 66 26 104 16s58-24 82-16\"/></g><g stroke-width=\"1.2\"><path d=\"M100 90c3 3 3 9 0 12-3-3-3-9 0-12zM94 96c3-3 9-3 12 0-3 3-9 3-12 0zM190 78c3 3 3 9 0 12-3-3-3-9 0-12zM184 84c3-3 9-3 12 0-3 3-9 3-12 0zM140 150c3 3 3 9 0 12-3-3-3-9 0-12zM134 156c3-3 9-3 12 0-3 3-9 3-12 0z\"/></g><g stroke-width=\"1\"><path d=\"M58 164v14M64 165v14M70 166v13M76 167v13M82 168v12\"/></g>"
 },
 "sonmai": {
  "w": "#3A2620",
  "wash": "<path d=\"M150 56l92 44v62l-92 44-92-44v-62z\"/>",
  "ink": "<path d=\"M150 56l92 44-92 44-92-44z\" stroke-width=\"2.2\"/><path d=\"M58 100v62l92 44 92-44v-62M150 144v62\" stroke-width=\"2.2\"/><path d=\"M150 66l72 34-72 34-72-34z\" stroke-width=\"1.2\" stroke=\"#D2A649\"/><g fill=\"#F5F7FB\" stroke-width=\".8\"><path d=\"M150 86l7 6-4 8-8-2-2-8z\"/><path d=\"M164 96l8 2v8l-7 3-5-6z\"/><path d=\"M136 96l-8 2v8l7 3 5-6z\"/><path d=\"M150 108l6 5-3 8h-7l-3-7z\"/><path d=\"M124 92l5 4-3 6-6-1z\"/><path d=\"M176 92l-5 4 3 6 6-1z\"/></g><g stroke-width=\".8\" stroke=\"#8C6A4F\"><path d=\"M66 112l76 36M66 128l76 36M66 144l76 36M234 112l-76 36M234 128l-76 36M234 144l-76 36\"/></g>"
 },
 "non": {
  "w": "#DCCB8C",
  "wash": "<path d=\"M150 36L46 156c30 16 178 16 208 0z\"/>",
  "ink": "<path d=\"M150 36L46 156c30 16 178 16 208 0z\" stroke-width=\"2.2\"/><g stroke-width=\".9\"><path d=\"M150 36L64 152M150 36L84 156M150 36L106 160M150 36L128 162M150 36L150 163M150 36L172 162M150 36L194 160M150 36L216 156M150 36L236 152\"/></g><g stroke-width=\"1.3\"><path d=\"M128 62c14 4 30 4 44 0M110 84c26 6 54 6 80 0M92 106c38 8 78 8 116 0M74 128c50 10 102 10 152 0\"/></g><path d=\"M98 164c12 30 92 30 104 0\" stroke-width=\"2\" stroke=\"#C9372C\"/>"
 }
};
const MAP: Record<string, string> = {"gom": "gom", "lua": "lua", "det": "lanh", "may": "tre", "sonmai": "sonmai", "non": "non"};
export const hasArt = (craft: string) => craft in MAP;
export function artSvg(craft: string) {
  const k = MAP[craft] ?? 'gom', p = A[k];
  return `<svg viewBox="40 0 220 220" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><rect width="300" height="220" fill="#fff"/><g fill="${p.w}" opacity="${k === 'sonmai' ? 0.92 : 0.75}" transform="translate(6,5)">${p.wash}</g><g fill="none" stroke="#131A36" stroke-linecap="round" stroke-linejoin="round">${p.ink}</g></svg>`;
}
