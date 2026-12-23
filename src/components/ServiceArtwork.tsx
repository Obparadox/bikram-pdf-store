import { BadgeCheck, IndianRupee, Landmark, Pencil, Smartphone } from 'lucide-react';

const palette = {
  'svc-pan': ['#dbeafe','#93c5fd','#1e40af'],
  'svc-voter': ['#ccfbf1','#5eead4','#115e59'],
  'svc-pvc': ['#ede9fe','#c4b5fd','#5b21b6'],
  'svc-csp': ['#fef3c7','#fcd34d','#92400e'],
} as const;

function IdentityCard({voter,ink,tint}:{voter:boolean;ink:string;tint:string}) {
  return <g transform="rotate(-7 116 58)">
    <rect x="56" y="24" width="118" height="76" rx="9" fill={ink} opacity=".18"/>
    <rect x="56" y="19" width="118" height="76" rx="9" fill="#fff"/>
    <path d="M56 28q0-9 9-9h100q9 0 9 9v10H56Z" fill={ink}/>
    <text x="67" y="32" fontFamily="sans-serif" fontSize="10" fontWeight="bold" fill="white">{voter?'VOTER ID':'PAN'}</text>
    <rect x="65" y="46" width="34" height="39" rx="5" fill={tint}/>
    <circle cx="82" cy="58" r="7" fill={ink}/>
    <path d="M69 81q0-14 13-14t13 14Z" fill={ink}/>
    <path d="M110 51h49m-49 10h34m-34 15h21" fill="none" stroke={ink} opacity=".55" strokeWidth="4" strokeLinecap="round"/>
  </g>;
}

export function ServiceArtwork({id}:{id:string}) {
  if(!Object.hasOwn(palette,id)) return null;
  const [bg,tint,ink] = palette[id as keyof typeof palette];
  return <div className="mb-3 overflow-hidden rounded-xl" style={{backgroundColor:bg}}>
    <svg viewBox="0 0 260 120" className="block h-32 w-full" aria-hidden="true">
      <circle cx="130" cy="64" r="70" fill={tint} opacity=".55"/>
      <circle cx="222" cy="39" r="5" fill="white"/>
      <circle cx="32" cy="78" r="4" fill={ink} opacity=".35"/>
      <path d="M33 27h12m-6-6v12m178 51h12m-6-6v12" stroke="white" strokeWidth="3" strokeLinecap="round"/>
      <ellipse cx="129" cy="103" rx="74" ry="6" fill={ink} opacity=".12"/>
      {(id==='svc-pan'||id==='svc-voter') && <>
        <IdentityCard voter={id==='svc-voter'} ink={ink} tint={tint}/>
        {id==='svc-pan' ? <g transform="translate(150 46)">
          <Pencil size={54} strokeWidth={1.6} color="#172554" fill="#fbbf24"/>
        </g> : <g transform="translate(147 48)">
          <BadgeCheck size={58} color="white" strokeWidth={1.8} fill="#047857"/>
        </g>}
      </>}
      {id==='svc-pvc' && <>
        <rect x="89" y="12" width="82" height="47" rx="5" fill="white"/>
        <path d="M103 23h53m-53 8h28" stroke={tint} strokeWidth="4" strokeLinecap="round"/>
        <rect x="62" y="38" width="136" height="50" rx="12" fill={ink}/>
        <rect x="62" y="38" width="136" height="29" rx="12" fill="#7c3aed"/>
        <circle cx="180" cy="51" r="4" fill="#5eead4"/>
        <rect x="79" y="62" width="102" height="13" rx="6" fill="#281457"/>
        <path d="M91 68h78l10 36H81Z" fill="white" stroke="#a78bfa" strokeWidth="2"/>
        <rect x="97" y="75" width="19" height="21" rx="3" fill="#a78bfa"/>
        <path d="M126 80h31m-31 9h21" stroke="#7c3aed" strokeWidth="4" strokeLinecap="round"/>
      </>}
      {id==='svc-csp' && <>
        <Landmark x={49} y={17} size={89} color="#18345b" fill="#fff" strokeWidth={1.6}/>
        <g transform="rotate(8 164 57)">
          <rect x="141" y="15" width="48" height="85" rx="8" fill="#fff"/>
          <Smartphone x={121} y={13} size={88} color="#18345b" strokeWidth={1.6}/>
          <circle cx="165" cy="53" r="17" fill="#047857"/>
          <IndianRupee x={155} y={43} size={20} color="white"/>
        </g>
        {[0,1,2].map(n=><rect key={n} x={108+n*2} y={94-n*8} width="40" height="9" rx="4" fill="#fbbf24" stroke={ink} strokeWidth="1.6"/>)}
      </>}
    </svg>
  </div>;
}
