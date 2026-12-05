# Vision Boards (Dear Future): project rules

Every thread and every build in this project follows these rules. When work touches the website or web app, check against this list and report each item as done, not done, or not applicable, plus anything that could not be verified.

## Design and copy
- No purple gradients, pill-shaped buttons or emoji icons
- No cursor animations or heavy scroll animations
- No AI-looking photos, generic AI copy, vague hero text or em dashes
- Clear call to action above the fold, plus a sticky one on mobile
- Clear button labels (say what happens on click)

## Honesty
- No fake reviews, metrics, counters or unsupported claims. Remove any found.
- Reviews, case studies, team photos and business facts must be real and supplied by the owner.
- If something is missing, use a marked placeholder and ask. Do not launch with placeholders.
- Check the owner has the right to use every image, font and asset.

## Pages and content
- Privacy policy, terms and conditions, cookie policy, refund policy
- Custom 404 and a thank you page after inquiries
- Real user reviews only (none until real ones exist)
- 5 FAQs and a response time promise the owner has approved
- Contact details (name and a contact method)
- Breadcrumbs and internal links
- Not applicable (not a local business): case studies, team photo, address, map, directions

## SEO
- Unique page titles and meta descriptions
- Social share images, favicon, robots.txt
- WebApplication or Organization schema matching the visible details (no local business schema)

## Accessibility
- Aim for WCAG 2.2 AA
- Alt text on meaningful images (empty alt on decorative ones)
- Check color contrast
- Forms: labels, clear errors, visible focus, full keyboard use

## Privacy and law
- Collect only necessary data. Connect only necessary services.
- Form consent wording and links to the privacy policy. Marketing opt-in is separate and unticked.
- Set up Google Analytics. List all analytics, cookies and third-party embeds (including maps).
- Decide whether cookie consent is needed. If it is, block non-essential scripts until consent.
- Ask where the business and its customers are. Check current laws from official sources (privacy, anti-spam, consumer, accessibility).
- Legal pages must match what the site actually does. Label them drafts until reviewed.
- Flag any other legal, security or privacy risks.

## Before launch
- Custom domain connected and "made with AI" tag removed
- Test links, forms, mobile layout, keyboard use and 404
- Report every item above as done, not done or not applicable, and what could not be verified

## Project decisions (confirmed by owner, 2026-12-04)
- Audience: anyone, worldwide. Promoted on TikTok. Owner is in Calgary, Alberta.
- Not a local business. Local-business items above are not applicable.
- Look: clean, pristine and easy on the eyes. Not heavily pink or girly. Lots of white space, calm neutral palette, one restrained accent color.
- Because users are worldwide, plan for the strictest common rules: GDPR (EU/UK) and PIPEDA/CASL (Canada). Cookie consent is needed before loading Google Analytics for EU/UK visitors.
- TikTok reaches teens. Decide a minimum age and state it in the terms (COPPA covers under 13 in the US; GDPR consent age is 13 to 16 depending on the country).

## Codebase notes for Claude
- Stack: Next.js (static export, `output: "export"`), TypeScript strict, Tailwind v4, Zustand, Dexie, pdf-lib. No server code.
- Before opening a PR run `npm run lint`, `npm run format:check`, `npm run typecheck`, `npm test` and `npm run build` (`npm run format` fixes formatting).
- Data model in `src/lib/types.ts`. Changing a stored shape means bumping `SCHEMA_VERSION` and adding a migration.
- The board is a journal: `Board.pages[].elements` (schema 3). Element rects are page fractions (top-left of the unrotated box) plus clockwise `rotation`; array order is layer order. Pure edit operations live in `src/lib/journal.ts`; the store's `saveBoard(next, before)` saves and records undo, `previewBoard` shows a drag without saving.
- `JournalPageView` renders a page (screen, thumbnails, flip-through), `JournalEditor` adds drag, resize, rotate and keyboard editing, and `pdf.ts` prints one PDF page per journal page. Frame and tape geometry (`photoBox`, `tapeBox`) is shared so screen and PDF match.
- New element kind: add it to the `CanvasElement` union, then add a branch in `JournalPageView`'s `ElementVisual`, `pdf.ts` `drawElement` and `backup.ts` `checkElement`.
- `TEMPLATES` in `src/lib/layout.ts` are now auto-arrange starting points for a page, not fixed layouts.
- HEIC photos are converted to JPEG on upload (`convertHeic` in `src/lib/images.ts`). The converter (`heic-to`, LGPL libheif) is loaded only when a HEIC file is added.
- PDF text is drawn to a canvas first so any language or emoji prints.
