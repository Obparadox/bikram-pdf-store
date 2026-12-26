import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {ArrowLeft,Download,ImagePlus,MessageCircle,RotateCw,RefreshCcw} from 'lucide-react';
import {LanguageSelector,useTranslate} from '../language';
import {crop,finishes,paint,strip} from './render';
import './studio.css';

const sizes=['4 × 6','5 × 7','6 × 8','8 × 10','8 × 12','10 × 12','12 × 18','12 × 12'];
const mounts=['','#f9f5ea','#242426'];
const clamp=(v:number)=>Math.max(-1,Math.min(1,v));
const initial={x:0,y:0,zoom:1,turn:0};
function Studio(){
  const t=useTranslate();
  const canvas=useRef<HTMLCanvasElement>(null);
  const drag=useRef<{pointer:number,x:number,y:number,left:number,top:number}|null>(null);
  const [tiles,setTiles]=useState<HTMLCanvasElement[]>([]);
  const [photo,setPhoto]=useState<HTMLImageElement>();
  const [failure,fail]=useState('');
  const [loading,busy]=useState(false);
  const [index,pick]=useState(0);
  const [group,filter]=useState('All');
  const [size,setSize]=useState('8 × 12');
  const [wide,setWide]=useState(false);
  const [mat,setMat]=useState(1);
  const [view,move]=useState(initial);
  const {x,y,turn,zoom}=view;
  const [code,name]=finishes[index];
  const [a,b]=size.split(' × ').map(Number);
  const ratio=wide?b/a:a/b;
  const dimensions=wide?b+' × '+a:size;
  const labels=['No mat','Ivory','Black'];
  useEffect(()=>{
    const img=new Image();
    img.onload=()=>setTiles(finishes.map(f=>strip(img,f)));
    img.onerror=()=>fail('Could not load frames. Reload the page.');
    img.src='./frame-board.webp';
  },[]);
  useLayoutEffect(()=>{
    if(tiles[index])paint(canvas.current!,tiles[index],photo,ratio,mounts[mat],turn,zoom,x,y);
  },[tiles,index,photo,ratio,mat,turn,zoom,x,y]);

  async function load(file:File){
    busy(true);fail('');
    const url=URL.createObjectURL(file);
    try{
      if(!/^image\/(jpeg|png|webp)$/i.test(file.type))throw Error();
      const img=new Image();
      img.src=url;
      await img.decode();
      setPhoto(img);move(initial);setWide(img.naturalWidth>img.naturalHeight);
    }catch{fail('Choose a readable JPG, PNG or WebP photo.')}
    finally{URL.revokeObjectURL(url);busy(false)}
  }
  function save(){
    const link=document.createElement('a');
    link.download='Bikram-frame-'+code+'-'+dimensions.replace(' × ','x')+'.jpg';
    link.href=canvas.current!.toDataURL('image/jpeg',.95);link.click();
  }
  const request=['Hello Bikram Digital Store, please confirm availability and price.',
    'Frame '+code+' • '+name,'Photo size '+dimensions+' inches','Mount: '+labels[mat]].join('\n');
  return <>
    <header><a href="./"><ArrowLeft size={16}/> Bikram PDF Store</a><LanguageSelector/></header>
    <main>
      <div className="heading"><div><small>BIKRAM DIGITAL STORE</small><h1>{t('Frame Studio')}</h1></div>
        <a href="./frame-board.webp" target="_blank" rel="noopener">{t('See original samples')} ↗</a></div>
      <div className="columns">
        <section className="preview">
          <div className="wall">
            <canvas ref={canvas} aria-label={t('Frame preview')+' '+code} style={{touchAction:photo?'none':'auto'}}
              onPointerDown={e=>{
                if(!photo || !e.isPrimary)return;
                e.currentTarget.setPointerCapture(e.pointerId);
                drag.current={pointer:e.pointerId,x:e.clientX,y:e.clientY,left:x,top:y};
              }}
              onLostPointerCapture={()=>drag.current=null}
              onPointerMove={e=>{
                const d=drag.current;if(!photo||!d||d.pointer!==e.pointerId)return;
                const w=Math.round(1200*Math.min(1,ratio)),h=Math.round(1200/Math.max(1,ratio));
                const {maxX,maxY}=crop(photo.naturalWidth,photo.naturalHeight,w,h,turn,zoom);
                const scale=e.currentTarget.width/e.currentTarget.getBoundingClientRect().width;
                move({...view,x:maxX?clamp(d.left+(e.clientX-d.x)*scale/maxX):0,
                  y:maxY?clamp(d.top+(e.clientY-d.y)*scale/maxY):0});
              }}/>
            <div className="tag">{tiles.length?'#'+code+' · '+name+'  /  '+dimensions+'″':t('Loading frames…')}</div>
          </div>
          <div className="edit">
            <label className="upload"><ImagePlus size={19}/>{t(loading?'Loading…':photo?'Change photo':'Choose your photo')}
              <input type="file" accept="image/jpeg,image/png,image/webp" disabled={loading||!tiles.length}
                onChange={e=>{const file=e.target.files?.[0];if(file)void load(file);e.target.value=''}}/>
            </label>
            {failure&&<p role="alert">{t(failure)}</p>}
            {photo&&<>
              <div className="row"><label className="zoom">{t('Zoom')}<input type="range" min="1" max="4" step=".01" value={zoom}
                onChange={e=>move({...view,zoom:Number(e.target.value)})}/></label>
                <button aria-label={t('Rotate')} title={t('Rotate')} onClick={()=>move({...initial,turn:(turn+1)%4})}><RotateCw size={18}/></button>
                <button aria-label={t('Reset')} title={t('Reset')} onClick={()=>move(initial)}><RefreshCcw size={17}/></button>
              </div>
              <div className="row">{(['x','y'] as const).map(axis=><label className="zoom" key={axis}>{axis==='x'?'↔':'↕'}
                <input aria-label={t(axis==='x'?'Horizontal position':'Vertical position')} type="range" min="-1" max="1" step=".01" value={view[axis]} onChange={e=>move({...view,[axis]:Number(e.target.value)})}/></label>)}</div>
            </>}
            <p>{t(photo?'Drag to reposition. Zoom in for more room to move.':'Try the sample landscape or choose a photo. Your photo stays on this device.')}</p>
          </div>
        </section>
        <section className="panel">
          <h2>{t('Choose a frame')} <span>· {finishes.length}</span></h2>
          <div className="row filters">{['All',...new Set(finishes.map(f=>f[2]))].map(g=>
            <button key={g} aria-pressed={group===g} onClick={()=>filter(g)}>{t(g)}</button>)}</div>
          <div className="samples" key={group}>
            {finishes.map(([id,title,type],i)=>group==='All'||type===group?
              <button key={id} aria-pressed={index===i} onClick={()=>pick(i)}>
                <canvas width={210} height={68} aria-hidden="true" ref={el=>{
                  if(el&&tiles[i])el.getContext('2d')!.drawImage(tiles[i],0,0,210,68);
                }}/>
                <b>#{id}</b><span>{title}</span>
              </button>:null)}
          </div>
          <div className="row fields">
            <label>{t('Photo size (inches)')}<select value={size} onChange={e=>setSize(e.target.value)}>{sizes.map(s=><option key={s}>{s}</option>)}</select></label>
            <label>{t('Orientation')}<select disabled={a===b} value={a===b?'square':wide?'wide':'tall'} onChange={e=>setWide(e.target.value==='wide')}>
              {a===b&&<option value="square">{t('Square')}</option>}<option value="tall">{t('Portrait')}</option><option value="wide">{t('Landscape')}</option></select></label>
          </div>
          <h3>{t('Inner border')}</h3>
          <div className="row">{labels.map((label,i)=><button key={i} aria-pressed={i===mat} onClick={()=>setMat(i)}>{t(label)}</button>)}</div>
          <div className="order">
            <strong>#{code} · {name} · {dimensions}″ · {t(labels[mat])}</strong>
            <p>{t('Preview only. Colour and width may vary. Ask the shop to confirm size, availability and price.')}</p>
            <div className="row">
              <button disabled={!photo||loading} onClick={save}><Download size={17}/>{t('Save preview')}</button>
              <a className="quote" href={'https://wa.me/919641570914?text='+encodeURIComponent(request)} target="_blank" rel="noopener noreferrer"><MessageCircle size={17}/>{t('Get a quote')}</a>
            </div>
            <p>{t('WhatsApp opens with your choices. Attach the saved preview and original photo yourself.')}</p>
          </div>
        </section>
      </div>
    </main>
  </>;
}
createRoot(document.getElementById('root')!).render(<Studio/>);
