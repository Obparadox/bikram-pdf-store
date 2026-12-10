# Bikram PDF — Digital Bookstore

[Visit the live bookstore](https://obparadox.github.io/bikram-pdf-store)

Lightweight, frontend-only React + Vite + Firebase digital bookstore for Govt Exams, Banking CSP, WB Board, and Online Services PDFs.

## Features

- **Storefront & Discovery**: Category navigation, multi-token search, price-tier collections, promotional banners, ratings/reviews, wishlist, and personalized recommendations.
- **PDF Sample Previews & Covers**: Automatic first-page PDF cover thumbnail generation and standalone 10% PDF sample preview builder (`pdf-lib` + `pdfjs-dist`).
- **Quick Add Books (free, no Storage)**: Admin → Catalogue & Orders → Quick Add Books. Paste `Title | Google Drive link | price | pages` lines and add many books at once; Drive share links are converted to direct-download links.
- **Free & Paid Digital Delivery**: Google Drive delivery for new books, UPI QR & UTR checkout, PayU payment links, WhatsApp booking, and promo codes.
- **Admin Console**: Catalog & file manager, order verification, promo codes, customer enquiries, and global/per-product payment controls.
- **PWA Support**: Offline-ready service worker and installable web app manifest.

## Add a book with Google Drive

1. In **Admin → Books & Catalogue**, choose Paid or Free and select the local PDF. The browser counts its pages and creates a first-page cover. It also generates a separate 10% sample for multi-page paid PDFs.
2. Upload the full PDF to Drive and paste its file link. Set paid PDFs to **Restricted** and free PDFs to **Anyone with the link**, with the **Viewer** role.
3. For a paid sample, download the generated sample and upload it as a separate Drive file. Set that file to **Anyone with the link** and paste its URL before publishing.
4. For a paid order, verify payment and share the full PDF with the buyer's email in Drive. In the store's **Orders** tab, enter the restricted file link and mark the order delivered. For an order with multiple PDFs, share an order folder containing only those files and enter its folder link.

New Drive books use Firestore for catalogue data and covers. The Add Book form runs without Firebase Storage or a Drive API connection. Existing Storage-backed books retain their delivery path.

Publish the updated `firestore.rules` to the Firestore database configured in `firebase.json` before deploying the updated storefront. The catalogue rules permit inline WebP/JPEG covers up to 64 KiB and canonical Drive links for separate samples.

## Local Development

```bash
npm install
npm run dev
```

Runs on `http://localhost:3000`.

## Scripts

- `npm run dev` — Start Vite dev server on port 3000
- `npm run build` — Build production bundle to `dist/`
- `npm run preview` — Preview production build locally
- `npm run lint` — Run TypeScript type checking (`tsc --noEmit`)
- `npm test` — Run unit test suite (`vitest`)

## Deploying to GitHub Pages

This repository includes `.github/workflows/deploy-pages.yml` for automatic deployment:

1. Push this project to a GitHub repository with a `main` branch.
2. Open **Settings → Pages** in your GitHub repository.
3. Under **Build and deployment → Source**, choose **GitHub Actions**.
4. In Firebase Console (**Authentication → Settings → Authorized domains**), add `<your-username>.github.io` so Google Sign-In works on your live GitHub Pages site.
