(() => {
  'use strict';
  const canvas = document.getElementById('world');
  const ctx = canvas.getContext('2d');
  const ui = Object.fromEntries(['population','money','happiness','income','jobs','housing','traffic','clock','date','weather-icon','context-label','tool-cost','toast','event-toast','build-panel','assets','categories','tool-context','mode-hint','drive-hud','modal','modal-content','stick-zone','stick','mobile-controls','drive-controls'].map(id => [id, document.getElementById(id)]));
  const W = 64, TILE_W = 48, TILE_H = 24, COLORS = ['#8fab75','#91b379','#86a66f','#98b77e','#83a274'];
  const itemData = {
    roads:[['road','Local road','250','╱'],['avenue','Avenue','450','═'],['highway','Highway','900','▤'],['bridge','Bridge','800','⌁']],
    zones:[['residential','Residential','600','⌂'],['commercial','Commercial','800','▦'],['industrial','Industrial','700','▤'],['office','Office','1,200','▥']],
    city:[['park','Pocket park','1,500','♧'],['plaza','Town plaza','2,400','✧'],['school','School','8,000','▣'],['hospital','Clinic','15,000','✚']],
    nature:[['tree','Tree','120','♣'],['lake','Pond','900','◉'],['playground','Playground','1,100','♢']],
    services:[['police','Police','12,000','◆'],['fire','Fire station','12,000','✚'],['busstop','Bus stop','1,800','▣']],
    utilities:[['power','Power plant','20,000','ϟ'],['water','Water tower','9,000','◉'],['sewage','Sewage','7,000','≋']]
  };
  const costs = {road:250,avenue:450,highway:900,bridge:800,residential:600,commercial:800,industrial:700,office:1200,park:1500,plaza:2400,school:8000,hospital:15000,tree:120,lake:900,playground:1100,police:12000,fire:12000,busstop:1800,power:20000,water:9000,sewage:7000};
  const names = {road:'Local road',avenue:'Avenue',highway:'Highway',bridge:'Bridge',residential:'Residential zone',commercial:'Commercial zone',industrial:'Industrial zone',office:'Office district',park:'Pocket park',plaza:'Town plaza',school:'School',hospital:'Clinic',tree:'Tree',lake:'Pond',playground:'Playground',police:'Police station',fire:'Fire station',busstop:'Bus stop',power:'Power plant',water:'Water tower',sewage:'Sewage works'};
  const state = {roads:new Set(), buildings:[], zones:new Map(), cars:[], mode:'build', category:'roads', tool:'road', bulldoze:false, camera:{x:31,z:31,dx:0,dy:-18,zoom:1.12}, player:{x:31,z:30,heading:0,walking:true,jump:0}, vehicle:null, money:125000,population:2480,happiness:78,jobs:1320,day:12,minutes:480,weather:'clear', paused:false, speed:1, elapsed:0, lastSave:0, pointer:{x:0,y:0,down:false,drag:false,startX:0,startY:0,lastX:0,y:0,lastY:0,world:null}, mobile:{x:0,y:0,run:false,drive:{}} };
  const key = (x,z) => `${x},${z}`;
  const parseKey = k => k.split(',').map(Number);
  const clamp = (n,a,b) => Math.max(a,Math.min(b,n));
  const seeded = (x,z,s=17) => {const a=Math.sin(x*127.1+z*311.7+s*74.7)*43758.5453;return a-Math.floor(a)};
  const isRoad = (x,z) => state.roads.has(key(x,z));
  const isWater = (x,z) => x>=7 && x<=10 && z>=-1 && z<=W;
  function starterCity(){
    for(let x=14;x<=49;x++){state.roads.add(key(x,19));state.roads.add(key(x,31));state.roads.add(key(x,43));}
    for(let z=19;z<=43;z++){state.roads.add(key(14,z));state.roads.add(key(26,z));state.roads.add(key(38,z));state.roads.add(key(49,z));}
    for(let x=8;x<=12;x++) state.roads.add(key(x,31));
    state.roads.add(key(13,31));
    const add=(type,x,z,extra={})=>state.buildings.push({id:`b${Math.random().toString(36).slice(2,8)}`,type,x,z,level:1,...extra});
    const placements=[['residential',16,21],['residential',20,21],['residential',22,24],['residential',16,27],['residential',20,27],['commercial',28,21],['office',32,21],['commercial',34,25],['office',40,21],['residential',40,26],['residential',44,26],['industrial',41,34],['industrial',45,37],['park',20,34],['school',29,35],['hospital',34,35],['plaza',30,25],['busstop',26,30],['busstop',38,30],['police',17,39],['fire',45,39],['power',47,32],['water',17,33]];
    for(const [t,x,z] of placements)add(t,x,z);
    for(let x=16;x<=22;x+=2)for(let z=22;z<=25;z+=2)state.zones.set(key(x,z),'residential');
    for(let i=0;i<8;i++){const z=[19,31,43][i%3],x=16+i*4;state.cars.push({x,z,heading: i%2?Math.PI/2:-Math.PI/2,speed:0,color:['#e4d7b6','#577b7a','#b46d52','#d0b85b'][i%4],ai:true,route:i%2?'ew':'ew'});}
  }
  function resize(){const dpr=Math.min(window.devicePixelRatio||1,2);canvas.width=Math.floor(innerWidth*dpr);canvas.height=Math.floor(innerHeight*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);}
  window.addEventListener('resize',resize);resize();
  function tileScreen(x,z,h=0){const c=state.camera,tw=TILE_W*c.zoom,th=TILE_H*c.zoom;return{x:innerWidth/2+c.dx+(x-c.x-z+c.z)*tw/2,y:innerHeight*.47+c.dy+(x-c.x+z-c.z)*th/2-h*c.zoom};}
  function screenWorld(sx,sy){const c=state.camera,tw=TILE_W*c.zoom,th=TILE_H*c.zoom,dx=(sx-innerWidth/2-c.dx)/(tw/2),dy=(sy-innerHeight*.47-c.dy)/(th/2);return{x:Math.floor(c.x-c.z+(dx+dy)/2),z:Math.floor(-c.x+c.z+(dy-dx)/2)};}
  function diamond(x,z,fill,stroke){const p=tileScreen(x,z);ctx.beginPath();ctx.moveTo(p.x,p.y-TILE_H*state.camera.zoom/2);ctx.lineTo(p.x+TILE_W*state.camera.zoom/2,p.y);ctx.lineTo(p.x,p.y+TILE_H*state.camera.zoom/2);ctx.lineTo(p.x-TILE_W*state.camera.zoom/2,p.y);ctx.closePath();ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=.6;ctx.stroke();}}
  function terrainHeight(x,z){const edge=Math.min(x,z,W-x,W-z), hills=Math.max(0,7-Math.hypot(x-54,z-8)*.16)+Math.max(0,5-Math.hypot(x-55,z-54)*.17);return edge<6?Math.floor((6-edge)*.48+seeded(x,z)*.7):Math.floor(hills+seeded(x,z,3)*.65);}
  function inPark(x,z){return state.buildings.some(b=>['park','plaza','playground'].includes(b.type)&&Math.abs(b.x-x)<2&&Math.abs(b.z-z)<2)}
  function drawTerrain(){
    const c=state.camera, span=Math.ceil(Math.max(innerWidth/(TILE_W*c.zoom/2),innerHeight/(TILE_H*c.zoom/2))*.65)+5;
    const cx=Math.round(c.x),cz=Math.round(c.z);
    const minX=clamp(cx-span,0,W-1),maxX=clamp(cx+span,0,W-1),minZ=clamp(cz-span,0,W-1),maxZ=clamp(cz+span,0,W-1);
    const tiles=[];for(let x=minX;x<=maxX;x++)for(let z=minZ;z<=maxZ;z++)tiles.push([x,z]);tiles.sort((a,b)=>(a[0]+a[1])-(b[0]+b[1]));
    for(const [x,z] of tiles){const h=terrainHeight(x,z);if(isWater(x,z)){diamond(x,z,((x+z)%2?'#4c8f95':'#548f96'));continue;}let col=COLORS[Math.floor(seeded(x,z)*COLORS.length)];if(x>12&&x<51&&z>18&&z<44)col=COLORS[1];if(isRoad(x,z))col=roadColor(x,z);diamond(x,z,col);
      if(h>0&&!isRoad(x,z)){const p=tileScreen(x,z);const hh=h*state.camera.zoom;ctx.fillStyle='#667b61';ctx.beginPath();ctx.moveTo(p.x-TILE_W*state.camera.zoom/2,p.y);ctx.lineTo(p.x,p.y+TILE_H*state.camera.zoom/2);ctx.lineTo(p.x,p.y+TILE_H*state.camera.zoom/2-hh);ctx.lineTo(p.x-TILE_W*state.camera.zoom/2,p.y-hh);ctx.closePath();ctx.fill();}
      if(!isRoad(x,z)&&((seeded(x,z,10)>.965&&!(x>13&&x<51&&z>18&&z<44))||inPark(x,z)&&seeded(x,z,9)>.75))drawTree(x,z,h);
      if(isRoad(x,z))drawRoadMarking(x,z);
      if(isWater(x,z)&&isRoad(x,z)){} // roadway is drawn above water as a bridge deck below
    }
  }
  function roadColor(x,z){if(isWater(x,z))return '#777b76';return '#555e5b'}
  function roadNeighbors(x,z){return [[1,0],[-1,0],[0,1],[0,-1]].filter(([a,b])=>isRoad(x+a,z+b)).length}
  function drawRoadMarking(x,z){const p=tileScreen(x,z),s=state.camera.zoom,n=roadNeighbors(x,z);ctx.save();ctx.translate(p.x,p.y);ctx.strokeStyle='#d5c996aa';ctx.lineWidth=1.1*s;ctx.setLineDash([4*s,4*s]);if(isRoad(x+1,z)||isRoad(x-1,z)){ctx.beginPath();ctx.moveTo(-TILE_W*s*.34,0);ctx.lineTo(TILE_W*s*.34,0);ctx.stroke();}if((isRoad(x,z+1)||isRoad(x,z-1))&&n<=2){ctx.beginPath();ctx.moveTo(0,-TILE_H*s*.33);ctx.lineTo(0,TILE_H*s*.33);ctx.stroke();}ctx.setLineDash([]);ctx.restore();}
  function drawTree(x,z,h=0){const p=tileScreen(x,z,h);const s=state.camera.zoom,scale=.65+seeded(x,z,2)*.4;ctx.fillStyle='#283c34aa';ctx.beginPath();ctx.ellipse(p.x+2*s,p.y+2*s,7*s,3*s,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#725b42';ctx.fillRect(p.x-1*s,p.y-9*s,2*s,9*s);ctx.fillStyle=seeded(x,z,4)>.5?'#315f4c':'#3e7054';for(let i=0;i<3;i++){ctx.beginPath();ctx.ellipse(p.x,p.y-(10+i*5)*s,6*scale*s,5*scale*s,0,0,Math.PI*2);ctx.fill();}ctx.fillStyle='#71905e';ctx.beginPath();ctx.ellipse(p.x-2*s,p.y-23*s,2*scale*s,2*scale*s,0,0,Math.PI*2);ctx.fill();}
  function drawWorld(){
    ctx.clearRect(0,0,innerWidth,innerHeight);const sky=ctx.createLinearGradient(0,0,0,innerHeight);sky.addColorStop(0,'#87a294');sky.addColorStop(.52,'#b3c2a1');sky.addColorStop(1,'#78917c');ctx.fillStyle=sky;ctx.fillRect(0,0,innerWidth,innerHeight);
    drawTerrain();
    const entities=[...state.buildings.map(b=>({kind:'building',...b})),...state.cars.map((v,i)=>({kind:'car',...v,index:i})),{kind:state.vehicle?'vehiclePlayer':'player',...(state.vehicle||state.player)}];entities.sort((a,b)=>(a.x+a.z)-(b.x+b.z));
    for(const e of entities){if(e.kind==='building')drawBuilding(e);else if(e.kind==='car'||e.kind==='vehiclePlayer')drawCar(e);else drawPerson(e);}
    if(state.mode==='build'&&state.pointer.world){const q=state.pointer.world;diamond(q.x,q.z,state.bulldoze?'#d4756266':'#d9efaa55',state.bulldoze?'#e59a7d':'#e0f2c5');}
    drawWorldWeather();drawNight();
  }
  const palettes={residential:['#d4c6a9','#a99578'],commercial:['#a8b7b2','#718781'],industrial:['#a89576','#827458'],office:['#9cb6b4','#63817d'],park:['#73a779','#4e845f'],plaza:['#bbb79e','#99947d'],school:['#d1c29b','#9a886b'],hospital:['#e5e4d7','#9aa7a1'],police:['#9aaeb0','#657a82'],fire:['#bd7c64','#8f554b'],power:['#777d75','#555b55'],water:['#a9b5a2','#778a7a'],busstop:['#8cb9b0','#628a82'],tree:['#3f7352','#31583e'],lake:['#659aa0','#4c7f84'],playground:['#ad9169','#8d7556'],sewage:['#808b80','#626c62']};
  function dims(b){if(['office','commercial'].includes(b.type))return [1.35,1.3, b.type==='office'?5+seeded(b.x,b.z)*5:3+seeded(b.x,b.z)*3];if(b.type==='residential')return [1.22,1.18,2+seeded(b.x,b.z)*1.3];if(b.type==='industrial')return [1.7,1.35,2.2];if(['park','plaza','playground','tree','lake','busstop'].includes(b.type))return [1.4,1.25,.25];if(['hospital','school'].includes(b.type))return [1.9,1.6,2.5];return [1.45,1.35,2.2]}
  function drawBuilding(b){
    const [w,d,h0]=dims(b),s=state.camera.zoom,h=h0+(b.level-1)*.65,p=tileScreen(b.x,b.z);const wx=TILE_W*s,wy=TILE_H*s,hw=w*wx/2,hd=d*wx/2,hh=h*s;
    ctx.save();ctx.fillStyle='#18272244';ctx.beginPath();ctx.ellipse(p.x+4*s,p.y+4*s,Math.max(hw,hd)*.9,Math.max(hw,hd)*.42,0,0,Math.PI*2);ctx.fill();
    if(b.type==='park'||b.type==='plaza'||b.type==='playground'||b.type==='lake'||b.type==='tree'){drawLandmark(b,p,s,w,d);ctx.restore();return;}
    const [top,side]=palettes[b.type]||['#c4c0ad','#958e7b'];const left={x:p.x-hw,y:p.y},right={x:p.x+hd,y:p.y},front={x:p.x,y:p.y+hw};
    ctx.fillStyle=side;ctx.beginPath();ctx.moveTo(left.x,left.y);ctx.lineTo(p.x,left.y+hh);ctx.lineTo(front.x,front.y+hh);ctx.lineTo(front.x,front.y);ctx.closePath();ctx.fill();
    ctx.fillStyle=shade(side,1.12);ctx.beginPath();ctx.moveTo(right.x,right.y);ctx.lineTo(p.x,right.y+hh);ctx.lineTo(front.x,front.y+hh);ctx.lineTo(front.x,front.y);ctx.closePath();ctx.fill();
    ctx.fillStyle=top;ctx.beginPath();ctx.moveTo(p.x,p.y-hd);ctx.lineTo(p.x+hd,p.y);ctx.lineTo(p.x,p.y+hw);ctx.lineTo(p.x-hw,p.y);ctx.closePath();ctx.fill();
    const windows=Math.min(5,Math.max(1,Math.floor(w*2)));for(let row=0;row<Math.min(5,Math.floor(h/1.1));row++)for(let col=0;col<windows;col++){const yy=p.y-hh+(row+1)*hh/(Math.floor(h/1.1)+1);const xx=p.x-hw+(col+1)*hw/(windows+1);ctx.fillStyle=b.type==='hospital'?'#d9f4ec':b.type==='office'?'#bce3d6':'#b6c8a9';ctx.fillRect(xx,yy,2*s,2.4*s);ctx.fillStyle='#283a38';ctx.fillRect(p.x+(col+1)*hd/(windows+1),yy,2*s,2.4*s);}
    if(b.type==='residential'){ctx.strokeStyle='#8c745d';ctx.lineWidth=1*s;ctx.beginPath();ctx.moveTo(p.x,p.y-hh);ctx.lineTo(p.x,p.y-hh-5*s);ctx.stroke();}
    if(['school','hospital','police','fire','power','water','busstop'].includes(b.type)){ctx.fillStyle='#f0f3db';ctx.font=`bold ${6*s}px sans-serif`;ctx.textAlign='center';ctx.fillText(({school:'S',hospital:'+',police:'P',fire:'F',power:'ϟ',water:'W',busstop:'B'})[b.type],p.x,p.y-hh+6*s);}
    if(state.mode==='build'){ctx.fillStyle='#f5fbef';ctx.font=`${7*s}px sans-serif`;ctx.textAlign='center';ctx.fillText(b.level>1?`LV ${b.level}`:'',p.x,p.y-hh-4*s);}
    ctx.restore();
  }
  function shade(hex,f){const n=parseInt(hex.slice(1),16),r=clamp((n>>16)*f,0,255),g=clamp(((n>>8)&255)*f,0,255),b=clamp((n&255)*f,0,255);return `rgb(${r|0},${g|0},${b|0})`}
  function drawLandmark(b,p,s,w,d){
    if(b.type==='tree'){drawTree(b.x,b.z);return;}
    if(b.type==='lake'){ctx.fillStyle='#538e92';ctx.beginPath();ctx.ellipse(p.x,p.y,11*s,6*s,0,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#9cc3a4';ctx.stroke();return;}
    ctx.fillStyle=b.type==='park'?'#679b66':b.type==='playground'?'#c5ad7f':'#a7a28e';ctx.beginPath();ctx.moveTo(p.x-w*TILE_W*s/2,p.y);ctx.lineTo(p.x,p.y-d*TILE_W*s/2);ctx.lineTo(p.x+w*TILE_W*s/2,p.y);ctx.lineTo(p.x,p.y+w*TILE_W*s/2);ctx.closePath();ctx.fill();
    if(b.type==='playground'){ctx.fillStyle='#d27f61';ctx.fillRect(p.x-5*s,p.y-2*s,10*s,2*s);ctx.strokeStyle='#775e43';ctx.beginPath();ctx.moveTo(p.x-4*s,p.y);ctx.lineTo(p.x-4*s,p.y+5*s);ctx.moveTo(p.x+4*s,p.y);ctx.lineTo(p.x+4*s,p.y+5*s);ctx.stroke();}
    else if(b.type==='park'){for(let i=0;i<4;i++)drawTree(b.x-0.4+i*.28,b.z+(i%2)*.34,0);}
    else{ctx.strokeStyle='#ddd0b6';ctx.lineWidth=1*s;ctx.beginPath();ctx.moveTo(p.x-8*s,p.y);ctx.lineTo(p.x+8*s,p.y);ctx.moveTo(p.x,p.y-4*s);ctx.lineTo(p.x,p.y+4*s);ctx.stroke();}
  }
  function drawCar(car){const p=tileScreen(car.x,car.z,.22),s=state.camera.zoom;ctx.save();ctx.translate(p.x,p.y);ctx.rotate((car.heading||0)+Math.PI/4);const color=car.color||'#d5d9c9';ctx.fillStyle='#17211e66';ctx.beginPath();ctx.ellipse(2*s,4*s,10*s,5*s,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#263431';ctx.fillRect(-8*s,-4*s,16*s,8*s);ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(-7*s,-4*s);ctx.lineTo(-5*s,-7*s);ctx.lineTo(4*s,-7*s);ctx.lineTo(8*s,-3*s);ctx.lineTo(8*s,4*s);ctx.lineTo(-8*s,4*s);ctx.closePath();ctx.fill();ctx.fillStyle='#a7c7bd';ctx.fillRect(-4*s,-5.7*s,7*s,3*s);ctx.fillStyle='#f4ddaa';ctx.fillRect(6*s,-2*s,2*s,1.5*s);ctx.fillRect(6*s,2*s,2*s,1.5*s);ctx.restore();}
  function drawPerson(person){const p=tileScreen(person.x,person.z,person.jump||0),s=state.camera.zoom,walking=person.walking!==false;ctx.save();ctx.fillStyle='#19241f66';ctx.beginPath();ctx.ellipse(p.x,p.y+3*s,5*s,2.4*s,0,0,Math.PI*2);ctx.fill();const gait=walking?Math.sin(performance.now()/90)*1.6*s:0;ctx.strokeStyle='#27332e';ctx.lineWidth=2.2*s;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(p.x-1*s,p.y-7*s);ctx.lineTo(p.x-2*s+gait,p.y);ctx.moveTo(p.x+1*s,p.y-7*s);ctx.lineTo(p.x+2*s-gait,p.y);ctx.stroke();ctx.fillStyle='#426b63';ctx.beginPath();ctx.ellipse(p.x,p.y-9*s,3.8*s,5.5*s,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#c8916d';ctx.beginPath();ctx.arc(p.x,p.y-16*s,3*s,0,Math.PI*2);ctx.fill();ctx.fillStyle='#38483e';ctx.beginPath();ctx.arc(p.x,p.y-17*s,3.3*s,Math.PI,Math.PI*2);ctx.fill();ctx.restore();}
  function drawWorldWeather(){if(state.weather==='rain'){ctx.fillStyle='#b9ccce18';ctx.fillRect(0,0,innerWidth,innerHeight);ctx.strokeStyle='#dceae35c';ctx.lineWidth=.7;for(let i=0;i<80;i++){const x=(i*173+performance.now()*.17)%innerWidth,y=(i*97+performance.now()*.65)%innerHeight;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-3,y+9);ctx.stroke();}}}
  function drawNight(){const h=(state.minutes/60)%24;const darkness=clamp((Math.cos((h-12)/12*Math.PI)+.1)*.32,0,.4);if(darkness>.01){ctx.fillStyle=`rgba(18,30,51,${darkness})`;ctx.fillRect(0,0,innerWidth,innerHeight);}}
  function renderAssets(){const list=itemData[state.category]||[];ui.assets.innerHTML=list.map(([id,n,c,icon])=>`<button class="asset ${state.tool===id?'selected':''}" data-tool="${id}"><span class="cost">$${c}</span><span class="asset-icon">${icon}</span><span>${n}</span></button>`).join('');ui.assets.querySelectorAll('[data-tool]').forEach(b=>b.addEventListener('click',()=>selectTool(b.dataset.tool)));}
  function selectTool(tool){state.tool=tool;state.bulldoze=false;document.getElementById('bulldozer').classList.remove('selected');renderAssets();ui['tool-cost'].textContent=`${names[tool].toUpperCase()} · $${costs[tool].toLocaleString()}${['road','avenue','highway','bridge'].includes(tool)?' / tile':''}`;ui['context-label'].textContent=tool==='road'||tool==='avenue'||tool==='highway'||tool==='bridge'?'Click or drag to draw connected roads':`Click the ground to place ${names[tool].toLowerCase()}`;}
  function notify(message){ui.toast.textContent=message;ui.toast.classList.add('show');clearTimeout(notify.timer);notify.timer=setTimeout(()=>ui.toast.classList.remove('show'),2100);}
  function setMode(mode){state.mode=mode;document.querySelectorAll('.rail-button[data-mode]').forEach(b=>b.classList.toggle('active',b.dataset.mode===mode));ui['build-panel'].style.display=mode==='build'?'':'none';ui['mode-hint'].classList.toggle('show',mode==='roam');ui['drive-hud'].classList.toggle('show',mode==='drive');document.getElementById('drive-controls').classList.toggle('show',mode==='drive');document.querySelector('#tool-context .context-key').textContent=mode.toUpperCase();ui['context-label'].textContent=mode==='build'?'Select a road or building, then click the city':mode==='roam'?'WASD / joystick to explore · E enters a nearby vehicle':'WASD or touch controls to drive · E exits vehicle';if(mode==='drive'&&!state.vehicle)enterVehicle();if(mode!=='drive'&&state.vehicle)exitVehicle(false);if(mode!=='build'&&mode!=='drive'){state.camera.x=state.player.x;state.camera.z=state.player.z;}notify(`${mode[0].toUpperCase()+mode.slice(1)} mode`);}
  function canPlace(x,z,type){if(x<1||z<1||x>=W-1||z>=W-1)return false;if(type==='road'||type==='avenue'||type==='highway'||type==='bridge')return !state.buildings.some(b=>b.x===x&&b.z===z);if(isWater(x,z)&&type!=='bridge'&&type!=='lake')return false;if(isRoad(x,z))return false;if(state.buildings.some(b=>b.x===x&&b.z===z))return false;return true;}
  function placeAt(x,z){if(state.bulldoze){const bi=state.buildings.findIndex(b=>b.x===x&&b.z===z);if(bi>=0){state.buildings.splice(bi,1);state.money+=Math.round((costs[state.tool]||600)*.35);notify('Building removed · partial refund');return;}if(state.roads.delete(key(x,z))){state.money+=80;notify('Road removed · $80 refund');return;}notify('Nothing to remove here');return;}
    const t=state.tool,cost=costs[t]||600;if(state.money<cost){notify('Not enough treasury funds');return;}if(!canPlace(x,z,t)){notify('That location is blocked');return;}
    if(['road','avenue','highway','bridge'].includes(t)){state.roads.add(key(x,z));if(isWater(x,z)&&t!=='bridge')notify('Road laid across channel · bridge deck assumed');}
    else if(t==='residential'||t==='commercial'||t==='industrial'||t==='office'){state.zones.set(key(x,z),t);const type=t==='residential'?'residential':t;state.buildings.push({id:`b${Date.now()}${Math.random()}`,type,x,z,level:1,zone:true});}
    else state.buildings.push({id:`b${Date.now()}${Math.random()}`,type:t,x,z,level:1});
    state.money-=cost;notify(`${names[t]} placed · −$${cost.toLocaleString()}`);updateHUD();
  }
  function interpolateRoad(a,b){const dx=b.x-a.x,dz=b.z-a.z,n=Math.max(Math.abs(dx),Math.abs(dz));for(let i=0;i<=n;i++){const x=Math.round(a.x+dx*i/Math.max(1,n)),z=Math.round(a.z+dz*i/Math.max(1,n));if(!isRoad(x,z)&&!state.buildings.some(q=>q.x===x&&q.z===z)){if(state.money>=costs[state.tool]){state.roads.add(key(x,z));state.money-=costs[state.tool];}}}updateHUD();}
  function objectAt(x,z){return state.buildings.find(b=>Math.abs(b.x-x)<1&&Math.abs(b.z-z)<1)}
  function interact(){if(state.vehicle){exitVehicle();return;}const near=state.cars.find(c=>Math.hypot(c.x-state.player.x,c.z-state.player.z)<2.1);if(near){state.vehicle=near;state.player.walking=false;notify('Entered vehicle · WASD to drive');setMode('drive');return;}const b=state.buildings.find(q=>Math.hypot(q.x-state.player.x,q.z-state.player.z)<1.8);if(b){if(['residential','commercial','office','industrial'].includes(b.type)&&b.level<5){b.level++;state.happiness=clamp(state.happiness+1,0,100);notify(`${names[b.type]} upgraded to level ${b.level}`);}else notify(`${names[b.type]||b.type} · connected to city services`);return;}notify('Nothing to interact with nearby');}
  function enterVehicle(){if(state.vehicle)return;let car=state.cars.find(c=>Math.hypot(c.x-state.player.x,c.z-state.player.z)<3);if(!car)car=state.cars.find(c=>!c.ai);if(!car){car={x:state.player.x+1,z:state.player.z,heading:0,speed:0,color:'#be755f',ai:false};state.cars.push(car);}car.ai=false;car.speed=0;state.vehicle=car;state.player.walking=false;notify('Vehicle ready · WASD drive, E exit');}
  function exitVehicle(message=true){if(!state.vehicle)return;state.player.x=state.vehicle.x+.8;state.player.z=state.vehicle.z+.5;state.vehicle.ai=false;state.vehicle=null;state.player.walking=true;if(message)notify('Exited vehicle');if(state.mode==='drive'){state.mode='roam';document.querySelectorAll('.rail-button[data-mode]').forEach(b=>b.classList.toggle('active',b.dataset.mode==='roam'));ui['drive-hud'].classList.remove('show');ui['drive-controls'].classList.remove('show');ui['mode-hint'].classList.add('show');}}
  const keys=new Set();
  function update(dt){
    const p=state.player,run=keys.has('Shift')||state.mobile.run,up=keys.has('w')||keys.has('ArrowUp')||state.mobile.y<-.18,down=keys.has('s')||keys.has('ArrowDown')||state.mobile.y>.18,left=keys.has('a')||keys.has('ArrowLeft')||state.mobile.x<-.18,right=keys.has('d')||keys.has('ArrowRight')||state.mobile.x>.18;
    if(state.mode==='roam'&&!state.vehicle){let mx=(right?1:0)-(left?1:0),mz=(down?1:0)-(up?1:0),m=Math.hypot(mx,mz)||1;p.x=clamp(p.x+mx/m*dt*(run?7.2:3.8),1,W-2);p.z=clamp(p.z+mz/m*dt*(run?7.2:3.8),1,W-2);p.walking=!!(mx||mz);if(p.walking)p.heading=Math.atan2(mz,mx);if(state.mobile.jump){p.jump=Math.max(0,Math.sin((performance.now()-state.mobile.jump)/260*Math.PI)*.65);if(p.jump===0)state.mobile.jump=0;}}
    if(state.vehicle){const v=state.vehicle;const accelerate=up||state.mobile.drive.accelerate,reverse=down||state.mobile.drive.brake,steer=(right||state.mobile.drive.right?1:0)-(left||state.mobile.drive.left?1:0);v.speed=clamp(v.speed+(accelerate?dt*4.8:0)-(reverse?dt*7:0)-(!accelerate&&!reverse?dt*1.1:0),-3.1,10);if(keys.has(' ')||state.mobile.drive.brake)v.speed*=Math.max(0,1-dt*3);v.heading+=steer*dt*(.65+Math.abs(v.speed)*.07)*Math.sign(v.speed||1);const nx=clamp(v.x+Math.cos(v.heading)*v.speed*dt*.36,1,W-2),nz=clamp(v.z+Math.sin(v.heading)*v.speed*dt*.36,1,W-2);if(!isWater(Math.round(nx),Math.round(nz))||isRoad(Math.round(nx),Math.round(nz))){v.x=nx;v.z=nz;}else v.speed*=.3;}
    for(const c of state.cars){if(c.ai){c.x+=Math.cos(c.heading)*dt*.48;if(c.x>49)c.x=14;if(c.x<14)c.x=49;}}
    const target=state.vehicle||p;if(state.mode!=='build'){state.camera.x+=(target.x-state.camera.x)*Math.min(1,dt*3);state.camera.z+=(target.z-state.camera.z)*Math.min(1,dt*3);}
    state.minutes+=dt*state.speed*1.3;if(state.minutes>=1440){state.minutes-=1440;state.day++;}
    state.elapsed+=dt;if(state.elapsed>15){state.elapsed=0;const houses=state.buildings.filter(b=>b.type==='residential').length,work=state.buildings.filter(b=>['commercial','office','industrial'].includes(b.type)).length;state.population=clamp(state.population+Math.floor((houses*3+work*.6)*.04),0,999999);state.jobs=clamp(1320+work*12,0,99999);state.money+=Math.round((220+work*19-houses*4)*state.speed);state.happiness=clamp(state.happiness+(state.buildings.some(b=>b.type==='park')?1:0)-(state.money<0?2:0),15,99);if(Math.random()<.025)notify(['A new family moved into Northstar','Local businesses report a good week','Transit connections are running smoothly'][Math.floor(Math.random()*3)]);updateHUD();}
    state.lastSave+=dt;if(state.lastSave>40){state.lastSave=0;saveSlot(0,true);}
    const speed=Math.abs(state.vehicle?.speed||0);const speedHud=ui['drive-hud'];speedHud.querySelector('strong').innerHTML=`${Math.round(speed*12)} <small>KM/H</small>`;speedHud.querySelector('.speed-track i').style.width=`${Math.min(100,speed*9)}%`;
    if(state.vehicle){state.player.x=state.vehicle.x;state.player.z=state.vehicle.z;}
  }
  function updateHUD(){ui.population.textContent=state.population.toLocaleString();ui.money.textContent='$'+Math.round(state.money).toLocaleString();ui.happiness.textContent=state.happiness+'%';ui.jobs.textContent=state.jobs.toLocaleString();const homes=state.buildings.filter(b=>b.type==='residential').length;ui.housing.textContent=`${clamp(82-homes*2,36,95)}%`;ui.traffic.textContent=state.roads.size>70?'MODERATE':'LIGHT';ui.income.textContent=`+$${Math.round(220+state.jobs*.75).toLocaleString()}`;const hh=Math.floor(state.minutes/60)%24,mm=Math.floor(state.minutes%60);ui.clock.textContent=`${String(hh).padStart(2,'0')}:${String(mm).padStart(2,'0')}`;ui.date.textContent=`${['MON','TUE','WED','THU','FRI','SAT','SUN'][Math.floor(state.day/1)%7]} · MAY ${state.day}`;ui['weather-icon'].textContent=state.weather==='rain'?'☂':'☀';}
  function saveSlot(slot,silent=false){try{const data={roads:[...state.roads],buildings:state.buildings,zones:[...state.zones],cars:state.cars.map(c=>({...c,ai:true})),money:state.money,population:state.population,happiness:state.happiness,jobs:state.jobs,day:state.day,minutes:state.minutes,weather:state.weather};localStorage.setItem(`citybuilder1-slot-${slot}`,JSON.stringify(data));localStorage.setItem(`citybuilder1-slot-${slot}-date`,new Date().toISOString());if(!silent)notify(`City saved to slot ${slot+1}`);}catch(e){if(!silent)notify('Save failed: browser storage is unavailable');}}
  function loadSlot(slot){try{const raw=localStorage.getItem(`citybuilder1-slot-${slot}`);if(!raw){notify('That save slot is empty');return false;}const d=JSON.parse(raw);state.roads=new Set(d.roads||[]);state.buildings=d.buildings||[];state.zones=new Map(d.zones||[]);state.cars=(d.cars||[]).map(c=>({...c,ai:true}));state.vehicle=null;for(const k of ['money','population','happiness','jobs','day','minutes','weather'])if(d[k]!==undefined)state[k]=d[k];updateHUD();renderWorld();notify(`Loaded city from slot ${slot+1}`);return true;}catch{notify('Could not load this save');return false;}}
  function showModal(title,content){ui['modal-content'].innerHTML=`<h2>${title}</h2>${content}`;ui.modal.showModal();}
  function openSaves(){const slots=[0,1,2].map(i=>{const date=localStorage.getItem(`citybuilder1-slot-${i}-date`);return `<button class="save-slot" data-save="${i}"><strong>Save slot ${i+1}</strong><small>${date?new Date(date).toLocaleString():'Empty slot'}</small><span><button class="modal-action" data-load="${i}">Load</button><button class="modal-action" data-save-now="${i}">Save here</button></span></button>`;}).join('');showModal('Save & load city','<p>Your city is autosaved every 40 seconds to slot 1. Save manually to any slot.</p><div class="save-grid">'+slots+'</div>');ui['modal-content'].querySelectorAll('[data-save-now]').forEach(b=>b.addEventListener('click',e=>{e.stopPropagation();saveSlot(+b.dataset.saveNow);openSaves();}));ui['modal-content'].querySelectorAll('[data-load]').forEach(b=>b.addEventListener('click',e=>{e.stopPropagation();if(loadSlot(+b.dataset.load))ui.modal.close();}));}
  function openStats(){showModal('Northstar · city report',`<p>Mayor's dashboard · Week ${Math.ceil(state.day/7)} of May</p><div class="stats-grid"><div class="stat-tile"><small>RESIDENTS</small><b>${state.population.toLocaleString()}</b></div><div class="stat-tile"><small>EMPLOYMENT</small><b>${state.jobs.toLocaleString()}</b></div><div class="stat-tile"><small>HAPPINESS</small><b>${state.happiness}%</b></div><div class="stat-tile"><small>TREASURY</small><b>$${Math.round(state.money).toLocaleString()}</b></div><div class="stat-tile"><small>ROADS</small><b>${state.roads.size} tiles</b></div><div class="stat-tile"><small>BUILDINGS</small><b>${state.buildings.length}</b></div></div><p>Residents and jobs grow as you expand housing and workplaces. Parks support city happiness; services provide civic capacity.</p>`);}
  function openSettings(){showModal('Settings',`<p>Adjust simulation pace and city atmosphere. Changes apply immediately.</p><div class="stats-grid"><div class="stat-tile"><small>SIMULATION SPEED</small><div style="margin-top:8px"><button class="modal-action" data-speed="0.5">½×</button><button class="modal-action" data-speed="1">1×</button><button class="modal-action" data-speed="2">2×</button></div></div><div class="stat-tile"><small>WEATHER</small><div style="margin-top:8px"><button class="modal-action" data-weather="clear">Clear</button><button class="modal-action" data-weather="rain">Rain</button></div></div></div><p>Desktop: WASD to move/drive · Shift to run · E to interact · drag to pan in Build mode. On touchscreens use the joystick and action buttons.</p>`);ui['modal-content'].querySelectorAll('[data-speed]').forEach(b=>b.onclick=()=>{state.speed=+b.dataset.speed;notify(`Simulation ${state.speed}×`);});ui['modal-content'].querySelectorAll('[data-weather]').forEach(b=>b.onclick=()=>setWeather(b.dataset.weather));}
  function setWeather(weather){state.weather=weather;updateHUD();notify(weather==='rain'?'Rain moving across the county':'Clear skies over Northstar');}
  function openMap(){showModal('Northstar · district map',`<p>District overview · roads ${state.roads.size} tiles · ${state.buildings.length} buildings</p><canvas id="minimap" width="360" height="220" style="width:100%;background:#738e72;border-radius:8px"></canvas><p>Eastbank · Downtown · Old Quarter · Riverfront</p>`);const c=document.getElementById('minimap'),m=c.getContext('2d');m.fillStyle='#82a278';m.fillRect(0,0,360,220);m.fillStyle='#579199';m.fillRect(35,0,20,220);m.fillStyle='#59615d';for(const r of state.roads){const[x,z]=parseKey(r);m.fillRect(65+(x-14)*5,8+(z-19)*5,5,5);}for(const b of state.buildings){m.fillStyle=b.type==='park'?'#abd279':b.type==='residential'?'#eee1ac':'#b9d1c9';m.fillRect(65+(b.x-14)*5,8+(b.z-19)*5,5,5);}m.fillStyle='#fff';m.beginPath();m.arc(65+(state.player.x-14)*5,8+(state.player.z-19)*5,3,0,7);m.fill();}

  function renderWorld(){drawWorld();updateHUD();}

  let lastTime=performance.now();
  function frame(now){
    const dt=Math.min(.05,(now-lastTime)/1000||0);lastTime=now;
    if(!state.paused&&!ui.modal.open){update(dt);}
    drawWorld();
    requestAnimationFrame(frame);
  }

  document.querySelectorAll('.rail-button[data-mode]').forEach(b=>b.addEventListener('click',()=>setMode(b.dataset.mode)));
  document.querySelectorAll('.category').forEach(b=>b.addEventListener('click',()=>{state.category=b.dataset.category;document.querySelectorAll('.category').forEach(x=>x.classList.toggle('active',x===b));renderAssets();const first=itemData[state.category][0][0];selectTool(first);}));

  document.getElementById('bulldozer').addEventListener('click',e=>{state.bulldoze=!state.bulldoze;e.currentTarget.classList.toggle('selected',state.bulldoze);ui['tool-cost'].textContent=state.bulldoze?'BULLDOZER · 35% refund':'$'+costs[state.tool].toLocaleString();ui['context-label'].textContent=state.bulldoze?'Click a building or road to remove it':'Select a road or building, then click the city';});
  document.getElementById('collapse-build').addEventListener('click',()=>{const panel=ui['build-panel'];panel.classList.toggle('collapsed');});

  document.getElementById('zoom-in').addEventListener('click',()=>{state.camera.zoom=clamp(state.camera.zoom+.12,.65,1.65);});
  document.getElementById('zoom-out').addEventListener('click',()=>{state.camera.zoom=clamp(state.camera.zoom-.12,.65,1.65);});
  document.getElementById('home-camera').addEventListener('click',()=>{state.camera.zoom=1;state.camera.dx=0;state.camera.dy=0;if(state.mode==='build'){state.camera.x=31;state.camera.z=31;}else{state.camera.x=state.player.x;state.camera.z=state.player.z;}notify('Camera centered');});
  document.getElementById('weather-button').addEventListener('click',()=>setWeather(state.weather==='rain'?'clear':'rain'));
  document.getElementById('save-button').addEventListener('click',openSaves);
  document.getElementById('menu-button').addEventListener('click',openSettings);
  document.getElementById('map-button').addEventListener('click',openMap);
  document.getElementById('stats-button').addEventListener('click',openStats);
  document.getElementById('overview-button').addEventListener('click',openStats);
  document.getElementById('dismiss-toast').addEventListener('click',()=>document.getElementById('event-toast').classList.remove('show'));
  document.getElementById('modal-close').addEventListener('click',()=>ui.modal.close());

  canvas.addEventListener('pointerdown',e=>{canvas.setPointerCapture(e.pointerId);const p=state.pointer;p.down=true;p.drag=false;p.startX=p.lastX=e.clientX;p.startY=p.lastY=e.clientY;p.world=screenWorld(e.clientX,e.clientY);});
  canvas.addEventListener('pointermove',e=>{const p=state.pointer;p.world=screenWorld(e.clientX,e.clientY);if(!p.down)return;const dx=e.clientX-p.lastX,dy=e.clientY-p.lastY;if(Math.hypot(e.clientX-p.startX,e.clientY-p.startY)>5)p.drag=true;if(p.drag&&state.mode==='build'){state.camera.dx+=dx;state.camera.dy+=dy;}p.lastX=e.clientX;p.lastY=e.clientY;});
  canvas.addEventListener('pointerup',e=>{const p=state.pointer;const world=p.world;if(!p.drag&&state.mode==='build'&&world)placeAt(world.x,world.z);p.down=false;p.drag=false;});
  canvas.addEventListener('contextmenu',e=>e.preventDefault());

  window.addEventListener('keydown',e=>{const k=e.key.length===1?e.key.toLowerCase():e.key;if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' ','Tab'].includes(k)||k===' ')e.preventDefault();if(!e.repeat&&k.toLowerCase()==='e')interact();if(!e.repeat&&k==='Escape'){if(state.vehicle)exitVehicle();else if(ui.modal.open)ui.modal.close();}keys.add(k.toLowerCase());});
  window.addEventListener('keyup',e=>keys.delete(e.key.length===1?e.key.toLowerCase():e.key.toLowerCase()));
  window.addEventListener('blur',()=>keys.clear());

  const stickZone=ui['stick-zone'],stick=ui.stick;
  let stickPointer=null;
  function updateStick(e){const r=stickZone.getBoundingClientRect();const cx=r.left+r.width/2,cy=r.top+r.height/2;let dx=e.clientX-cx,dy=e.clientY-cy;const m=Math.hypot(dx,dy),limit=r.width*.34;if(m>limit){dx*=limit/m;dy*=limit/m;}state.mobile.x=dx/limit;state.mobile.y=dy/limit;stick.style.transform=`translate(${dx}px,${dy}px)`;}
  if(stickZone){stickZone.addEventListener('pointerdown',e=>{stickPointer=e.pointerId;stickZone.setPointerCapture(e.pointerId);updateStick(e);});stickZone.addEventListener('pointermove',e=>{if(e.pointerId===stickPointer)updateStick(e);});const resetStick=e=>{if(e.pointerId===stickPointer){stickPointer=null;state.mobile.x=0;state.mobile.y=0;stick.style.transform='translate(0,0)';}};stickZone.addEventListener('pointerup',resetStick);stickZone.addEventListener('pointercancel',resetStick);}
  document.getElementById('mobile-run').addEventListener('pointerdown',()=>state.mobile.run=true);document.getElementById('mobile-run').addEventListener('pointerup',()=>state.mobile.run=false);document.getElementById('mobile-run').addEventListener('pointerleave',()=>state.mobile.run=false);
  document.getElementById('mobile-jump').addEventListener('click',()=>{if(!state.mobile.jump)state.mobile.jump=performance.now();});
  document.getElementById('mobile-interact').addEventListener('click',interact);
  document.querySelectorAll('[data-drive]').forEach(b=>{const action=b.dataset.drive;const set=(v)=>state.mobile.drive[action]=v;b.addEventListener('pointerdown',()=>set(true));b.addEventListener('pointerup',()=>set(false));b.addEventListener('pointercancel',()=>set(false));b.addEventListener('pointerleave',()=>set(false));});

  starterCity();
  const restored=loadSlot(0);
  if(!restored)updateHUD();
  renderAssets();selectTool('road');setMode('build');
  document.getElementById('event-toast').classList.add('show');
  setTimeout(()=>document.getElementById('event-toast').classList.remove('show'),7000);
  requestAnimationFrame(frame);
})();
