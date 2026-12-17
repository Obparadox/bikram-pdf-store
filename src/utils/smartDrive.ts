import { drivePdfViewUrl } from './driveBookFiles';

const api = 'https://www.googleapis.com/drive/v3/files';
const fields = 'id,webViewLink,size,shared,ownedByMe,trashed,resourceKey';
type DriveItem = { id:string; webViewLink?:string; size?:string; shared?:boolean; ownedByMe?:boolean; trashed?:boolean; resourceKey?:string };
export type Upload = { id:string; link:string; kind:'free'|'paid'|'sample' };
export const MAX_DRIVE_BYTES = 500 * 1024 * 1024;
export const LARGE_PDF_THRESHOLD = 50 * 1024 * 1024;
const chunk = 4 * 1024 * 1024;
const sessions = new WeakMap<File, {key:string; url:string}>();
class SessionExpired extends Error {}
class Retryable extends Error {}
export class DriveAuthError extends Error {}

export function suggestTitle(name: string) {
  return name.replace(/\.pdf$/i, '').replace(/[_]+|\s+/g, ' ').trim().slice(0,140);
}

async function request(url: string, token: string, init: RequestInit = {}) {
  const response = await fetch(url, { ...init, headers: { ...init.headers, Authorization: 'Bearer ' + token },
    signal: AbortSignal.timeout(120000), redirect: 'error' });
  if (response.ok || response.status === 308) return response;
  if (response.status === 404 && init.method === 'PUT') throw new SessionExpired('Drive session expired. Retry the upload.');
  if (response.status >= 500 || response.status === 429) throw new Retryable('Drive is busy. Retry the upload.');
  if (response.status === 401) throw new DriveAuthError('Drive session expired. Connect again and retry.');
  const reason = (await response.json().catch(() => ({})))?.error?.errors?.[0]?.reason;
  if (reason === 'accessNotConfigured') throw new Error('Enable Google Drive API in the store’s Google Cloud project, then reconnect.');
  if (reason === 'storageQuotaExceeded') throw new Error('This Google Drive is full. Free up storage and retry.');
  if (response.status === 403) throw new DriveAuthError('Drive denied access. Check Drive API setup and reconnect with file access.');
  throw new Error('Drive request failed (' + response.status + '). Retry or paste a Drive link.');
}

async function metadata(url: string, token:string, data?:object) {
  const res = await request(url, token, data ? { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(data) } : {});
  return res.json();
}

async function folder(token:string) {
  const query = "trashed=false and 'root' in parents and mimeType='application/vnd.google-apps.folder' and appProperties has { key='bikramStore' and value='pdf-v1' }";
  const result = await metadata(api + '?fields=files(id,shared,ownedByMe)&q=' + encodeURIComponent(query),token);
  const found = result.files.find((f: DriveItem) => f.ownedByMe && f.shared === false);
  if (found) return found.id;
  const created = await metadata(api + '?fields=id,shared,ownedByMe',token,{
    name:'Bikram PDF Store', mimeType:'application/vnd.google-apps.folder', appProperties:{bikramStore:'pdf-v1'}
  });
  if (!created.ownedByMe || created.shared !== false) throw new Error('Could not confirm a private Drive folder.');
  return created.id;
}

function checked(item: DriveItem, kind: Upload['kind']): Upload {
  if (!item.ownedByMe || item.trashed || item.shared !== false) throw new Error('Cannot confirm the upload is private. Check it in Drive before continuing.');
  const link = drivePdfViewUrl(item.webViewLink || '');
  if (!link || !link.includes('/d/' + item.id + '/')) throw new Error('Drive did not return a valid file link.');
  return { id:item.id, link, kind };
}

// A versioned digest of fixed-size block digests keeps large files out of JS memory.
async function fingerprint(file: File) {
  const digest = (input: ArrayBuffer) => crypto.subtle.digest('SHA-256', input);
  const hex = (buffer: ArrayBuffer) => Array.from(new Uint8Array(buffer), n=>n.toString(16).padStart(2,'0')).join('');
  if (file.size <= LARGE_PDF_THRESHOLD) return hex(await digest(await file.arrayBuffer()));
  const hashes = new Uint8Array(32 * Math.ceil(file.size / chunk));
  for (let i=0; i<file.size; i+=chunk) {
    const block = await file.slice(i,i+chunk).arrayBuffer();
    hashes.set(new Uint8Array(await digest(block)), 32 * (i / chunk));
  }
  return 'v2-' + hex(await digest(hashes.buffer));
}

export async function uploadPdf(token:string, file:File, kind:Upload['kind'], bookId:string, progress:(pct:number)=>void): Promise<Upload> {
  if (!/^[\w-]{1,64}$/.test(bookId)) throw new Error('Invalid book ID.');
  if (!file.size || file.size > MAX_DRIVE_BYTES) throw new Error('Choose a non-empty PDF up to 500 MB.');
  const parent = await folder(token);
  const hash = await fingerprint(file);
  const key = kind + '-' + hash;
  const query = "trashed=false and '" + parent + "' in parents and appProperties has { key='bookId' and value='" + bookId + "' } and appProperties has { key='pdfHash' and value='" + key + "' }";
  const prior = await metadata(api + '?fields=files(' + fields + ')&q=' + encodeURIComponent(query),token);
  const same = prior.files.find((item:DriveItem)=>item.ownedByMe && item.shared === false && Number(item.size) === file.size);
  if (same) { progress(100); return checked(same,kind); }
  const sessionKey = [parent, bookId, key].join(':');
  async function begin() {
    const start = await request('https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=' + fields,token,{
      method:'POST',headers:{'Content-Type':'application/json','X-Upload-Content-Type':'application/pdf','X-Upload-Content-Length':String(file.size)},
      body:JSON.stringify({name:file.name, mimeType:'application/pdf', parents:[parent],appProperties:{pdfHash:key,bookId}})
    });
    const location = start.headers.get('Location');
    if (!location || new URL(location).origin !== 'https://www.googleapis.com') throw new Error('Drive upload session unavailable. Please retry.');
    sessions.set(file, { key:sessionKey, url:location });
    return location;
  }
  const previous = sessions.get(file);
  let location = previous?.key === sessionKey ? previous.url : '';
  let probe = Boolean(location);
  if (!location) location = await begin();
  let offset = 0;
  let retries = 0;
  let restarted = false;
  while (offset < file.size) {
    const end = Math.min(offset + chunk, file.size);
    const checking = probe;
    let part: Response;
    try {
      part = await request(location,token,{method:'PUT',headers:{'Content-Type':'application/pdf',
        'Content-Range': checking ? `bytes */${file.size}` : `bytes ${offset}-${end-1}/${file.size}`},
        body: checking ? null : file.slice(offset,end)});
    } catch (err) {
      if (err instanceof SessionExpired && !restarted) {
        sessions.delete(file);
        restarted = true;
        location = await begin();
        offset = 0;
        probe = false;
        continue;
      }
      if (!(err instanceof Retryable || err instanceof TypeError || (err instanceof Error && err.name === 'TimeoutError'))) throw err;
      if (++retries > 3) throw new Error('Upload paused. Keep this tab open and click Retry upload.');
      await new Promise(resolve => setTimeout(resolve, 500 * 2 ** (retries-1)));
      probe = true;
      continue;
    }
    if (part.status !== 308) {
      const item:DriveItem = await part.json();
      if (Number(item.size) !== file.size) throw new Error('Drive file size mismatch. Check the upload.');
      const uploaded = checked(item,kind);
      sessions.delete(file);
      progress(100);
      return uploaded;
    }
    const range = part.headers.get('Range')?.match(/^bytes=0-(\d+)$/);
    const next = range ? Number(range[1])+1 : 0;
    if (next >= file.size || (!checking && (next <= offset || next > end)) || next < offset) {
      throw new Error('Drive did not confirm the uploaded bytes. Retry upload.');
    }
    if (next > offset) retries = 0;
    offset = next;
    probe = false;
    progress(Math.floor(offset * 100 / file.size));
  }
  throw new Error('Drive did not confirm the upload. Please retry.');
}

// Only call for newly uploaded free files or a separate, explicitly selected sample.
export async function shareViewer(token:string, upload:Upload) {
  if (upload.kind === 'paid') throw new Error('Paid originals must stay restricted.');
  const url = api + '/' + encodeURIComponent(upload.id);
  await metadata(url + '/permissions',token,{type:'anyone', role:'reader', allowFileDiscovery:false});
  const item:DriveItem = await metadata(url + '?fields=' + fields, token);
  if (!item.shared || item.trashed || item.id !== upload.id) throw new Error('Check viewer access in Drive.');
  const link = new URL(upload.link);
  if (item.resourceKey) link.searchParams.set('resourcekey',item.resourceKey);
  return link.href;
}

// A free file may already have circulated. Do not revoke buyers' named access.
export async function verifyRestrictedOriginal(token:string, link:string) {
  const id = drivePdfViewUrl(link).split('/')[5];
  if (!id) throw new Error('Enter a valid Drive link.');
  const item = await metadata(api + '/' + id + '?fields=id,ownedByMe,trashed,shared,permissions(type,role)', token);
  const namedOnly = Array.isArray(item.permissions) && item.permissions.length > 0 &&
    item.permissions.every((permission:{type:string}) => permission.type === 'user');
  if (item.id !== id || !item.ownedByMe || item.trashed ||
      (item.shared !== false && !namedOnly)) {
    throw new Error('This PDF may still be public. In Drive, set General access to Restricted, remove broad sharing and try again. Individual buyers can keep access.');
  }
}

export async function readPreviewSource(token:string, link:string) {
  const id = drivePdfViewUrl(link).split('/')[5];
  if (!id) throw new Error('Enter a valid Drive link.');
  const url = api + '/' + id;
  const item = await metadata(url + '?fields=id,ownedByMe,trashed,size,mimeType,modifiedTime',token);
  const size = Number(item.size);
  if (item.id !== id || item.trashed || !item.ownedByMe || item.mimeType !== 'application/pdf' ||
      !(size > 0 && size <= MAX_DRIVE_BYTES)) throw new Error('Use the Drive owner account and a PDF up to 500 MB.');
  // PDF.js requests only the blocks needed for the cover and opening pages.
  return {size,modifiedTime:item.modifiedTime as string,slice(begin:number,end:number) {
    const stop = Math.min(end,size);
    return {async arrayBuffer() {
      const response = await request(url + '?alt=media',token,{headers:{Range:'bytes=' + begin + '-' + (stop-1)}});
      if (response.status !== 206 && (begin !== 0 || stop !== size)) throw new Error('Drive did not return a PDF range.');
      const data = await response.arrayBuffer();
      if (data.byteLength !== stop-begin) throw new Error('Incomplete PDF. Retry the download.');
      return data;
    }};
  }};
}

// Recover only a public, app-generated batch sample belonging to this book.
export async function publishedSample(token:string,bookId:string,modifiedTime:string,original:string) {
  if (!/^[\w-]{1,64}$/.test(bookId) || !Date.parse(modifiedTime)) return '';
  const query = "trashed=false and name='" + bookId + "-sample.pdf' and appProperties has { key='bookId' and value='" + bookId + "' }";
  const result = await metadata(api + '?fields=files(id,webViewLink,ownedByMe,createdTime,appProperties,permissions(type,role))&q=' + encodeURIComponent(query),token);
  for (const item of result.files) {
    const link = drivePdfViewUrl(item.webViewLink || '');
    if (link && link.split('/')[5] === item.id && item.id !== original.split('/')[5] &&
        item.ownedByMe && Date.parse(item.createdTime) >= Date.parse(modifiedTime) &&
        item.appProperties?.pdfHash?.startsWith('sample-') &&
        item.permissions?.some((p:{type:string;role:string})=>p.type === 'anyone' && p.role === 'reader')) return link;
  }
  return '';
}
