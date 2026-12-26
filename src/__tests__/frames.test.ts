import {expect,it} from 'vitest';
import {crop,finishes} from '../frames/render';

it('uses unique frame codes and samples inside the shop board',()=>{
  expect(new Set(finishes.map(f=>f[0])).size).toBe(finishes.length);
  for(const [,,,x,y,dx,dy,d] of finishes){
    const k=d*Math.sign(dx)/Math.hypot(dx,dy);
    for(const i of [0,1])for(const j of [0,1]){
      expect(x+i*dx-j*dy*k).toBeGreaterThan(0);
      expect(x+i*dx-j*dy*k).toBeLessThan(1536);
      expect(y+i*dy+j*dx*k).toBeGreaterThan(0);
      expect(y+i*dy+j*dx*k).toBeLessThan(2048);
    }
  }
});
it('keeps rotated and zoomed photos covering the full opening at both drag limits',()=>{
  for(const turn of [0,1,2,3])for(const zoom of [1,1.4,4])for(const w of [800,1200,1800]){
    const {scale,maxX,maxY}=crop(640,480,w,1200,turn,zoom);
    expect((turn%2?480:640)*scale-2*maxX).toBeCloseTo(w);
    expect((turn%2?640:480)*scale-2*maxY).toBeCloseTo(1200);
  }
});
