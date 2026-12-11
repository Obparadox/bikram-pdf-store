/**
 * Telegram -> Drive (free). Send a PDF to your private bot; it is saved into the
 * watched Drive folder, and Code.gs (addNewPdfs) then adds it to the store as a draft.
 *
 * Script properties needed (Project Settings -> Script properties):
 *   TELEGRAM_BOT_TOKEN      token from @BotFather
 *   TELEGRAM_ALLOWED_CHAT_ID  your own numeric chat id (only you may upload)
 *   WEBHOOK_SECRET          any long random text you invent
 *
 * Caption (or file name) = the same format as Code.gs:
 *   SSC CGL Maths | 49 | 120p      (paid Rs 49, 120 pages)
 *   BSF Papers | free
 * Telegram bots can download files up to 20 MB only. Compress bigger PDFs first.
 */

var TG_MAX_BYTES = 20 * 1024 * 1024;

function doPost(e) {
  try {
    var props = PropertiesService.getScriptProperties();
    var secret = props.getProperty('WEBHOOK_SECRET');
    if (!secret || !e || !e.parameter || e.parameter.s !== secret) return ok_(); // ignore strangers
    var update = JSON.parse(e.postData.contents);
    var cache = CacheService.getScriptCache();
    var key = 'tg_update_' + update.update_id;
    if (cache.get(key)) return ok_(); // Telegram retry: already handled
    cache.put(key, '1', 3600);
    handleMessage_(update.message || update.channel_post);
  } catch (err) {
    console.error('Telegram handler error: ' + err);
  }
  return ok_();
}

function ok_() {
  return ContentService.createTextOutput('ok');
}

function handleMessage_(msg) {
  if (!msg) return;
  var props = PropertiesService.getScriptProperties();
  var allowed = String(props.getProperty('TELEGRAM_ALLOWED_CHAT_ID') || '');
  var chatId = String(msg.chat && msg.chat.id);
  if (!allowed || chatId !== allowed) return; // only the owner

  var doc = msg.document;
  if (!doc) {
    tgSend_(chatId, 'Send me a PDF file. Put "Title | price | pages" in the caption (or "Title | free").');
    return;
  }
  var isPdf = doc.mime_type === 'application/pdf' || /\.pdf$/i.test(doc.file_name || '');
  if (!isPdf) { tgSend_(chatId, 'Only PDF files are accepted.'); return; }
  if (doc.file_size && doc.file_size > TG_MAX_BYTES) {
    tgSend_(chatId, 'This file is over 20 MB, and Telegram bots cannot download it. Compress it first (Smart Tools -> PDF Tools) or upload it straight to the Drive folder.');
    return;
  }

  var token = props.getProperty('TELEGRAM_BOT_TOKEN');
  var info = JSON.parse(UrlFetchApp.fetch('https://api.telegram.org/bot' + token + '/getFile?file_id=' + encodeURIComponent(doc.file_id)).getContentText());
  if (!info.ok) { tgSend_(chatId, 'Telegram would not give me the file. Try again.'); return; }
  var blob = UrlFetchApp.fetch('https://api.telegram.org/file/bot' + token + '/' + info.result.file_path).getBlob();

  var name = safeName_((msg.caption || '').trim() || doc.file_name || 'Untitled');
  blob.setName(name + '.pdf');
  var folder = DriveApp.getFolderById(FOLDER_ID);
  folder.createFile(blob);
  tgSend_(chatId, 'Saved: ' + name + '\nIt will appear in Admin as a draft within 5 minutes.');
}

/** Keep letters, digits, spaces and | . _ - only (the same rule the file parser expects). */
function safeName_(s) {
  return String(s).replace(/\.pdf$/i, '').replace(/[^\p{L}\p{N} |._\-]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 150) || 'Untitled';
}

function tgSend_(chatId, text) {
  var token = PropertiesService.getScriptProperties().getProperty('TELEGRAM_BOT_TOKEN');
  UrlFetchApp.fetch('https://api.telegram.org/bot' + token + '/sendMessage', {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify({ chat_id: chatId, text: text }),
    muteHttpExceptions: true
  });
}

/**
 * Run ONCE after you deploy the web app. Paste the web app URL (ends with /exec)
 * into WEB_APP_URL below first.
 */
function setTelegramWebhook() {
  var WEB_APP_URL = 'PASTE_WEB_APP_URL_ENDING_WITH_/exec';
  var props = PropertiesService.getScriptProperties();
  var res = UrlFetchApp.fetch('https://api.telegram.org/bot' + props.getProperty('TELEGRAM_BOT_TOKEN') +
    '/setWebhook?url=' + encodeURIComponent(WEB_APP_URL + '?s=' + props.getProperty('WEBHOOK_SECRET')));
  console.log(res.getContentText());
}
