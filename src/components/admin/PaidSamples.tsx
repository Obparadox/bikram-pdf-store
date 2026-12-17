import { useState } from 'react';
import { doc, runTransaction, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '../../firebase';
import type { BookAssetRecord, BookItem } from '../../data/storeData';
import { drivePdfViewUrl } from '../../utils/driveBookFiles';
import { largePdfSample, sampleLength } from '../../utils/pdfThumbnailGenerator';
import { publishedSample, readPreviewSource, uploadPdf, shareViewer } from '../../utils/smartDrive';
import { connectBookDrive } from './connectBookDrive';

function eligible(book:Partial<BookItem>) {
  return book.accessType === 'paid' && book.isPublished === true && Number(book.pages) > 1 &&
    !book.previewPdfUrl && !book.samplePdfUrl && !book.previewStoragePath && !book.sampleStoragePath;
}

export function PaidSamples({books,bookAssets}:{books:BookItem[],bookAssets:Record<string,BookAssetRecord>}) {
  const [status,setStatus] = useState('');
  const [busy,setBusy] = useState(false);
  const [results,setResults] = useState<string[]>([]);
  const link = (book:BookItem) => drivePdfViewUrl(bookAssets[book.id]?.driveWebViewLink || '');
  const missing = books.filter(book => eligible(book) && link(book));
  if (!missing.length && !status) return null;

  async function publish() {
    if (busy) return;
    setBusy(true);
    setResults([]);
    setStatus('Connecting to Google Drive…');
    let saved = 0;
    try {
      const {token,uid} = await connectBookDrive();
      for (const book of missing) {
        if (auth.currentUser?.uid !== uid) throw new Error('Admin changed. Sign in again.');
        const original = link(book);
        let sampleUrl = '';
        try {
          setStatus('Reading ' + book.title + '…');
          const pdf = await readPreviewSource(token,original);
          const prior = await publishedSample(token,book.id,pdf.modifiedTime,original);
          const count = Math.min(3,Math.ceil(book.pages/10));
          const ref = doc(db,'books',book.id);
          const asset = doc(db,'book_assets',book.id);
          async function checkAndSave(url?:string) {
            await runTransaction(db,async tx=>{
              const current = (await tx.get(ref)).data();
              const source = (await tx.get(asset)).data();
              if (auth.currentUser?.uid !== uid || !current || !eligible(current) ||
                  current.pages !== book.pages || drivePdfViewUrl(source?.driveWebViewLink || '') !== original)
                throw new Error('Listing changed. Check the book before retrying.');
              if (url) tx.update(ref,{samplePdfUrl:url,previewPdfUrl:url,previewPageCount:count,
                previewPercentage:Math.min(10,Math.ceil(100*count/book.pages)),updatedAt:serverTimestamp()});
            });
          }
          await checkAndSave();
          if (prior && await sampleLength(await readPreviewSource(token,prior)) === count &&
              await sampleLength(pdf) === book.pages) {
            sampleUrl = prior;
          } else {
            const sample = await largePdfSample(pdf);
            if (sample.total !== book.pages || sample.count !== count) throw new Error('Check the listed page count.');
            const file = new File([sample.file],book.id + '-sample.pdf',{type:'application/pdf'});
            const item = await uploadPdf(token,file,'sample',book.id,pct=>setStatus(book.title + ' · ' + pct + '%'));
            if (item.kind !== 'sample' || original.split('/')[5] === item.id) throw new Error('Separate sample required.');
            await checkAndSave();
            sampleUrl = await shareViewer(token,item);
          }
          await checkAndSave(sampleUrl);
          saved++;
          setResults(list=>[...list,book.title + ' · ' + count + ' sample page(s) published']);
        } catch (err) {
          const message = err instanceof Error ? err.message : 'Try the Drive owner account.';
          setResults(list=>[...list,book.title + ' · ' + message + (sampleUrl ? ' Separate sample shared. Reuse this link in the full editor: ' + sampleUrl : '')]);
          if (sampleUrl) break;
        }
      }
      setStatus(saved + ' of ' + missing.length + ' previews published.');
    } catch (err) { setStatus(err instanceof Error ? err.message : 'Reconnect Drive.'); }
    finally { setBusy(false); }
  }

  return <div className="rounded-xl border border-indigo-300 p-4 text-sm space-y-2">
    <strong>Paid PDF previews</strong>
    {missing.length > 0 && <>
      <p>Publish the first 10% rounded up, up to 3 pages, as separate PDFs anyone with the link can view. Originals stay unchanged. Use the uploading Google account.</p>
      <details><summary>Books without previews ({missing.length})</summary>
        {missing.map(b=><p key={b.id}>{b.title} · {Math.min(3,Math.ceil(b.pages/10))} page(s)</p>)}
      </details>
      <button type="button" disabled={busy} onClick={publish} className="rounded-lg bg-indigo-700 text-white px-4 py-2 disabled:opacity-50">
        Publish missing previews ({missing.length})</button>
    </>}
    <p role="status">{status}</p>
    {results.map((result,i)=><p key={i} className="break-words">{result}</p>)}
  </div>;
}
