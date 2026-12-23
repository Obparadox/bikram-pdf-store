// One contact rail for the store, offers and standalone print tools.
(() => {
  if (window.self !== window.top || document.querySelector('bikram-contacts')) return;
  const host = document.createElement('bikram-contacts');
  const root = host.attachShadow({mode:'open'});
  root.innerHTML = `
    <style>
      :host{position:fixed;right:max(12px,env(safe-area-inset-right));bottom:calc(16px + env(safe-area-inset-bottom));z-index:30}
      nav{display:grid;justify-items:end;gap:8px}
      a,button{display:grid;place-items:center;box-sizing:border-box;border:0;cursor:pointer;box-shadow:0 3px 12px #0f172a38}
      a{color:white;width:48px;height:48px;border-radius:16px}
      button{background:white;color:#123459;border:1px solid #d6dfeb;font:600 13px system-ui;border-radius:24px;min-width:36px;height:36px}
      button[aria-expanded=false]{padding:0 12px;height:44px}
      nav:has(button[aria-expanded=false]) a{display:none}
      :focus-visible{outline:3px solid #ffbd25;outline-offset:3px}
      @media print{ :host{display:none!important} }
    </style>
    <nav aria-label="Bikram Digital Store">
      <button type="button" aria-expanded="true" aria-label="Hide contact buttons">×</button>
      <a href="tel:+919641570914" style="background:#203eaa" aria-label="Call shop" title="Call shop">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
          <path d="M4 3h4l2 5-3 3a15 15 0 0 0 6 6l3-3 5 2v4a2 2 0 0 1-2 2A19 19 0 0 1 2 5a2 2 0 0 1 2-2Z" stroke-linejoin="round"/>
        </svg>
      </a>
      <a href="https://wa.me/919641570914" style="background:#089749" target="_blank" rel="noopener noreferrer" aria-label="WhatsApp" title="WhatsApp">
        <svg width="30" height="30" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
          <path d="M5 22a13 13 0 1 1 5 5l-7 2Z" stroke-linejoin="round"/>
          <path fill="currentColor" stroke="none" d="M10 9q-3 3 0 8t9 7q5 1 5-4l-5-2-2 2q-4-2-5-5l2-2-2-4Z"/>
        </svg>
      </a>
    </nav>`;
  const toggle = root.querySelector('button');
  toggle.addEventListener('click',()=>{
    const show = toggle.getAttribute('aria-expanded')==='false';
    toggle.setAttribute('aria-expanded',String(show));
    toggle.textContent=show?'×':'☎ +';
    toggle.setAttribute('aria-label',show?'Hide contact buttons':'Show contact buttons');
    root.querySelectorAll('a').forEach(link=>link.style.display=show?'grid':'none');
  });
  document.body.append(host);
})();
