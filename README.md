# Bikram PDF — Digital Bookstore

Lightweight, frontend-only React + Vite + Firebase digital bookstore for Govt Exams, Banking CSP, WB Board, and Online Services PDFs.

## Features

- **Storefront & Discovery**: Category navigation, multi-token search, price-tier collections, promotional banners, ratings/reviews, wishlist, and personalized recommendations.
- **PDF Sample Previews & Covers**: Automatic first-page PDF cover thumbnail generation and standalone 10% PDF sample preview builder (`pdf-lib` + `pdfjs-dist`).
- **Free & Paid Digital Delivery**: Direct Firebase Storage / verified HTTPS PDF delivery, UPI QR & UTR checkout, PayU payment links, WhatsApp booking, and promo codes.
- **Admin Console**: Catalog & file manager, order verification, promo codes, customer enquiries, and global/per-product payment controls.
- **PWA Support**: Offline-ready service worker and installable web app manifest.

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
