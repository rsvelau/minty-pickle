// Photographs a clue on the real board, in the night's own light (docs/EVIDENCE_ART.md, "The redesign").
//
//   npx vite --port 5179 &          (start it again after an edit: a hot-reloaded module would be loaded twice)
//   node tools/clue_board.mjs '{"map":"hawthorn-bend","dpr":2,"shots":[{"visual":"pawprints","code":"PA","cell":81,"t":[2,7],"dist":1,"out":"/tmp/pa"}]}'
//
// A shot: visual, code, cell (index on the map), t (seconds: one picture each), out (path, "-<t>.png" is added); and
// dist (cells, 1.7), pitch (45), yaw (0), turn (degrees more yaw each picture, 0), dx, dy, dz (cells), pond ({ cells, from }: game/pond.js). "low": true beside "map" lowers the walls. Prints the clue's triangles and meshes.
import { createRequire } from 'node:module';
import fs from 'node:fs';

const { chromium } = createRequire(import.meta.url)('playwright');
const a=JSON.parse(process.argv[2]);
(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const p=await b.newPage({viewport:{width:a.w??900,height:a.h??640},deviceScaleFactor:a.dpr??1});
p.on('pageerror',e=>console.log('ERR',e.message));
p.on('console',m=>/error|warn/.test(m.type())&&!/GPU stall|GL Driver|GroupMarker/.test(m.text())&&console.log(m.text().slice(0,400)));
await p.addInitScript(q=>{localStorage.setItem('minty-pickle.quality',q)},a.q??'high');
await p.goto('http://localhost:5179/',{waitUntil:'load'});
await p.waitForFunction(()=>window.__play&&window.__world,null,{timeout:20000});
await p.waitForTimeout(500);
await p.evaluate(async(a)=>{const map=a.map;
 const cfg=await import('/src/app/config.js'), sc=await import('/src/render/scene.js'), D=await import('/src/render/discoveries.js'), T=await import('/src/render/terrain.js'), B=await import('/src/render/board.js');
 const data=await (await fetch('/src/maps/'+map+'.json')).json();
 const mf=await import('/src/core/mapFormat.js');const gs=await import('/src/app/gameShell.js');gs.borrowBoard(mf.readMap(data).data);
 window.M={cfg,sc,D,T,B};
 if(a.low){cfg.ui.lowWalls=true;B.refreshPropsAndWalls();}
},a);
await p.waitForTimeout(a.wait??2000);
for(const s of a.shots){
 const res=await p.evaluate(async(s)=>{
  const {cfg,sc,D,T,B}=window.M;
  const grid=cfg.grid, G=sc.scene;
  if(!window.disc){const parent=B.boardGroup; window.disc=D.createDiscoveries(parent,{cellToWorld:sc.cellToWorld,cellTop:i=>Math.max(B.visibleTop(i),cfg.WATER_Y)+0.01,terrainify:T.terrainify,doorShown:B.doorShown,wallShown:B.wallShown,onClear:B.clearProps}); window.disc.setGrid(grid);}
  const list=s.none?[]:[{cell:s.cell,from:s.cell,kind:s.kind??'observation',code:s.code,visual:s.visual,pond:s.pond,lair:!!s.lair}];
  window.disc.update([]);window.disc.update(list);
  const {x,y}=grid.coords(s.cell), pw=sc.cellToWorld(x,y); const gy=T.terrainHeight(pw.x,pw.z)+B.visibleTop(s.cell);
  const r=sc.renderer, cam=sc.camera, out=[];
  sc.scene.traverse(o=>{if(o.name==='skyMoon')o.visible=false});
  const yaw=(s.yaw??0)*Math.PI/180,pit=(s.pitch??45)*Math.PI/180,d=s.dist??1.7;
  const tx=pw.x+(s.dx??0), tz=pw.z+(s.dz??0), ty=gy+(s.dy??0.05);
  const phase=(s.cell*1.37)%6.28;
  for(const [n,t] of s.t.entries()){
   const yw=yaw+n*(s.turn??0)*Math.PI/180;
   for(let q=0;q<400;q++)window.disc.tick(t-phase);
   cam.fov=42;cam.near=0.1;cam.updateProjectionMatrix();
   cam.position.set(tx+Math.sin(yw)*Math.cos(pit)*d,ty+Math.sin(pit)*d,tz+Math.cos(yw)*Math.cos(pit)*d);
   cam.lookAt(tx,ty,tz);cam.updateMatrixWorld();
   sc.controls.target.set(tx,ty,tz);
   r.setPixelRatio(window.devicePixelRatio);r.setRenderTarget(null); r.shadowMap.needsUpdate=true; r.info.reset?.(); r.render(sc.scene,cam);
   out.push(r.domElement.toDataURL('image/png'));
  }
  let tris=0,meshes=0; B.boardGroup.children.find(o=>o.name==='discoveries')?.traverse(o=>{if(o.isMesh){meshes++;const n=o.geometry.index?o.geometry.index.count:o.geometry.attributes.position.count;tris+=n/3;}});
  return {out,tris,meshes,gy};
 },s);
 res.out.forEach((u,i)=>fs.writeFileSync(`${s.out}-${s.t[i]}.png`,Buffer.from(u.split(',')[1],'base64')));
 console.log(s.out.split('/').pop(),'tris',res.tris,'meshes',res.meshes);
}
await b.close();})();
