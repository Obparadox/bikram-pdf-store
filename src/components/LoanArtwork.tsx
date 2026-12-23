import type { loanServices } from '../data/loanServices';

function GoldBar({x,y}:{x:number;y:number}) {
  return <g transform={`translate(${x} ${y})`}>
    <path fill="#cc7105" d="M0 12 28 0l13 6 3 11-29 13L0 23Z"/>
    <path fill="#f5a400" d="m15 30 29-13-3-11-29 13Z"/>
    <path fill="#ffe04a" d="M0 12 28 0l13 6-29 13Z"/>
    <path fill="#fff6aa" d="m5 10 4-2 13 6-5 2Zm8-4 2-1 12 6-2 1Z"/>
    <path fill="#894006" d="m1 15 9 5 2 7-11-5Z"/>
    <path fill="none" stroke="#fff6aa" strokeWidth="1.5" d="m0 12 12 7L41 6"/>
  </g>;
}

function Gold() {
  return <>
    <path fill="#8d2332" d="M8 59 52 39l50 21v6L58 86 8 65Z"/>
    <path fill="#e54a41" d="M8 59 52 39l50 21-44 20Z"/>
    <GoldBar x={16} y={30}/><GoldBar x={32} y={37}/><GoldBar x={48} y={44}/>
    <GoldBar x={24} y={21}/><GoldBar x={40} y={28}/><GoldBar x={32} y={12}/>
    <path fill="#ffc400" d="m87 14 2 8 8 2-8 2-2 8-2-8-8-2 8-2Z"/>
  </>;
}

function Shop() {
  return <>
    <path fill="#b5ced6" d="m5 58 41-20 60 23v5L65 86 5 63Z"/>
    <path fill="#e2eef2" d="m5 58 41-20 60 23-41 20Z"/>
    <path fill="#9b3029" d="M19 25 51 10l40 17v33L60 76 19 57Z"/>
    <path fill="#e75e45" d="m19 25 41 17v34L19 57Z"/>
    <path fill="#fff8e4" d="M24 36 42 44v20l-18-8Zm22 9 10 4v22l-10-4Z"/>
    <path fill="#156071" d="m26 40 14 6v13l-14-6Zm22 9 6 2v16l-6-3Z"/>
    <path fill="#8ee2df" d="m26 40 14 6-14 7Z"/>
    <path fill="#fd9275" d="M15 21 49 6l46 19-34 17Z"/>
    <path fill="#d04433" d="M61 42 95 25v6L61 48Z"/>
    <g transform="matrix(1 .43 0 1 15 21)">
      <path fill="#176c74" d="M0 0h46v5H0Z"/>
      {[0,1,2,3,4,5].map(i=><path key={i} transform={`translate(${i*7.5} 0)`} fill={i%2?'#fff6dc':'#2cb5aa'} d="M0 5h7.5L0 18q-3.75 5-7.5 0Z"/>)}
    </g>
    <path fill="#183d53" d="m69 47 17-8v12l-17 8Z"/>
    <path fill="#86dcd1" d="m70 48 15-7-15 15Z"/>
    <path fill="#12847c" d="m85 62 10-4v9l-10 4Z"/>
    <path fill="#20b4a4" d="m75 58 10 4v9l-10-4Z"/>
    <path fill="#b1f4e8" d="m75 58 10-4 10 4-10 4Z"/>
  </>;
}

function Cash() {
  return <>
    <path fill="#ce7140" d="m6 22 27 12 20-3 18 10-18 16-26-7L6 39Z"/>
    <path fill="#ffb480" d="m5 17 27 13 22-3 18 12-20 14-23-7L5 34Z"/>
    <path fill="#243a85" d="m2 14 18-8 16 8v18l-16 9L2 32Z"/>
    <path fill="#4669ce" d="m2 14 18-8 16 8-16 9Z"/>
    <path fill="#152657" d="m20 23 16-9v18l-16 9Z"/>
    <g transform="matrix(.9 .42 -.82 .46 48 17)">
      <rect width="50" height="33" y="11" rx="3" fill="#12604a"/>
      <rect width="50" height="33" y="6" rx="3" fill="#47ae78"/>
      <rect width="50" height="33" rx="3" fill="#9be589"/>
      <rect x="4" y="4" width="42" height="25" rx="3" fill="none" stroke="#248456" strokeWidth="2"/>
      <circle cx="25" cy="16" r="10" fill="#298456"/>
      <path d="M20 11h11m-11 4h11m-7-4c6 0 6 7-3 7l7 5" fill="none" stroke="white" strokeWidth="2"/>
    </g>
    <path fill="#de8054" d="m100 66-13-7-10-12-6-1-2 5 4 6-24-7q-12 0-5 8l25 16 19 2Z"/>
    <path fill="#ffc094" d="M99 62 86 56 76 44q-7-5-9 2l5 10-24-9q-10-2-6 6l25 16 20 3Z"/>
    <path fill="#25479c" d="m79 66 17-10 12 6v15l-17 10-12-6Z"/>
    <path fill="#5686ed" d="m79 66 17-10 12 6-17 10Z"/>
    <path fill="#142552" d="m91 72 17-10v15L91 87Z"/>
  </>;
}

export function LoanArtwork({id}:{id:typeof loanServices[number]['id']}) {
  return <svg viewBox="0 0 112 96" width="88" height="76" aria-hidden="true" className="shrink-0">
    <ellipse cx="56" cy="77" rx="45" ry="10" fill="#64748b" opacity=".14"/>
    {id==='svc-gold-loan'?<Gold/>:id==='svc-vyapar-loan'?<Shop/>:<Cash/>}
  </svg>;
}
