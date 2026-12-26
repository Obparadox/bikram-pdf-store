// Outer edge on the 1536 × 2048 shop board, vector along the unlabelled
// portion of the moulding, then depth perpendicular to the edge in pixels.
type Finish = [string,string,string,number,number,number,number,number];
export const finishes: Finish[] = [
 ['101','Sunburst','Gold',875,490,162,157,69],
 ['104','Mahogany','Classic',864,795,167,167,53],
 ['203','Pearl','Light',295,564,155,160,48],
 ['411','Espresso','Classic',1330,252,-171,161,62],
 ['109','Ruby','Colour',864,573,155,155,54],
 ['217','Honey oak','Wood',216,693,-101,104,44],
 ['105','Antique silver','Light',860,285,172,181,52],
 ['102','Champagne','Gold',866,380,154,159,56],
 ['103','Graphite','Classic',858,687,172,178,55],
 ['201','Walnut','Wood',271,327,174,165,43],
 ['208','Copper','Wood',285,451,161,158,46],
 ['209','Sandstone','Light',302,780,161,149,54],
 ['207','Burgundy','Colour',321,1047,165,161,56],
 ['218','Dark oak','Wood',228,1145,-147,145,48],
 ['204','Smoked oak','Wood',326,1227,170,168,63],
 ['216','Ivory mosaic','Light',331,1336,168,156,54],
 ['110','Florentine','Wood',326,1420,118,117,60],
 ['402','Gold vine','Gold',232,1670,-150,158,46],
 ['401','Bronze vine','Classic',245,1809,-123,124,55],
 ['521','Teak','Wood',854,1434,128,138,47],
 ['520','Charcoal','Classic',828,1537,150,130,50],
 ['917','Ivory scroll','Light',747,1703,-136,135,67],
 ['919','Pewter','Classic',768,1850,-126,127,60],
 ['412','Regal scroll','Gold',1420,350,99,97,53],
 ['301','Crimson','Colour',1426,491,95,100,60],
 ['302','Medallion','Gold',1422,601,103,113,80],
 ['413','Baroque','Gold',1431,758,97,103,61],
 ['601','Rose gold','Gold',1414,1100,109,115,52],
 ['602','Antique brass','Gold',1414,1243,111,111,64],
 ['810','Onyx bead','Classic',1412,1386,104,109,74],
 ['811','Golden bead','Gold',1410,1513,110,111,78],
];

export function strip(board: HTMLImageElement, [, , ,x,y,dx,dy,depth]:Finish) {
  const tile=document.createElement('canvas');
  const length=Math.hypot(dx,dy), sign=Math.sign(dx);
  tile.width=Math.floor(length);
  tile.height=depth;
  const ctx=tile.getContext('2d')!;
  ctx.setTransform(dx/length,-sign*dy/length,dy/length,sign*dx/length,0,0);
  ctx.drawImage(board,-x,-y);
  return tile;
}

export function crop(iw:number,ih:number,w:number,h:number,turn:number,zoom:number){
  const [rw,rh]=turn%2 ? [ih,iw] : [iw,ih];
  const scale=Math.max(w/rw,h/rh)*zoom;
  return {scale, maxX:Math.max(0,(rw*scale-w)/2), maxY:Math.max(0,(rh*scale-h)/2)};
}

export function paint(canvas:HTMLCanvasElement,tile:HTMLCanvasElement,photo:HTMLImageElement|undefined,
  ratio:number,mat:string,turn:number,zoom:number,x:number,y:number){
  const w=Math.round(1200*Math.min(1,ratio)),h=Math.round(1200/Math.max(1,ratio));
  const m=mat?Math.round(Math.min(w,h)*.065):0;
  const edge=Math.round(Math.min(w,h)*.092), inset=edge+m;
  const W=w+2*inset,H=h+2*inset;
  if(canvas.width!==W || canvas.height!==H){canvas.width=W;canvas.height=H}
  const c=canvas.getContext('2d')!;
  c.fillStyle=mat||'#34271f';c.fillRect(0,0,W,H);
  c.save();
  c.translate(W/2,H/2);
  c.beginPath();c.rect(-w/2,-h/2,w,h);c.clip();
  if(photo){
    const {scale,maxX,maxY}=crop(photo.naturalWidth,photo.naturalHeight,w,h,turn,zoom);
    c.translate(maxX*x,maxY*y);c.rotate(turn*Math.PI/2);
    c.scale(scale,scale);
    c.drawImage(photo,-photo.naturalWidth/2,-photo.naturalHeight/2);
  } else {
    // A built-in landscape makes every finish visible before a photo is selected.
    const sky=c.createLinearGradient(0,-h/2,0,h/2);
    sky.addColorStop(0,'#729fa8');sky.addColorStop(.54,'#ffdbac');sky.addColorStop(1,'#c67863');
    c.fillStyle=sky;c.fillRect(-w/2,-h/2,w,h);
    c.fillStyle='#fff1cd';c.beginPath();c.arc(w*.16,-h*.16,w*.09,0,Math.PI*2);c.fill();
    ['#ba8271','#825f64','#415e62','#1d4242','#122e35'].forEach((color,k)=>{
      c.beginPath();c.moveTo(-w/2,h/2);
      for(let i=0;i<=260;i++){
        const u=i/260;
        c.lineTo(w*(u-.5),h*(.107*k-.085+.085*Math.sin(6*u+k*2)+.024*Math.cos(24*u+k)+.007*Math.sin(71*u)));
      }
      c.lineTo(w/2,h/2);c.fillStyle=color;c.fill();
    });
  }
  c.restore();
  // Mirror adjacent lengths for a continuous grain and mitre each corner at 45°.
  c.save();
  for(const length of [W,H,W,H]){
    c.save();c.beginPath();c.moveTo(0,0);c.lineTo(length,0);
    c.lineTo(length-edge,edge);c.lineTo(edge,edge);c.closePath();c.clip();
    const n=Math.max(1,Math.round(length*tile.height/(edge*tile.width)));
    const step=length/n;
    for(let j=0;j<n;j++){
      c.save();c.translate((j+j%2)*step,0);if(j%2)c.scale(-1,1);
      c.drawImage(tile,0,0,step+1,edge);c.restore();
    }
    const bevel=c.createLinearGradient(0,0,0,edge);
    for(const [stop,color] of [[0,'#fff7'],[.05,'#0002'],[.16,'#fff1'],[.8,'#0001'],[.95,'#fff4'],[1,'#0009']] as const)bevel.addColorStop(stop,color);
    c.fillStyle=bevel;c.fillRect(0,0,length,edge);c.restore();
    c.translate(length,0);c.rotate(Math.PI/2);
  }
  c.restore();
  return {w,h};
}
