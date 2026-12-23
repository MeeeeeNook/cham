# Notes for the project owner (not for publication)

Primary source: [CHẠM official project explainer](https://cham-beta-steel.vercel.app/giai-thich-cham.pdf). Retrieved direct PDF, successfully parsed with pdftotext. Its printed page references:
- Q1–8: pp.1–3 (scope, public browsing, language switch, product vs individual passport), pp.4–5 (manual lookup via ten-character passport number); p.13 (no market yet).
- Q9–18: pp.4–7 (one-use 6-character code, lost-box workflow, transfer and owner verification); p.13 lists these as implemented.
- Q19–24: pp.5, 10–11, 12–14 (QR copyable, AI limitations and conditional service, issuer verification not independent quality inspection, privacy, reporting and locked passport snapshot).
- Q25: p.12 (explicitly fictional illustrative workshops/artisans/stories/photos; important, do not imply authenticity); p.13.
- Q26–28: pp.8–9 (workshops welcome visitors where available, village map and events calendar), p.12 (hours and ticket prices may change).
- Q29–30: general courtesy and conservative care guidance, plus p.3 listing product care instructions.

Direct public HTTPS requests confirmed 200 for /huong-dan and /tem-mau. Feature descriptions here reflect the published project explainer; these questions do not claim end-to-end live feature verification. Buyer-flow and English UX are being verified separately. Physical NTAG 424 DNA was explicitly not yet tested (p.6/13), so FAQ does not assert protections of physical chip. No specific prices, festival dates, routes, real identities or awards are asserted. All 30 pairs are original paraphrases and not copied from source.

Follow-up prior to publication: reconcile any still-unavailable feature against the results of other QA agents; when actual data replaces illustrations update Q25.

Integration notes: the 30 buyer/visitor questions overlap seven earlier buyer questions; related answers were consolidated and clarified rather than duplicated. Retain the two other buyer questions (wrong transfer and verified label) with original #xac-minh deep link; four workshop questions remain. The QR answer avoids certainty that a digital tag authenticates physical object. FAQ content rendered as 36 unique items. The public FAQ does not present internal source notes.

24/12 update: user-facing safety, collection, itinerary, and label-format answers use current source rather than the older PDF: src/components/gift.tsx, src/app/(khach)/p/[code]/page.tsx, src/app/(khach)/yeu-thich/page.tsx, src/app/(khach)/lang-nghe/lich-trinh/page.tsx, src/app/in/[id]/page.tsx, docs/collections.md and docs/so-tay/addendum-2026-12-24.md. Old PDF still historical; no new commercial claims.
