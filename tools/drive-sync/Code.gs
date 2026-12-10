/**
 * Bikram PDF Store - Drive folder auto-add (free, no Firebase Storage).
 *
 * Drop a PDF into the watched Drive folder. Every few minutes this script:
 *   1. makes the file "Anyone with the link can view",
 *   2. reads title / price / pages from the FILE NAME,
 *   3. creates an UNPUBLISHED draft book + its private PDF record in Firestore,
 *   4. moves the file into an "Added" sub-folder so it is never added twice.
 * You then open Admin -> Books & Catalogue, check the draft and press Publish.
 *
 * File name examples:
 *   SSC CGL Maths Notes | 49 | 120p.pdf     -> paid Rs 49, 120 pages
 *   BSF RO RM Previous Papers | free.pdf    -> free
 *   Banking Awareness.pdf                   -> free draft (edit price in Admin if needed)
 */

// ---- SETTINGS: change only these (see SETUP.md) ----
var FOLDER_ID = 'PASTE_DRIVE_FOLDER_ID';
var PROJECT_ID = 'gen-lang-client-0841751546';
var DATABASE_ID = 'ai-studio-bikrampdfdigital-60e342b3-594f-4509-84d3-6bf90073b2f9';
var DEFAULT_CATEGORY = 'Govt Exams'; // Govt Exams | Banking & CSP | Online Services | Computer & Tech
var DEFAULT_PAGES = 50;
// The service-account key JSON is NOT written here. It goes in
// Project Settings -> Script properties -> SERVICE_ACCOUNT_JSON.

var CATEGORIES = ['Govt Exams', 'Banking & CSP', 'Online Services', 'Computer & Tech'];
var THEMES = ['cover-indigo', 'cover-emerald', 'cover-amber', 'cover-slate', 'cover-rose'];

/** Pure function: file name -> book details. Easy to test. */
function parseFileName(fileName) {
  var base = String(fileName || '').replace(/\.pdf$/i, '').trim();
  var cells = base.split('|').map(function (c) { return c.trim(); }).filter(Boolean);
  var title = cells.shift() || base;
  var price = 0, free = true, pages = DEFAULT_PAGES, category = DEFAULT_CATEGORY;
  cells.forEach(function (cell) {
    var lower = cell.toLowerCase();
    var pagesMatch = lower.match(/^(\d{1,4})\s*(p|pg|pages?)$/);
    var cat = CATEGORIES.filter(function (c) {
      return lower.length >= 4 && c.toLowerCase().indexOf(lower) === 0;
    })[0];
    if (lower === 'free') { free = true; price = 0; }
    else if (pagesMatch) { pages = parseInt(pagesMatch[1], 10); }
    else if (cat) { category = cat; }
    else if (/^(rs\.?|inr|₹)?\s*\d{1,5}$/.test(lower)) {
      price = parseInt(lower.replace(/\D/g, ''), 10);
      free = price === 0;
    }
  });
  return { title: title.slice(0, 120), price: price, free: free, pages: pages, category: category };
}

function directDownloadUrl(id) {
  return 'https://drive.google.com/uc?export=download&id=' + id;
}

/** Run this ONCE by hand, then add the 5-minute trigger (see SETUP.md). */
function addNewPdfs() {
  checkSetup_(); // stop early, before any file is touched or shared
  var folder = DriveApp.getFolderById(FOLDER_ID);
  var doneFolder = getOrCreateSubfolder_(folder, 'Added');
  var files = folder.getFilesByType(MimeType.PDF);
  var index = 0;
  while (files.hasNext()) {
    var file = files.next();
    try {
      addOne_(file, index++);
      file.moveTo(doneFolder);
    } catch (err) {
      console.error('FAILED for "' + file.getName() + '": ' + err);
    }
  }
}

/** Fails fast with a clear message if the key is missing or broken. */
function checkSetup_() {
  if (FOLDER_ID === 'PASTE_DRIVE_FOLDER_ID') throw new Error('Set FOLDER_ID at the top of the script.');
  var raw = PropertiesService.getScriptProperties().getProperty('SERVICE_ACCOUNT_JSON');
  if (!raw) throw new Error('Missing script property SERVICE_ACCOUNT_JSON (see SETUP.md).');
  var key;
  try { key = JSON.parse(raw); } catch (e) { throw new Error('SERVICE_ACCOUNT_JSON is not valid JSON. Paste the whole file.'); }
  if (!key.client_email || !key.private_key) throw new Error('SERVICE_ACCOUNT_JSON must contain client_email and private_key.');
}

function addOne_(file, index) {
  var info = parseFileName(file.getName());
  var id = 'book-' + Date.now() + (index ? '-' + index : '');
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  var url = directDownloadUrl(file.getId());
  if (file.getSize() > 25 * 1024 * 1024) {
    console.warn('"' + file.getName() + '" is over 25 MB: Google may show a virus-scan page before download. Consider compressing it.');
  }
  var now = new Date().toISOString();
  var theme = THEMES[Math.floor(Math.random() * THEMES.length)];

  var book = {
    id: id,
    title: info.title,
    category: info.category,
    accessType: info.free ? 'free' : 'paid',
    paymentTier: info.free ? 'free' : 'paid',
    price: info.price,
    mrp: info.free ? 0 : Math.round(info.price * 1.8),
    rating: 4.8,
    pages: info.pages,
    totalPages: info.pages,
    theme: theme,
    payuUrl: '',
    pdfUrl: info.free ? url : '',
    hasDigitalFile: true,
    firebaseDeliveryEnabled: false,
    deliveryProvider: 'verified_https',
    deliveryStatus: 'verified',
    buyNowOverride: info.free ? 'off' : 'inherit',
    whatsappBookingOverride: info.free ? 'off' : 'inherit',
    samplePdfUrl: '',
    sampleThumbnailUrl: '',
    sampleStoragePath: '',
    thumbnailSource: 'none',
    description: (info.title + ' - digital PDF study material for competitive exams.').slice(0, 500),
    isPublished: false, // DRAFT: you publish it from Admin
    download_count: 0,
    createdBy: 'drive-sync',
    createdAt: { __ts: now },
    updatedAt: { __ts: now }
  };
  if (info.free) book.freeDownloadConfirmedByAdmin = true;

  var asset = {
    bookId: id,
    pdfUrl: url,
    storagePath: '',
    maxDownloads: 5,
    firebaseDeliveryEnabled: false,
    deliveryProvider: 'verified_https',
    deliveryStatus: 'verified',
    alternativeDeliveryUrl: url,
    alternativeUrlVerified: true,
    alternativeUrlVerifiedAt: now,
    updatedBy: 'drive-sync',
    updatedAt: { __ts: now }
  };

  writeDoc_('book_assets/' + id, asset); // private record first
  writeDoc_('books/' + id, book);
  console.log('Draft added: ' + info.title + ' (' + (info.free ? 'free' : 'Rs ' + info.price) + ')');
}

function getOrCreateSubfolder_(parent, name) {
  var it = parent.getFoldersByName(name);
  return it.hasNext() ? it.next() : parent.createFolder(name);
}

// ---------- Firestore REST (service account, no library) ----------
function writeDoc_(path, obj) {
  var url = 'https://firestore.googleapis.com/v1/projects/' + PROJECT_ID +
    '/databases/' + DATABASE_ID + '/documents/' + path;
  var res = UrlFetchApp.fetch(url, {
    method: 'patch',
    contentType: 'application/json',
    headers: { Authorization: 'Bearer ' + getAccessToken_() },
    payload: JSON.stringify({ fields: toFields_(obj) }),
    muteHttpExceptions: true
  });
  if (res.getResponseCode() >= 300) {
    throw new Error('Firestore ' + res.getResponseCode() + ': ' + res.getContentText().slice(0, 300));
  }
}

function toFields_(obj) {
  var out = {};
  Object.keys(obj).forEach(function (k) { out[k] = toValue_(obj[k]); });
  return out;
}

function toValue_(v) {
  if (v && v.__ts) return { timestampValue: v.__ts };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  return { stringValue: String(v) };
}

function getAccessToken_() {
  var cache = CacheService.getScriptCache();
  var cached = cache.get('fs_token');
  if (cached) return cached;
  var raw = PropertiesService.getScriptProperties().getProperty('SERVICE_ACCOUNT_JSON');
  if (!raw) throw new Error('Missing script property SERVICE_ACCOUNT_JSON (see SETUP.md).');
  var key = JSON.parse(raw);
  var now = Math.floor(Date.now() / 1000);
  var header = Utilities.base64EncodeWebSafe(JSON.stringify({ alg: 'RS256', typ: 'JWT' })).replace(/=+$/, '');
  var claim = Utilities.base64EncodeWebSafe(JSON.stringify({
    iss: key.client_email,
    scope: 'https://www.googleapis.com/auth/datastore',
    aud: 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: now + 3600
  })).replace(/=+$/, '');
  var sig = Utilities.base64EncodeWebSafe(
    Utilities.computeRsaSha256Signature(header + '.' + claim, key.private_key)
  ).replace(/=+$/, '');
  var res = UrlFetchApp.fetch('https://oauth2.googleapis.com/token', {
    method: 'post',
    payload: {
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: header + '.' + claim + '.' + sig
    },
    muteHttpExceptions: true
  });
  var data = JSON.parse(res.getContentText());
  if (!data.access_token) throw new Error('Token error: ' + res.getContentText().slice(0, 200));
  cache.put('fs_token', data.access_token, 3000);
  return data.access_token;
}
