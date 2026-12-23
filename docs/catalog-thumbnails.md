# Catalog image previews

A catalog card may use a 640 px WebP derivative when the original exists as bounded local database bytes and is verifiably associated as the leading catalog photo of an active, published product owned by an approved workshop. The source is always retained, and the full gallery and zoom use the original. There is no online image conversion, external fetch, additional CDN, or request-time resize. Remote-only and insufficient-savings images use the original as before. Large-card high-DPR clients retain the original; compact 420px-wide mobile layouts may use the derivative up to 3x DPR. Homepage and non-catalog surfaces retain the original. A thumbnail is only served after checking current product/workshop status, source ownership, exact source digest, private purpose flags, and absence of legacy claim/report/recognition references. Conditional GET rechecks eligibility before returning 304; cache is private and must revalidate. Denied derivatives are 404 without fallback.

## Explicit operator command

Migrate first. Preview (default, does not write):
```sh
npm run db:thumbnails -- --limit=40
```
Inspect aggregate examined/ready/byte counts. To explicitly persist derived previews:
```sh
npm run db:thumbnails -- --limit=40 --apply
```
Limit 1–100; use `--after=<next>` from previous result for a later batch, including skipped sources. Normal seed/build performs one bounded demo-only batch on a verified existing demo installation or freshly created demo. Both workshop and image owner must be demo identities; matching previews skipped, preview builds and installations without demo never write them, and `SEED_DEMO_THUMBNAILS=0` or `CHAM_CARD_THUMBNAILS=0` disables this hook. It never fetches remote images. If conversion fails, originals remain available. No automatic real-content backfill, upload-time transformation or request-time transformation. Re-run explicit maintenance from the start after eligible new photos are published; matching exact-source previews are skipped. No original is deleted, refetched, overwritten, downsampled or transferred to another store. Derived data is not copied when migrating to a separate DB.

The measured scope is the product catalog, using shared batched eligibility helpers. Compare cold/warm performance and visual fidelity on a local fixture before operator backfill of real public content. Storage adds only derivative bytes; it is not a replacement for original storage.
