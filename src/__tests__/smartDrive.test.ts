import { bookSaveError } from '../utils/driveBookFiles';
import { it, expect, afterEach, vi } from 'vitest';
import { DriveAuthError, shareViewer, suggestTitle, uploadPdf } from '../utils/smartDrive';
import { PDFDocument } from 'pdf-lib';
import { generateStandalonePdfPreview, verifyPdfPageCount } from '../utils/pdfPreviewGenerator';

afterEach(()=>vi.unstubAllGlobals());
const meta = {id:'abc123456789',webViewLink:'https://drive.google.com/file/d/abc123456789/view',shared:false,ownedByMe:true};
const file = new File(['abc'],'SSC_Maths.pdf',{type:'application/pdf'});
const mock = (...responses:Response[])=>{
  const fn=vi.fn(async (_url:string,_init:RequestInit)=>responses.shift()!);
  vi.stubGlobal('fetch',fn);
  return fn;
};
const folder=()=>Response.json({files:[{...meta,id:'storeFolder'}]});
const session=()=>new Response(null,{headers:{location:'https://www.googleapis.com/upload/drive/v3/files?upload_id=abc'}});
it('generates an editable title and a separate two-page preview from 20 pages',async()=>{
  expect(suggestTitle(file.name)).toBe('SSC Maths');
  const doc=await PDFDocument.create();
  for(let i=0;i<20;i++) doc.addPage();
  const bytes=await doc.save();
  expect(await verifyPdfPageCount(bytes)).toBe(20);
  const sample=await generateStandalonePdfPreview(bytes,{createObjectUrl:false});
  expect(await verifyPdfPageCount(sample.bytes)).toBe(2);
});
it('uploads in chunks, checks size and never shares a paid original',async()=>{
  const large=new File([new Uint8Array(4194308)],'large.pdf');
  const fn=mock(folder(),Response.json({files:[]}),session(),new Response(null,{status:308,headers:{Range:'bytes=0-4194303'}}),Response.json({...meta,size:String(large.size)}));
  const progress=vi.fn();
  const item=await uploadPdf('test',large,'paid','book-1',progress);
  expect(item.link).toBe(meta.webViewLink);
  expect(fn.mock.calls[4][1].headers).toMatchObject({'Content-Range':'bytes 4194304-4194307/4194308'});
  expect(progress).toHaveBeenLastCalledWith(100);
  await expect(shareViewer('test',item)).rejects.toThrow('restricted');
  expect(fn).toHaveBeenCalledTimes(5);
});
it('reuses a private upload on retry',async()=>{
  const fn=mock(folder(),Response.json({files:[{...meta,size:'3'}]}));
  expect((await uploadPdf('test',file,'paid','book-1',vi.fn())).id).toBe(meta.id);
  expect(fn).toHaveBeenCalledTimes(2);
});
it('rejects an upload reported as shared',async()=>{
  mock(folder(),Response.json({files:[]}),session(),Response.json({...meta,shared:true,size:'3'}));
  await expect(uploadPdf('test',file,'paid','book-1',vi.fn())).rejects.toThrow('private');
});
it('requires reconnection after expiry',async()=>{
  mock(new Response(null,{status:401}));
  await expect(uploadPdf('test',file,'free','book-1',vi.fn())).rejects.toBeInstanceOf(DriveAuthError);
});
it('requests non-indexed viewer access only for an explicitly shared sample',async()=>{
  const fn=mock(Response.json({}),Response.json({...meta,shared:true,resourceKey:'0-sample'}));
  const link=await shareViewer('test',{id:meta.id,link:meta.webViewLink,kind:'sample'});
  expect(JSON.parse(String(fn.mock.calls[0][1].body))).toEqual({type:'anyone',role:'reader',allowFileDiscovery:false});
  expect(link).toContain('resourcekey=0-sample');
});

it('keeps account details out of listing errors and recommends reusing the upload', () => {
  const error = new Error(JSON.stringify({
    error: 'Missing or insufficient permissions.',
    authInfo: { email: 'admin@example.com', userId: 'private-id' },
  }));
  expect(bookSaveError(error)).toContain('Reuse the existing Drive link');
  expect(bookSaveError(error)).not.toMatch(/admin@example|private-id/);
  expect(bookSaveError(new Error('Invalid price'))).toBe('Invalid price');
});

it('rejects a file one byte above 500 MB before accessing Drive', async () => {
  const fn = mock();
  await expect(uploadPdf('test',{size:500*1048576+1} as File,'paid','book-2',vi.fn())).rejects.toThrow('500 MB');
  expect(fn).not.toHaveBeenCalled();
});

it('checks the Drive offset after a network failure and sends only remaining bytes', async () => {
  const original = new File([new Uint8Array(4194308)],'resume.pdf');
  const fn = mock(folder(),Response.json({files:[]}),session(),
    new Response(null,{status:503}),
    new Response(null,{status:308,headers:{Range:'bytes=0-4194303'}}),
    Response.json({...meta,size:String(original.size)}));
  await uploadPdf('test',original,'paid','book-3',vi.fn());
  expect(fn.mock.calls[4][1].headers).toMatchObject({'Content-Range':'bytes */4194308'});
  expect(fn.mock.calls[5][1].headers).toMatchObject({'Content-Range':'bytes 4194304-4194307/4194308'});
});

it('resumes in the same tab after reconnecting Drive', async () => {
  const original = new File([new Uint8Array(4194308)],'resume.pdf');
  mock(folder(),Response.json({files:[]}),session(),new Response(null,{status:401}));
  await expect(uploadPdf('test',original,'paid','book-4',vi.fn())).rejects.toBeInstanceOf(DriveAuthError);
  const fn = mock(folder(),Response.json({files:[]}),
    new Response(null,{status:308,headers:{Range:'bytes=0-4194303'}}),
    Response.json({...meta,size:String(original.size)}));
  await uploadPdf('new',original,'paid','book-4',vi.fn());
  expect(fn.mock.calls[2][1].headers).toMatchObject({'Content-Range':'bytes */4194308'});
  expect(fn.mock.calls[3][1].body).toHaveProperty('size',4);
});

it('blocks a public original when converting a free listing to paid', async () => {
  const {verifyRestrictedOriginal} = await import('../utils/smartDrive');
  const fn = mock(
    Response.json({...meta,shared:true,permissions:[{type:'user'},{type:'anyone'}]}),
    Response.json({...meta,shared:true,permissions:[{type:'domain'}]}),
    Response.json({...meta,shared:true}),
    Response.json({...meta,ownedByMe:false})
  );
  for (let i=0; i<4; i++) {
    await expect(verifyRestrictedOriginal('test',meta.webViewLink)).rejects.toThrow('Restricted');
  }
  expect(fn.mock.calls.every(([,init])=>!init.method)).toBe(true);
});

it('accepts a restricted file and leaves individual buyers in place', async () => {
  const {verifyRestrictedOriginal} = await import('../utils/smartDrive');
  const fn = mock(Response.json(meta), Response.json({...meta,shared:true,permissions:[
    {type:'user',role:'owner'},{type:'user',role:'reader'}
  ]}));
  await verifyRestrictedOriginal('test',meta.webViewLink);
  await verifyRestrictedOriginal('test',meta.webViewLink+'?resourcekey=abc');
  expect(fn).toHaveBeenCalledTimes(2);
  expect(fn.mock.calls[1][0]).toContain('/files/'+meta.id+'?');
});

import { readPreviewSource } from '../utils/smartDrive';
import { resolveBookPreviewUrl } from '../utils/storePurchaseControls';
it('loads an existing owned original for local rendering with read requests only',async()=>{
  const fn=mock(Response.json({...meta,size:'3',mimeType:'application/pdf'}),new Response('abc'));
  const source=await readPreviewSource('token',meta.webViewLink);
  expect(new TextDecoder().decode(await source.slice(0,1024).arrayBuffer())).toBe('abc');
  expect(fn.mock.calls[1][1].headers).toMatchObject({Range:'bytes=0-2'});
  expect(fn.mock.calls[1][0]).toBe('https://www.googleapis.com/drive/v3/files/'+meta.id+'?alt=media');
  expect(fn.mock.calls.every(([,init])=>!init.method)).toBe(true);
});
it('rejects an inaccessible original before downloading',async()=>{
  const fn=mock(Response.json({...meta,ownedByMe:false,size:'3',mimeType:'application/pdf'}));
  await expect(readPreviewSource('token',meta.webViewLink)).rejects.toThrow(/owner/);
  expect(fn).toHaveBeenCalledTimes(1);
});
it('requires a separate sample and ignores covers, whole books and alternate original links',()=>{
  const previewPdfUrl=meta.webViewLink;
  expect(resolveBookPreviewUrl({sampleThumbnailUrl:previewPdfUrl})).toBe('');
  expect(resolveBookPreviewUrl({previewPdfUrl,pdfUrl:'https://drive.google.com/open?id='+meta.id})).toBe('');
  expect(resolveBookPreviewUrl({previewPdfUrl,pages:3,previewPageCount:3})).toBe('');
  expect(resolveBookPreviewUrl({previewPdfUrl,pages:1})).toBe('');
  expect(resolveBookPreviewUrl({previewPdfUrl,pages:226,previewPageCount:3})).toBe(previewPdfUrl);
  expect(resolveBookPreviewUrl({samplePdfUrl:previewPdfUrl})).toBe(previewPdfUrl);
});
