/**
 * Bikram PDF Store - automatic UPI payment check (free, no payment gateway).
 *
 * Every few minutes this script reads your BANK's "money received" emails in Gmail and
 * matches them with orders that are waiting for verification:
 *   - same UTR / reference number the customer typed at checkout, AND
 *   - same amount as the order total.
 * On a match the order becomes "payment verified". A single-book order is also marked
 * delivered with the book's Drive link. Orders with several books stay "verified" and
 * wait for you to paste one folder link (same as today).
 *
 * Safety rules built in:
 *   - Only emails from your bank's domain AND with a passing DKIM check are trusted,
 *     so a customer cannot fake a "credited" email.
 *   - A UTR can verify only one order, ever.
 *   - Amount must match exactly. Anything unclear is left for you to check by hand.
 */

// ---- SETTINGS: change only these (see SETUP.md) ----
var PROJECT_ID = 'gen-lang-client-0841751546';
var DATABASE_ID = 'ai-studio-bikrampdfdigital-60e342b3-594f-4509-84d3-6bf90073b2f9';
var BANK_DOMAINS = ['hdfcbank.net'];   // domain(s) your bank sends alerts from, e.g. 'sbi.co.in'
var LOOKBACK_DAYS = 3;                  // how many days of emails to look at
var REQUIRE_DKIM = true;                // keep true. Turn off only for testing.
var AUTO_DELIVER_SINGLE_BOOK = true;    // false = only verify payment, you deliver by hand
// The service-account key goes in Script properties -> SERVICE_ACCOUNT_JSON (same as Drive sync).

/** Pure: reads a bank email text. Returns { amount, utr } or null if it is not a credit alert. */
function parseCreditEmail(text) {
  var t = String(text || '').replace(/\s+/g, ' ');
  var lower = t.toLowerCase();
  if (!/credit|received|deposited/.test(lower)) return null;
  if (/debit/.test(lower)) return null; // paying money out, or a mixed alert: never trust
  var amt = t.match(/(?:rs\.?|inr|₹)\s*([\d,]+(?:\.\d{1,2})?)/i);
  var utr = t.match(/(?:upi|utr|rrn|ref(?:erence)?(?:\s*(?:no|number|id))?)[^0-9]{0,40}(\d{12})\b/i);
  if (!amt || !utr) return null;
  var amount = parseFloat(amt[1].replace(/,/g, ''));
  if (!(amount > 0)) return null;
  return { amount: amount, utr: utr[1] };
}

/** Pure: digits only, so "UTR 4123 5678 9012" equals "412356789012". */
function normalizeUtr(value) {
  return String(value || '').replace(/\D/g, '');
}

/** Pure: Drive download or share link -> the viewer link the store already uses for delivery. */
function toDriveViewUrl(url) {
  var m = String(url || '').match(/[?&]id=([\w-]{10,})/) || String(url || '').match(/\/file\/d\/([\w-]{10,})/);
  return m ? 'https://drive.google.com/file/d/' + m[1] + '/view' : '';
}

/** Pure: is this email from an allowed bank domain, and (if required) does its DKIM check pass for that domain? */
function isTrustedBankMail(rawHeadersText, fromHeader, bankDomains, requireDkim) {
  var from = String(fromHeader || '').trim().toLowerCase();
  var addr = (from.match(/<([^>]+)>/) || [null, from])[1].trim();
  var domainOf = function (d) { return d.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); };
  var fromOk = bankDomains.some(function (d) {
    return new RegExp('@(?:[\\w-]+\\.)*' + domainOf(d) + '$').test(addr);
  });
  if (!fromOk) return false;
  if (!requireDkim) return true;
  var m = String(rawHeadersText || '').match(/Authentication-Results:[\s\S]*?(?:\r?\n(?=\S)|$)/i);
  var auth = m ? m[0].toLowerCase() : '';
  return bankDomains.some(function (d) {
    return new RegExp('dkim=pass[^;]*header\\.[id]=@?(?:[\\w-]+\\.)*' + domainOf(d) + '(?![\\w.-])').test(auth);
  });
}

/** Run by the 5-minute trigger. */
function checkPayments() {
  checkSetup_();
  var pending = listPendingUpiOrders_();
  if (!pending.length) return;
  var threads = GmailApp.search('newer_than:' + LOOKBACK_DAYS + 'd (' +
    BANK_DOMAINS.map(function (d) { return 'from:' + d; }).join(' OR ') + ')', 0, 50);
  threads.forEach(function (thread) {
    thread.getMessages().forEach(function (msg) {
      try {
        var raw = msg.getRawContent();
        var headEnd = raw.search(/\r?\n\r?\n/);
        var head = headEnd > 0 ? raw.slice(0, headEnd) : raw.slice(0, 8000);
        if (!isTrustedBankMail(head, msg.getFrom(), BANK_DOMAINS, REQUIRE_DKIM)) return;
        var credit = parseCreditEmail(msg.getPlainBody());
        if (!credit) return;
        handleCredit_(credit, pending);
      } catch (err) {
        console.error('Mail skipped: ' + err);
      }
    });
  });
}

function handleCredit_(credit, pending) {
  var order = pending.filter(function (o) {
    return normalizeUtr(o.utr) === credit.utr && Math.abs(o.total - credit.amount) < 0.005;
  })[0];
  if (!order) return; // no order yet, or amount differs: leave it
  if (isUtrAlreadyUsed_(credit.utr)) {
    console.warn('UTR ' + credit.utr + ' was already used on a verified order. Order ' + order.id + ' left for manual check.');
    return;
  }
  var link = '';
  if (AUTO_DELIVER_SINGLE_BOOK && order.itemIds.length === 1) {
    link = toDriveViewUrl(getAssetUrl_(order.itemIds[0]));
  }
  var fields = {
    paymentStatus: 'verified',
    gatewayTxnId: credit.utr,
    paymentVerifiedAt: { __ts: new Date().toISOString() },
    adminNote: ('Auto-verified from bank credit email. UTR ' + credit.utr).slice(0, 300),
    updatedAt: { __ts: new Date().toISOString() }
  };
  if (link) { fields.status = 'verified_delivered'; fields.pdfDeliveryLink = link; }
  // updateTime precondition = nobody changed the order while we worked (no double processing).
  patchDoc_('orders/' + order.id, fields, order.updateTime);
  order.done = true;
  pending.splice(pending.indexOf(order), 1);
  var now = new Date().toISOString();
  writeEvent_({
    eventId: 'evt-auto-' + order.id + '-' + Date.now(),
    orderId: order.id,
    userId: order.userId,
    eventType: 'admin_payment_verified',
    actorRole: 'system',
    message: ('Payment auto-verified from bank email (UTR ' + credit.utr + ', Rs ' + credit.amount + ')' +
      (link ? ' and delivered.' : '.')).slice(0, 300),
    createdAt: { __ts: now }
  });
  console.log('Order ' + order.id + ' verified' + (link ? ' and delivered' : ''));
}

function checkSetup_() {
  var raw = PropertiesService.getScriptProperties().getProperty('SERVICE_ACCOUNT_JSON');
  if (!raw) throw new Error('Missing script property SERVICE_ACCOUNT_JSON (see SETUP.md).');
  var key;
  try { key = JSON.parse(raw); } catch (e) { throw new Error('SERVICE_ACCOUNT_JSON is not valid JSON. Paste the whole file.'); }
  if (!key.client_email || !key.private_key) throw new Error('SERVICE_ACCOUNT_JSON must contain client_email and private_key.');
  if (!BANK_DOMAINS.length) throw new Error('Set BANK_DOMAINS at the top of the script.');
}

// ---------- Firestore (REST + service account) ----------
function base_() {
  return 'https://firestore.googleapis.com/v1/projects/' + PROJECT_ID + '/databases/' + DATABASE_ID + '/documents';
}

function listPendingUpiOrders_() {
  var rows = query_({
    from: [{ collectionId: 'orders' }],
    where: { fieldFilter: { field: { fieldPath: 'status' }, op: 'EQUAL', value: { stringValue: 'pending_verification' } } },
    limit: 200
  });
  return rows.filter(function (r) { return r.document; }).map(function (r) {
    var f = r.document.fields || {};
    var items = (f.items && f.items.arrayValue && f.items.arrayValue.values) || [];
    return {
      id: r.document.name.split('/').pop(),
      updateTime: r.document.updateTime,
      userId: str_(f.userId),
      method: str_(f.paymentMethod),
      payStatus: str_(f.paymentStatus),
      utr: str_(f.utrReference),
      total: num_(f.totalAmount),
      itemIds: items.map(function (v) { return str_(v.mapValue.fields.id); })
    };
  }).filter(function (o) {
    return o.method === 'UPI' && o.payStatus !== 'verified' && normalizeUtr(o.utr).length === 12;
  });
}

function isUtrAlreadyUsed_(utr) {
  // Matches however the customer typed it (spaces etc.) by checking the verified orders' UTRs.
  var rows = query_({
    from: [{ collectionId: 'orders' }],
    where: { fieldFilter: { field: { fieldPath: 'paymentStatus' }, op: 'EQUAL', value: { stringValue: 'verified' } } },
    limit: 1000
  });
  return rows.some(function (r) {
    if (!r.document) return false;
    var f = r.document.fields || {};
    return normalizeUtr(str_(f.gatewayTxnId)) === utr || normalizeUtr(str_(f.utrReference)) === utr;
  });
}

function getAssetUrl_(bookId) {
  var res = UrlFetchApp.fetch(base_() + '/book_assets/' + encodeURIComponent(bookId), {
    headers: { Authorization: 'Bearer ' + getAccessToken_() }, muteHttpExceptions: true
  });
  if (res.getResponseCode() !== 200) return '';
  var f = JSON.parse(res.getContentText()).fields || {};
  if (str_(f.alternativeUrlVerified) === '' && !(f.alternativeUrlVerified && f.alternativeUrlVerified.booleanValue)) return '';
  return str_(f.alternativeDeliveryUrl) || str_(f.pdfUrl);
}

function query_(structuredQuery) {
  var res = UrlFetchApp.fetch(base_() + ':runQuery', {
    method: 'post', contentType: 'application/json',
    headers: { Authorization: 'Bearer ' + getAccessToken_() },
    payload: JSON.stringify({ structuredQuery: structuredQuery }), muteHttpExceptions: true
  });
  if (res.getResponseCode() >= 300) throw new Error('Firestore query ' + res.getResponseCode() + ': ' + res.getContentText().slice(0, 300));
  return JSON.parse(res.getContentText());
}

function patchDoc_(path, obj, updateTime) {
  var mask = Object.keys(obj).map(function (k) { return 'updateMask.fieldPaths=' + encodeURIComponent(k); }).join('&');
  var pre = updateTime ? '&currentDocument.updateTime=' + encodeURIComponent(updateTime) : '';
  var res = UrlFetchApp.fetch(base_() + '/' + path + '?' + mask + pre, {
    method: 'patch', contentType: 'application/json',
    headers: { Authorization: 'Bearer ' + getAccessToken_() },
    payload: JSON.stringify({ fields: toFields_(obj) }), muteHttpExceptions: true
  });
  if (res.getResponseCode() >= 300) throw new Error('Firestore update ' + res.getResponseCode() + ': ' + res.getContentText().slice(0, 300));
}

function writeEvent_(obj) {
  var res = UrlFetchApp.fetch(base_() + '/payment_events/' + obj.eventId, {
    method: 'patch', contentType: 'application/json',
    headers: { Authorization: 'Bearer ' + getAccessToken_() },
    payload: JSON.stringify({ fields: toFields_(obj) }), muteHttpExceptions: true
  });
  if (res.getResponseCode() >= 300) console.warn('Event log failed: ' + res.getContentText().slice(0, 200));
}

function str_(v) { return v && v.stringValue !== undefined ? v.stringValue : ''; }
function num_(v) { return !v ? 0 : v.integerValue !== undefined ? Number(v.integerValue) : Number(v.doubleValue || 0); }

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
  var key = JSON.parse(PropertiesService.getScriptProperties().getProperty('SERVICE_ACCOUNT_JSON'));
  var now = Math.floor(Date.now() / 1000);
  var header = Utilities.base64EncodeWebSafe(JSON.stringify({ alg: 'RS256', typ: 'JWT' })).replace(/=+$/, '');
  var claim = Utilities.base64EncodeWebSafe(JSON.stringify({
    iss: key.client_email, scope: 'https://www.googleapis.com/auth/datastore',
    aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600
  })).replace(/=+$/, '');
  var sig = Utilities.base64EncodeWebSafe(Utilities.computeRsaSha256Signature(header + '.' + claim, key.private_key)).replace(/=+$/, '');
  var res = UrlFetchApp.fetch('https://oauth2.googleapis.com/token', {
    method: 'post',
    payload: { grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: header + '.' + claim + '.' + sig },
    muteHttpExceptions: true
  });
  var data = JSON.parse(res.getContentText());
  if (!data.access_token) throw new Error('Token error: ' + res.getContentText().slice(0, 200));
  cache.put('fs_token', data.access_token, 3000);
  return data.access_token;
}
