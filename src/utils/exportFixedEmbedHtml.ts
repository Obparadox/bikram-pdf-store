import {
  BookItem,
  DEFAULT_PAYMENT_SETTINGS,
  PaymentSettings,
  STORE_INFO,
  sanitizeBookForPublicCache,
} from '../data/storeData';

function escapeHtml(str: string): string {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Generates a standalone Flipkart-themed HTML file with the mobile-fixed
 * navigation menu and complete PayU + UPI deep-link + WhatsApp payment checkout
 * ready for Google Sites Embed.
 */
export function buildFixedGoogleSitesHtml(
  books: BookItem[],
  paymentSettings: PaymentSettings = DEFAULT_PAYMENT_SETTINGS
): string {
  const sanitizedBooks = books
    .filter((book) => book.isPublished !== false)
    .map((book) => sanitizeBookForPublicCache(book));
  const serializedBooks = JSON.stringify(sanitizedBooks, null, 2).replace(/</g, '\\u003c');
  const serializedPayment = JSON.stringify(paymentSettings, null, 2).replace(/</g, '\\u003c');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Bikram Purkait PDF Store — Flipkart-Style Digital Bookstore</title>
  <script src="https://cdn.tailwindcss.com/3.4.17"></script>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@600;700;800&display=swap" rel="stylesheet" />
  <style>
    body { font-family: 'DM Sans', -apple-system, BlinkMacSystemFont, sans-serif; background-color: #f1f3f6; }
    h1, h2, h3, .font-display { font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif; }
    .fk-blue { background-color: #2874f0; }
    .fk-blue-text { color: #2874f0; }
    .fk-yellow-text { color: #ffe500; }
    .fk-amber-btn { background-color: #ff9f00; }
    .fk-amber-btn:hover { background-color: #f39400; }
    .fk-buy-btn { background-color: #fb641b; }
    .fk-buy-btn:hover { background-color: #e85812; }
    .fk-green { background-color: #388e3c; }
    .cover-indigo { background: linear-gradient(135deg, #283593 0%, #2874f0 100%); }
    .cover-emerald { background: linear-gradient(135deg, #065f46 0%, #10b981 100%); }
    .cover-amber { background: linear-gradient(135deg, #92400e 0%, #f59e0b 100%); }
    .cover-slate { background: linear-gradient(135deg, #1e293b 0%, #475569 100%); }
    .cover-rose { background: linear-gradient(135deg, #9f1239 0%, #f43f5e 100%); }
    .no-scrollbar::-webkit-scrollbar { display: none; }
    .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
  </style>
</head>
<body class="text-slate-900 min-h-screen flex flex-col">
  <header class="fk-blue text-white sticky top-0 z-30 shadow-md">
    <div class="max-w-7xl mx-auto px-3 sm:px-6 h-14 md:h-16 flex items-center justify-between gap-3 md:gap-6">
      <div class="flex items-center gap-2 sm:gap-4 md:flex-1 min-w-0">
        <button id="mobileMenuOpenBtn" type="button" aria-label="Open navigation menu" aria-expanded="false" aria-controls="mobileNavDrawer" class="md:hidden inline-flex items-center justify-center min-h-[44px] min-w-[44px] -ml-1.5 rounded-xs text-white hover:bg-white/10 shrink-0">
          <svg class="w-6 h-6" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M4 6h16M4 12h16M4 18h16"/></svg>
        </button>
        <div class="shrink-0 leading-none whitespace-nowrap">
          <div class="text-lg sm:text-xl font-bold italic tracking-tight">Bikram <span class="fk-yellow-text">PDF</span></div>
          <div class="text-[10px] italic text-blue-100 mt-0.5">Explore <span class="fk-yellow-text font-semibold">Digital +</span></div>
        </div>
        <div class="hidden md:block relative flex-1 max-w-xl ml-2">
          <input id="searchInput" type="search" placeholder="Search for PDF books, exam notes and guides..." class="w-full h-10 pl-3.5 pr-9 text-sm rounded-xs bg-white text-slate-900 placeholder-slate-500 shadow-xs focus:outline-none" />
          <svg class="w-4 h-4 fk-blue-text absolute right-3 top-3 pointer-events-none" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-4.35-4.35M17 11A6 6 0 115 11a6 6 0 0112 0z"/></svg>
        </div>
      </div>

      <div class="flex items-center gap-1.5 sm:gap-3 shrink-0">
        <button id="mobileSearchToggleBtn" type="button" aria-label="Toggle search" aria-expanded="false" class="md:hidden inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-xs text-white hover:bg-white/10">
          <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-4.35-4.35M17 11A6 6 0 115 11a6 6 0 0112 0z"/></svg>
        </button>
        <button id="openCartBtn" type="button" class="inline-flex items-center gap-1.5 min-h-[44px] md:min-h-[38px] px-3 py-1.5 rounded-xs text-xs sm:text-sm font-semibold text-white hover:bg-blue-700/60 transition whitespace-nowrap">
          <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z"/></svg>
          <span>Cart (<span id="cartCount">0</span>)</span>
        </button>
      </div>
    </div>

    <div id="mobileSearchBar" class="hidden md:hidden px-3 pb-3 pt-0.5 fk-blue border-t border-white/15">
      <input id="mobileSearchInput" type="search" placeholder="Search PDF books, exam notes and guides..." class="w-full min-h-[44px] px-3.5 py-2 text-sm rounded-xs bg-white text-slate-900 placeholder-slate-500 focus:outline-none" />
    </div>
  </header>

  <nav class="bg-white border-b border-slate-200 shadow-2xs">
    <div class="max-w-7xl mx-auto px-3 sm:px-6 flex items-center justify-between gap-2 overflow-x-auto no-scrollbar">
      <div id="categoryFilters" class="flex items-center gap-1 sm:gap-4"></div>
      <a href="#servicesSection" class="min-h-[44px] inline-flex items-center whitespace-nowrap shrink-0 px-3 py-2.5 text-xs sm:text-sm font-semibold text-emerald-700 hover:text-emerald-800 border-b-2 border-transparent">
        Digital &amp; CSP Services
      </a>
    </div>
  </nav>

  <div id="mobileNavDrawer" class="hidden fixed inset-0 z-50 md:hidden" role="dialog" aria-modal="true" aria-label="Mobile Navigation">
    <div id="mobileNavBackdrop" class="fixed inset-0 bg-slate-900/60"></div>
    <aside class="relative w-[84vw] max-w-xs bg-white h-full shadow-2xl flex flex-col">
      <div class="fk-blue text-white px-4 h-14 flex items-center justify-between">
        <div class="leading-none">
          <div class="text-lg font-bold italic">Bikram <span class="fk-yellow-text">PDF</span></div>
          <div class="text-[10px] italic text-blue-100 mt-0.5">Explore <span class="fk-yellow-text font-semibold">Digital +</span></div>
        </div>
        <button id="mobileMenuCloseBtn" type="button" aria-label="Close navigation menu" class="inline-flex items-center justify-center min-h-[44px] min-w-[44px] -mr-2 rounded-xs hover:bg-white/10">
          <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12"/></svg>
        </button>
      </div>
      <div class="p-3.5 border-b border-slate-200 bg-[#f1f3f6]">
        <input id="drawerSearchInput" type="search" placeholder="Search PDF books..." class="w-full min-h-[44px] px-3.5 py-2 text-sm rounded-xs border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#2874f0]" />
      </div>
      <div id="mobileDrawerLinks" class="flex-1 overflow-y-auto divide-y divide-slate-100"></div>
      <div class="p-4 border-t border-slate-200 bg-[#f1f3f6] space-y-2">
        <a href="#servicesSection" id="mobileServicesLink" class="flex items-center justify-between min-h-[44px] px-3 rounded-xs text-sm font-semibold text-emerald-700 bg-white border border-slate-200">
          <span>Digital &amp; CSP Services</span>
          <span>&rarr;</span>
        </a>
        <a href="${STORE_INFO.phoneHref}" class="flex items-center justify-center min-h-[44px] px-3 rounded-xs text-sm font-bold text-white fk-green">
          Call ${escapeHtml(STORE_INFO.phoneDisplay)}
        </a>
      </div>
    </aside>
  </div>

  <main class="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 py-4 space-y-4">
    <section class="bg-gradient-to-r from-[#2874f0] via-[#1e5bc6] to-[#172337] text-white rounded-xs p-5 sm:p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div class="space-y-1.5 max-w-2xl">
        <div class="text-[11px] font-semibold uppercase tracking-wider text-blue-100">
          <span>Bikram Purkait Digital Store</span> &middot; <span class="fk-yellow-text">PayU &amp; UPI Instant Checkout</span>
        </div>
        <h1 class="text-xl sm:text-2xl font-bold">Best-Selling Exam Notes &amp; Digital Handbooks</h1>
        <p class="text-xs sm:text-sm text-blue-100">Curated PDF guides for Govt Exams, Banking CSP, and Online Portal work. Instant PayU, UPI, or WhatsApp checkout with direct PDF delivery.</p>
      </div>
      <div class="bg-white/10 border border-white/20 rounded-xs px-4 py-2.5 text-xs space-y-0.5 shrink-0">
        <div class="font-semibold text-white">100% Digital PDFs</div>
        <div class="text-blue-100">Pay via UPI, PayU, Card or NetBanking</div>
      </div>
    </section>

    <section class="bg-white rounded-xs shadow-xs border border-slate-200">
      <div class="px-4 sm:px-5 py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 id="catalogHeading" class="text-base sm:text-lg font-bold text-slate-900">All PDF Books</h2>
          <p class="text-xs text-slate-500">Click any book to view details or pay instantly via PayU / UPI</p>
        </div>
        <span id="resultCount" class="text-xs font-medium text-slate-500"></span>
      </div>
      <div id="bookGrid" class="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"></div>
    </section>

    <section id="servicesSection" class="bg-white rounded-xs shadow-xs border border-slate-200">
      <div class="px-4 sm:px-5 py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 class="text-base sm:text-lg font-bold text-slate-900">Digital, PVC Printing &amp; Banking CSP Services</h2>
          <p class="text-xs text-slate-500">Available at Shop No 0054, Purkait Bhavan, Gumki &middot; Call or WhatsApp ${escapeHtml(STORE_INFO.phoneDisplay)}</p>
        </div>
        <span class="text-xs font-semibold text-emerald-700">${escapeHtml(STORE_INFO.certification)}</span>
      </div>
      <div id="servicesGrid" class="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"></div>
    </section>
  </main>

  <footer class="bg-[#172337] text-slate-300 mt-8">
    <div class="max-w-7xl mx-auto px-4 sm:px-6 pt-7 pb-6 space-y-6">
      <div class="border-b border-slate-700/80 pb-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div class="space-y-1 max-w-xl">
          <h2 class="text-sm sm:text-base font-bold text-white">Get New PDF Release Alerts</h2>
          <p class="text-xs sm:text-sm text-slate-300">Subscribe by email to be notified whenever new exam notes, Banking CSP guides, and portal checklists are released.</p>
        </div>
        <div class="w-full lg:w-auto lg:min-w-[400px] space-y-2">
          <form id="newsletterForm" class="flex flex-col sm:flex-row gap-2">
            <input id="newsletterEmail" type="email" required placeholder="Enter your email address" class="flex-1 min-h-[44px] px-3.5 py-2 text-sm rounded-xs bg-white text-slate-900 placeholder-slate-500 focus:outline-none" />
            <button type="submit" class="min-h-[44px] px-5 py-2 rounded-xs text-xs sm:text-sm font-bold text-white fk-buy-btn whitespace-nowrap">Subscribe</button>
          </form>
          <p id="newsletterMsg" class="hidden text-xs font-medium"></p>
        </div>
      </div>
      <div class="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
        <div>
          <div class="font-semibold text-white">${escapeHtml(STORE_INFO.fullStoreName)}</div>
          <p class="text-slate-400 mt-0.5">${escapeHtml(STORE_INFO.address)}</p>
        </div>
        <div class="sm:text-right">
          <div class="text-white font-medium">Support: ${escapeHtml(STORE_INFO.phoneDisplay)}</div>
          <div class="text-slate-400 mt-0.5">Secure Payments via PayU Custom Links &amp; UPI</div>
        </div>
      </div>
    </div>
  </footer>

  <div id="modalOverlay" class="hidden fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
    <div class="bg-white rounded-xs max-w-lg w-full p-5 sm:p-6 shadow-2xl space-y-4">
      <div class="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
        <div>
          <span id="modalCategory" class="text-[11px] font-semibold uppercase tracking-wider fk-blue-text"></span>
          <h3 id="modalTitle" class="text-lg font-bold text-slate-900 mt-0.5"></h3>
        </div>
        <button id="closeModalBtn" type="button" class="text-slate-400 hover:text-slate-700 p-1">
          <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12"/></svg>
        </button>
      </div>
      <p id="modalDesc" class="text-sm text-slate-600 leading-relaxed"></p>
      <div class="flex items-center justify-between bg-slate-50 rounded-xs p-3 border border-slate-200">
        <div class="text-xs text-slate-600"><strong id="modalPages" class="text-slate-900"></strong> pages &middot; Instant PDF</div>
        <div class="flex items-baseline gap-2">
          <span id="modalPrice" class="text-xl font-bold text-slate-900"></span>
          <span id="modalMrp" class="text-xs text-slate-400 line-through"></span>
          <span id="modalDiscount" class="text-xs font-semibold text-emerald-700"></span>
        </div>
      </div>
      <div id="modalPayuBox" class="space-y-2.5"></div>
    </div>
  </div>

  <div id="cartOverlay" class="hidden fixed inset-0 z-50 bg-slate-900/60 flex justify-end">
    <div class="bg-white w-full max-w-md h-full flex flex-col shadow-2xl">
      <div class="fk-blue text-white px-5 py-4 flex items-center justify-between">
        <h3 class="text-base font-bold">My PDF Cart</h3>
        <button id="closeCartBtn" type="button" class="text-white/80 hover:text-white text-sm font-medium">Close</button>
      </div>
      <div id="cartItems" class="flex-1 overflow-y-auto p-4 space-y-3 bg-[#f1f3f6]"></div>
      <div id="cartFooter" class="p-4 bg-white border-t border-slate-200 space-y-2"></div>
    </div>
  </div>

  <script>
    const DEFAULT_BOOKS = ${serializedBooks};
    const PAYMENT_SETTINGS = ${serializedPayment};
    const SERVICES = [
      { title: 'PAN Card Number & Reprint Assistance', badge: 'NSDL CSP', desc: 'Help with finding existing PAN details, new NSDL PAN applications, corrections, and physical PAN reprint orders.', tag: 'Online Portal Help' },
      { title: 'Voter ID Assistance & Reprint Help', badge: 'EPIC Support', desc: 'Assistance with lost Voter ID tracking, e-EPIC PDF download support, and name or address corrections.', tag: 'Document Support' },
      { title: 'PVC Card Printing & Lamination', badge: 'Ration & ID', desc: 'Durable PVC card printing and lamination for Ration Cards, ID cards, and everyday official documents.', tag: 'In-Shop Printing' },
      { title: 'Banking CSP, Recharge & Bill Pay', badge: 'Spice Money', desc: 'AEPS cash withdrawal and deposit, Axis Bank CSP services, mobile/DTH recharges, and electricity/gas bill payments.', tag: 'PayU & Cash Accepted' }
    ];
    let books = DEFAULT_BOOKS.map(b => ({ ...b }));
    let cartIds = [];
    let activeCategory = 'All';
    let searchQuery = '';

    function esc(s) { return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
    function getCats() { return ['All', ...Array.from(new Set(books.map(b => b.category)))]; }

    function setDrawer(open) {
      const d = document.getElementById('mobileNavDrawer');
      const btn = document.getElementById('mobileMenuOpenBtn');
      d.classList.toggle('hidden', !open);
      btn.setAttribute('aria-expanded', String(open));
      document.body.style.overflow = open ? 'hidden' : '';
    }

    function renderCategories() {
      const cats = getCats();
      document.getElementById('categoryFilters').innerHTML = cats.map(c => {
        const active = c === activeCategory;
        return '<button type="button" data-category="' + esc(c) + '" class="cat-btn min-h-[44px] whitespace-nowrap shrink-0 px-3 py-2.5 text-xs sm:text-sm border-b-2 transition ' + (active ? 'fk-blue-text border-[#2874f0] font-semibold' : 'text-slate-700 border-transparent hover:text-[#2874f0] font-medium') + '">' + esc(c === 'All' ? 'All Books' : c) + '</button>';
      }).join('');
      document.getElementById('mobileDrawerLinks').innerHTML = cats.map(c => {
        const active = c === activeCategory;
        const count = c === 'All' ? books.length : books.filter(b => b.category === c).length;
        return '<button type="button" data-category="' + esc(c) + '" class="cat-btn w-full min-h-[48px] px-4 py-2.5 flex items-center justify-between text-left text-sm ' + (active ? 'bg-blue-50 fk-blue-text font-semibold' : 'text-slate-800 font-medium') + '"><span>' + esc(c === 'All' ? 'All Books' : c) + '</span><span class="text-xs text-slate-500">' + count + '</span></button>';
      }).join('');
    }

    function renderBooks() {
      const q = searchQuery.trim().toLowerCase();
      const filtered = books.filter(b => (activeCategory === 'All' || b.category === activeCategory) && (!q || b.title.toLowerCase().includes(q) || b.description.toLowerCase().includes(q) || b.category.toLowerCase().includes(q)));
      document.getElementById('catalogHeading').textContent = activeCategory === 'All' ? 'All PDF Books' : activeCategory;
      document.getElementById('resultCount').textContent = filtered.length + ' ' + (filtered.length === 1 ? 'book' : 'books');
      const grid = document.getElementById('bookGrid');
      if (!filtered.length) { grid.innerHTML = '<div class="col-span-full py-10 text-center text-sm text-slate-600">No PDF books found.</div>'; return; }
      grid.innerHTML = filtered.map(b => {
        const mrp = b.mrp > b.price ? b.mrp : Math.round(b.price * 1.8);
        const pct = Math.round(((mrp - b.price) / mrp) * 100);
        return '<article class="bg-white border border-slate-200 rounded-xs hover:shadow-md transition flex flex-col justify-between p-3.5">' +
          '<div>' +
            '<div data-action="buy" data-id="' + esc(b.id) + '" class="' + esc(b.theme || 'cover-indigo') + ' rounded-xs p-4 text-white h-40 flex flex-col justify-between cursor-pointer">' +
              '<div><span class="text-[10px] font-bold uppercase tracking-wider bg-black/25 px-2 py-0.5 rounded-xs">PDF</span></div>' +
              '<div><div class="text-[10px] uppercase tracking-wider text-white/80">' + esc(b.category) + '</div><h3 class="text-sm font-bold leading-snug line-clamp-2 mt-0.5">' + esc(b.title) + '</h3></div>' +
            '</div>' +
            '<div class="mt-3 space-y-1.5">' +
              '<h3 data-action="buy" data-id="' + esc(b.id) + '" class="text-sm font-medium text-slate-900 hover:text-[#2874f0] cursor-pointer line-clamp-2">' + esc(b.title) + '</h3>' +
              '<div class="text-[11px] text-slate-500">' + esc(b.pages) + ' Pages &middot; Digital Download</div>' +
              '<div class="flex items-center gap-2"><span class="inline-flex items-center px-1.5 py-0.5 rounded-xs text-[11px] font-bold text-white fk-green">' + esc(b.rating || 4.8) + ' &#9733;</span><span class="text-[11px] font-semibold text-emerald-700">' + (b.payuUrl ? 'PayU Instant' : 'PayU / UPI / WhatsApp') + '</span></div>' +
              '<div class="flex items-baseline gap-2 pt-0.5"><span class="text-base font-bold text-slate-900">&#8377;' + esc(b.price) + '</span><span class="text-xs text-slate-400 line-through">&#8377;' + esc(mrp) + '</span><span class="text-xs font-semibold text-emerald-700">' + pct + '% off</span></div>' +
            '</div>' +
          '</div>' +
          '<div class="grid grid-cols-2 gap-2 mt-3.5">' +
            '<button type="button" data-action="cart" data-id="' + esc(b.id) + '" class="min-h-[42px] py-2 px-2 rounded-xs text-xs font-bold text-white fk-amber-btn transition">ADD TO CART</button>' +
            '<button type="button" data-action="buy" data-id="' + esc(b.id) + '" class="min-h-[42px] py-2 px-2 rounded-xs text-xs font-bold text-white fk-buy-btn transition">BUY NOW</button>' +
          '</div>' +
        '</article>';
      }).join('');
    }

    function renderServices() {
      const waNum = (PAYMENT_SETTINGS.whatsappNumber || '${STORE_INFO.whatsappNumber}').replace(/\\D/g, '');
      document.getElementById('servicesGrid').innerHTML = SERVICES.map(s => {
        const wa = 'https://wa.me/' + waNum + '?text=' + encodeURIComponent('Hello Bikram, I would like to enquire about: ' + s.title);
        return '<article class="border border-slate-200 rounded-xs p-4 flex flex-col justify-between gap-3 bg-slate-50/40">' +
          '<div class="space-y-2"><div class="flex items-center justify-between gap-2 text-[11px]"><span class="font-bold uppercase tracking-wider fk-blue-text">' + esc(s.badge) + '</span><span class="font-medium text-emerald-700">' + esc(s.tag) + '</span></div><h3 class="text-sm font-bold text-slate-900">' + esc(s.title) + '</h3><p class="text-xs text-slate-600 leading-relaxed">' + esc(s.desc) + '</p></div>' +
          '<div class="grid grid-cols-2 gap-2 pt-1"><a href="${STORE_INFO.phoneHref}" class="min-h-[42px] flex items-center justify-center py-2 px-2 rounded-xs text-xs font-bold border border-slate-300 bg-white text-slate-800">CALL SHOP</a><a href="' + wa + '" target="_blank" rel="noopener noreferrer" class="min-h-[42px] flex items-center justify-center py-2 px-2 rounded-xs text-xs font-bold text-white fk-green">WHATSAPP</a></div>' +
        '</article>';
      }).join('');
    }

    function openBookModal(id) {
      const b = books.find(x => x.id === id);
      if (!b) return;
      const mrp = b.mrp > b.price ? b.mrp : Math.round(b.price * 1.8);
      const pct = Math.round(((mrp - b.price) / mrp) * 100);
      document.getElementById('modalCategory').textContent = b.category;
      document.getElementById('modalTitle').textContent = b.title;
      document.getElementById('modalDesc').textContent = b.description;
      document.getElementById('modalPages').textContent = b.pages;
      document.getElementById('modalPrice').textContent = '₹' + b.price;
      document.getElementById('modalMrp').textContent = '₹' + mrp;
      document.getElementById('modalDiscount').textContent = pct + '% off';
      const payuLink = b.payuUrl || PAYMENT_SETTINGS.defaultPayuUrl;
      const waNum = (PAYMENT_SETTINGS.whatsappNumber || '${STORE_INFO.whatsappNumber}').replace(/\\D/g, '');
      const waOrderUrl = 'https://wa.me/' + waNum + '?text=' + encodeURIComponent('Hello Bikram, I want to buy PDF: ' + b.title + ' (Rs.' + b.price + '). Please send payment link / PDF.');
      let html = '';
      if (payuLink) {
        html += '<a href="' + esc(payuLink) + '" target="_blank" rel="noopener noreferrer" class="block w-full text-center py-2.5 px-4 rounded-xs text-sm font-bold text-white fk-buy-btn">PAY ₹' + esc(b.price) + ' VIA PAYU</a>';
      }
      if (PAYMENT_SETTINGS.upiId) {
        const upiUrl = 'upi://pay?pa=' + encodeURIComponent(PAYMENT_SETTINGS.upiId) + '&pn=' + encodeURIComponent(PAYMENT_SETTINGS.merchantName || 'Bikram Purkait Digital Store') + '&am=' + Number(b.price).toFixed(2) + '&cu=INR&tn=' + encodeURIComponent(b.title);
        html += '<a href="' + upiUrl + '" class="block w-full text-center py-2.5 px-4 rounded-xs text-sm font-bold text-white fk-blue">PAY ₹' + esc(b.price) + ' VIA UPI APP (' + esc(PAYMENT_SETTINGS.upiId) + ')</a>';
      }
      html += '<a href="' + waOrderUrl + '" target="_blank" rel="noopener noreferrer" class="block w-full text-center py-2.5 px-4 rounded-xs text-sm font-bold text-white fk-green">ORDER VIA WHATSAPP</a>';
      document.getElementById('modalPayuBox').innerHTML = html;
      document.getElementById('modalOverlay').classList.remove('hidden');
    }

    function renderCart() {
      const items = cartIds.map(id => books.find(b => b.id === id)).filter(Boolean);
      const c = document.getElementById('cartItems');
      const f = document.getElementById('cartFooter');
      if (!items.length) { c.innerHTML = '<div class="bg-white p-6 rounded-xs text-center text-sm text-slate-600">Your PDF Cart is empty.</div>'; f.innerHTML = ''; return; }
      const total = items.reduce((s, b) => s + Number(b.price || 0), 0);
      const waNum = (PAYMENT_SETTINGS.whatsappNumber || '${STORE_INFO.whatsappNumber}').replace(/\\D/g, '');
      const waOrderUrl = 'https://wa.me/' + waNum + '?text=' + encodeURIComponent('Hello Bikram, I want to buy these PDFs (Total Rs.' + total + '):\\n' + items.map((b,i) => (i+1)+'. '+b.title+' (Rs.'+b.price+')').join('\\n'));
      c.innerHTML = items.map(b => '<div class="bg-white p-3.5 rounded-xs border border-slate-200 flex items-center justify-between gap-3"><div><div class="text-sm font-semibold text-slate-900">' + esc(b.title) + '</div><div class="text-xs text-slate-500">₹' + esc(b.price) + '</div></div><button type="button" data-remove="' + esc(b.id) + '" class="text-xs text-rose-600 font-medium">Remove</button></div>').join('');
      let footerHtml = '<div class="flex justify-between text-sm font-bold"><span>Total</span><span>₹' + total + '</span></div>';
      if (PAYMENT_SETTINGS.defaultPayuUrl) {
        footerHtml += '<a href="' + esc(PAYMENT_SETTINGS.defaultPayuUrl) + '" target="_blank" rel="noopener noreferrer" class="block w-full text-center py-2.5 px-4 rounded-xs text-xs font-bold text-white fk-buy-btn">PAY ₹' + total + ' VIA PAYU</a>';
      }
      footerHtml += '<a href="' + waOrderUrl + '" target="_blank" rel="noopener noreferrer" class="block w-full text-center py-2.5 px-4 rounded-xs text-xs font-bold text-white fk-green">CHECKOUT VIA WHATSAPP</a>';
      f.innerHTML = footerHtml;
    }

    document.getElementById('mobileMenuOpenBtn').addEventListener('click', () => setDrawer(true));
    document.getElementById('mobileMenuCloseBtn').addEventListener('click', () => setDrawer(false));
    document.getElementById('mobileNavBackdrop').addEventListener('click', () => setDrawer(false));
    document.getElementById('mobileServicesLink').addEventListener('click', () => setDrawer(false));
    document.getElementById('mobileSearchToggleBtn').addEventListener('click', () => {
      const bar = document.getElementById('mobileSearchBar');
      const hidden = bar.classList.toggle('hidden');
      document.getElementById('mobileSearchToggleBtn').setAttribute('aria-expanded', String(!hidden));
      if (!hidden) document.getElementById('mobileSearchInput').focus();
    });
    ['searchInput', 'mobileSearchInput', 'drawerSearchInput'].forEach(id => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('input', e => {
        searchQuery = e.target.value;
        ['searchInput', 'mobileSearchInput', 'drawerSearchInput'].forEach(otherId => {
          const other = document.getElementById(otherId);
          if (other && other !== el) other.value = searchQuery;
        });
        renderBooks();
      });
    });
    document.addEventListener('click', e => {
      const cat = e.target.closest('.cat-btn');
      if (cat) { activeCategory = cat.getAttribute('data-category'); renderCategories(); renderBooks(); setDrawer(false); return; }
      const act = e.target.closest('[data-action]');
      if (act) {
        const a = act.getAttribute('data-action');
        const id = act.getAttribute('data-id');
        if (a === 'buy') openBookModal(id);
        if (a === 'cart' && !cartIds.includes(id)) { cartIds.push(id); document.getElementById('cartCount').textContent = String(cartIds.length); }
        return;
      }
      const rm = e.target.closest('[data-remove]');
      if (rm) { const id = rm.getAttribute('data-remove'); cartIds = cartIds.filter(x => x !== id); document.getElementById('cartCount').textContent = String(cartIds.length); renderCart(); }
    });
    document.getElementById('openCartBtn').addEventListener('click', () => { renderCart(); document.getElementById('cartOverlay').classList.remove('hidden'); });
    document.getElementById('closeCartBtn').addEventListener('click', () => document.getElementById('cartOverlay').classList.add('hidden'));
    document.getElementById('closeModalBtn').addEventListener('click', () => document.getElementById('modalOverlay').classList.add('hidden'));
    document.getElementById('newsletterForm').addEventListener('submit', e => {
      e.preventDefault();
      const input = document.getElementById('newsletterEmail');
      const msg = document.getElementById('newsletterMsg');
      const email = input.value.trim().toLowerCase();
      msg.classList.remove('hidden', 'text-rose-300', 'text-emerald-300', 'text-blue-200');
      if (!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email)) {
        msg.textContent = 'Please enter a valid email address.';
        msg.classList.add('text-rose-300');
        return;
      }
      try {
        const list = JSON.parse(localStorage.getItem('${STORE_INFO.subscribersStorageKey}') || '[]');
        if (list.some(s => s.email === email)) {
          msg.textContent = email + ' is already subscribed for new PDF alerts.';
          msg.classList.add('text-blue-200');
          return;
        }
        list.unshift({ email, subscribedAt: new Date().toISOString() });
        localStorage.setItem('${STORE_INFO.subscribersStorageKey}', JSON.stringify(list));
      } catch (err) {}
      input.value = '';
      msg.textContent = 'Subscribed ' + email + ' — you will receive new PDF release alerts.';
      msg.classList.add('text-emerald-300');
    });
    renderCategories(); renderBooks(); renderServices();
  </script>
</body>
</html>`;
}
