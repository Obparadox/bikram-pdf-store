import { useEffect, useRef, useState } from 'react';

const storageKey = 'bikram.websiteout.visitors';
function validBucket(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > 4096) return false;
  try {
    const data = JSON.parse(value);
    return !!data && typeof data === 'object' && !Array.isArray(data)
      && Object.values(data).every(item => typeof item === 'string');
  } catch { return false; }
}

function counterDocument(saved: string) {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>Total visitors</title>
  <style>
    body { margin:0; width:72px; height:26px; display:grid; place-items:center; overflow:hidden; background:white; font:12px system-ui; color:#172554 }
    img { display:block; max-width:100%; }
    #digits { zoom:1.05; line-height:0 }
    body:has(img) #fallback { display:none }
  </style>
</head>
<body>
  <script>
    // Sandboxed documents have no native storage. Share only the counter's own bucket.
    const values = new Map(Object.entries(JSON.parse(decodeURIComponent("${encodeURIComponent(saved)}"))));
    function persist() {
      parent.postMessage({counterState: JSON.stringify(Object.fromEntries(values))}, '*');
    }
    const bucket = {
      getItem(k) { return values.get(String(k)) ?? null; },
      setItem(k, v) { values.set(String(k), String(v)); persist(); },
      removeItem(k) { values.delete(String(k)); persist(); },
      clear() { values.clear(); persist(); },
      key(i) { return [...values.keys()][i] ?? null; },
      get length() { return values.size; }
    };
    Object.defineProperty(window, 'localStorage', { value: new Proxy(bucket, {
      get(target,k) { return k in target ? target[k] : values.get(k); },
      set(target,k,v) { target.setItem(k,v); return true; },
      deleteProperty(target,k) { target.removeItem(k); return true; }
    }) });
  </script>
  <div id="digits"><script src="https://counter.websiteout.com/js/17/0/1500/0"></script></div>
  <span id="fallback">—</span>
</body>
</html>`;
}

export function VisitorDigits({title}: {title: string}) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [html, setHtml] = useState<string>();
  useEffect(() => {
    function save(event: MessageEvent) {
      if (event.origin !== 'null' || !frame.current || event.source !== frame.current.contentWindow) return;
      const value = event.data?.counterState;
      if (!validBucket(value)) return;
      try { localStorage.setItem(storageKey, value); } catch { /* Storage unavailable */ }
    }
    window.addEventListener('message', save);
    let saved = null;
    try { saved = localStorage.getItem(storageKey); } catch { /* Storage unavailable */ }
    setHtml(counterDocument(validBucket(saved) ? saved : '{}'));
    return () => window.removeEventListener('message', save);
  }, []);
  return (
      <iframe
        title={title}
        sandbox="allow-scripts"
        referrerPolicy="origin"
        ref={frame}
        srcDoc={html}
        width={72}
        height={26}
        className="block rounded-lg border-0 bg-white"
      />
  );
}
