import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export function buildStudio(T, canvas, hotspot, rooms, activate) {
  const renderer = new T.WebGLRenderer({canvas, antialias:true, powerPreference:'low-power'});
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
  renderer.outputColorSpace = T.SRGBColorSpace;
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(48, 1, 0.08, 160);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const unit = new T.BoxGeometry();
  const materialCache = new Map();
  function material(color, luminous = false) {
    const id = color + '/' + luminous;
    if (!materialCache.has(id)) materialCache.set(id, luminous ? new T.MeshBasicMaterial({color}) : new T.MeshStandardMaterial({color, roughness:.65, metalness:.16, flatShading:true}));
    return materialCache.get(id);
  }
  function mesh(parent, geometry, mat, x, y, z) {
    const obj = new T.Mesh(geometry,mat);
    obj.position.set(x,y,z);
    parent.add(obj);
    return obj;
  }
  function block(parent,x,y,z,w,h,d,color,lit=false) {
    const obj = mesh(parent,unit,material(color,lit),x,y,z);
    obj.scale.set(w,h,d);
    return obj;
  }
  function cylinder(parent,x,y,z,rTop,rBottom,h,color,sides=32,lit=false) {
    return mesh(parent,new T.CylinderGeometry(rTop,rBottom,h,sides),material(color,lit),x,y,z);
  }
  function ball(parent,x,y,z,r,color) {
    return mesh(parent,new T.IcosahedronGeometry(r,1),material(color),x,y,z);
  }
  function group(parent, x=0,y=0,z=0) {
    const g = new T.Group(); g.position.set(x,y,z); parent.add(g); return g;
  }
  function texture(w,h,draw) {
    const c = document.createElement('canvas'); c.width=w; c.height=h;
    draw(c.getContext('2d'),w,h);
    const tex = new T.CanvasTexture(c); tex.colorSpace=T.SRGBColorSpace; return tex;
  }
  function display(parent,x,y,z,w,h,map) {
    return mesh(parent,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,side:T.DoubleSide}),x,y,z);
  }
  const loader = new T.TextureLoader();
  const lilac = 0x9c83c5, cream = 0xffdfb1, ink = 0x25223e, metal = 0x595578, aqua = 0x7cffe9;
  const hemi = new T.HemisphereLight(0xffe7fc,0x9286d3,1.65); scene.add(hemi);
  const sunLight = new T.DirectionalLight(0xffdec1,2.1); sunLight.position.set(-5,8,6); scene.add(sunLight);
  const fill = new T.DirectionalLight(0x86e8ff,1.2); fill.position.set(6,3,-4); scene.add(fill);
  scene.background = texture(1024,512,(ctx,w,h) => {
    const grad=ctx.createLinearGradient(0,0,0,h);
    for (const [pos,c] of [[0,'#514687'],[.27,'#8077c6'],[.45,'#d19ecb'],[.51,'#ffccae'],[.65,'#af8db4'],[1,'#5e5179']]) grad.addColorStop(pos,c);
    ctx.fillStyle=grad; ctx.fillRect(0,0,w,h);
    for(let i=0;i<650;i++) {
      const x=(i*6221%1019), y=i*547%247;
      ctx.fillStyle=i%8?'#ffe9e2aa':'#fffffa';ctx.fillRect(x,y,i%11?1:2,1);
    }
  });
  scene.background.mapping = T.EquirectangularReflectionMapping;
  scene.fog = new T.FogExp2(0xbba2c9,.012);
  const shadowMap = texture(128,128,(ctx,w,h)=>{
    const wash=ctx.createRadialGradient(w/2,h/2,3,w/2,h/2,w/2);
    wash.addColorStop(0,'rgba(24,12,43,.82)');wash.addColorStop(.48,'rgba(24,12,43,.58)');wash.addColorStop(1,'rgba(24,12,43,0)');
    ctx.fillStyle=wash;ctx.fillRect(0,0,w,h);
  });
  const shadowMaterial=new T.MeshBasicMaterial({map:shadowMap,transparent:true,depthWrite:false});
  function contactShadow(parent,x,z,w,d,y=.062) {
    const shadow=mesh(parent,new T.PlaneGeometry(w,d),shadowMaterial,x,y,z);
    shadow.rotation.x=-Math.PI/2;
  }
  const exterior = group(scene);
  block(exterior,0,-.33,0,165,.6,165,0x575578);
  const landscape = new T.GridHelper(120,65,0xa6abb1,0x817d9b);
  landscape.position.y=-.018; exterior.add(landscape);
  for (let i=0; i<28; i++) {
    const a=i*Math.PI*2/28, r=35+(i*7%13);
    const hill=mesh(exterior,new T.ConeGeometry(7+(i%5)*2,6+i*7%12,5),material(i%2?0x8c83ae:0x9f94b3),Math.sin(a)*r,0,Math.cos(a)*r);
    hill.rotation.y=i*.63;
  }
  const planet=mesh(exterior,new T.SphereGeometry(4.3,48,32),material(0xffdeb7,true),-11,12,-30);
  const halo=mesh(exterior,new T.RingGeometry(5.2,6.75,90),new T.MeshBasicMaterial({color:0xfce1ca,side:T.DoubleSide,transparent:true,opacity:.83}),planet.position.x,planet.position.y,planet.position.z);
  halo.rotation.set(1.26,-.18,-.28);

  // Bevelled frames share the same octagonal opening as the sliding doors.
  function contour(w,h,c) { return [[-w/2,c],[-w/2,h-c],[-w/2+c,h],[w/2-c,h],[w/2,h-c],[w/2,c],[w/2-c,0],[-w/2+c,0]]; }
  function ring(parent,x,y,z,w,h,t,d,color,lit=false) {
    const pts=contour(w,h,.19*Math.min(w,h));
    const path=new T.Shape(pts.map(([a,b])=>new T.Vector2(a,b)));
    path.closePath();
    const inner=contour(w-2*t,h-2*t,Math.min(w,h)*.19-t*.45).reverse();
    const hole=new T.Path(inner.map(([a,b])=>new T.Vector2(a,b+t)));
    hole.closePath();path.holes.push(hole);
    return mesh(parent,new T.ExtrudeGeometry(path,{depth:d,bevelEnabled:false}),material(color,lit),x,y,z);
  }
  const house = group(scene);
  block(house,0,-.08,-.7,10.7,.26,10.9,metal);
  // Flat front wings give the entry the silhouette of a real building.
  for (const side of [-1,1]) {
    block(house,side*3.75,2.4,1.6,2.15,4.8,2.4,0x655777);
    for (let i=0;i<8;i++) block(house,side*(2.85+i*.23),2.3,2.84,.09,4.5,.125,0x9f879c);
    block(house,side*3.72,4.59,2.89,1.87,.12,.18,cream,true);
    block(house,side*3.7,.42,2.98,1.95,.35,.28,ink);
    for(let i=0;i<3;i++) block(house,side*(3.05+i*.25),.43,3.14,.1,.08,.05,aqua,true);
  }
  block(house,0,4.84,-.45,9.8,.38,7.1,0x746884);
  block(house,0,5.07,-.6,8.95,.13,6.6,cream);
  ring(house,0,.04,2.54,5.8,5.04,.51,.53,0xa491b0);
  ring(house,0,.12,3.06,5.2,4.78,.115,.06,cream,true);
  ring(house,0,.20,2.93,4.97,4.53,.22,.18,ink);
  ring(house,0,.28,3.05,4.62,4.31,.06,.04,aqua,true);
  for(const side of [-1,1]) {
    // Curved conduits wrap around each wing into the two door jambs.
    for(let i=0;i<2;i++) {
      const path=new T.CatmullRomCurve3([
        new T.Vector3(side*4.62,1.02+i*.22,3.02),new T.Vector3(side*4.14,.97+i*.22,3.1),
        new T.Vector3(side*3.85,.68+i*.22,3.14),new T.Vector3(side*3.12,.68+i*.22,3.12),
        new T.Vector3(side*2.9,1.1+i*.22,3.08)]);
      mesh(house,new T.TubeGeometry(path,22,.045,8,false),material(i?0x6a98ab:0xc999ad),0,0,0);
    }
    for(let i=0;i<4;i++) cylinder(house,side*(3.25+i*.3),4.86,1.71,.16,.16,.3,ink);
    plant(house,side*3.8,3.6);
    contactShadow(house,side*3.8,3.6,1.75,1.12,.061);
  }
  contactShadow(exterior,.2,1.5,14,12,.004);
  const leaves=[];
  for(const side of [-1,1]) {
    const leaf=group(house,side*1.11,.3,2.85); leaves.push(leaf);
    block(leaf,0,2,0,2.205,4,.18,0x51485e);
    for(let i=0;i<6;i++) block(leaf,.02, .55+i*.48,.104,1.85,.026,.04,metal);
    block(leaf,-side*.985,2,.13,.035,3.83,.035,0xffcf9f,true);
    block(leaf,side*.15,2.04,.15,1.18,.56,.12,ink);
  }
  function plaque(label,color='#ffdfa9') {
    return texture(1024,192,(ctx,w,h)=>{
      ctx.fillStyle='#292337';ctx.fillRect(0,0,w,h);
      ctx.fillStyle=color;ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 112px sans-serif';ctx.fillText(label,w/2,h/2+4,w*.93);
    });
  }
  display(house,0,4.87,3.28,2.08,.28,plaque('MAYTHAS'));
  const entryPad=group(house,2.99,.06,3.7);
  block(entryPad,0,.78,0,.4,1.45,.36,ink);
  block(entryPad,0,1.54,0,.65,.43,.2,metal);
  display(entryPad,0,1.55,.111,.53,.26,plaque('ENTER','#80ffdf'));
  block(entryPad,0,.74,.19,.13,.76,.025,aqua,true);
  for(let i=0;i<3;i++) {
    block(house,0,-.09+i*.045,4.72-i*.47,5.8-i*.3,.22,.98,metal);
    block(house,0,.032+i*.045,5.12-i*.47,5.42-i*.3,.02,.033,i===0?aqua:cream,true);
  }
  for(const side of [-1,1]) for(let i=0;i<6;i++) {
    block(exterior,side*2.35,.012,7+i*2,.07,.03,1.3,0xffd7b4,true);
  }
  // Interior shell, furnishings and framed objects use physical scene geometry.
  const interior=group(scene);
  block(interior,0,-.12,-.8,10.6,.32,10.7,0x413951);
  block(interior,0,2.5,-5.77,10.55,5.1,.22,0x746682);
  for(const side of [-1,1]) {
    block(interior,side*5.18,2.4,-1.1,.23,4.9,9.5,0x665b78);
    for(let i=0;i<5;i++) {
      block(interior,side*5.02,2.45,-4.6+i*1.7,.16,4.7,.11,lilac);
      block(interior,side*4.95,3.95,-4.55+i*1.7,.05,.28,.6,cream,true);
    }
  }
  for(let i=-4;i<5;i++) block(interior,i*1.1,.049,-1,.015,.009,9.7,0x83708d);
  for(let i=-4;i<5;i++) block(interior,0,.051,i*1.1,10,.009,.015,0x83708d);
  const ceiling=block(interior,0,5.0,-1.1,10.6,.17,9.5,metal);
  for(let i=0;i<4;i++) {
    block(interior,0,4.84,-4.7+i*1.95,10.2,.15,.2,ink);
    block(interior,0,4.74,-4.7+i*1.95,5.7,.035,.12,cream,true);
  }
  block(interior,0,2.8,-5.59,8.9,3.15,.14,ink);
  const panorama=texture(900,300,(ctx,w,h)=>{
    const grad=ctx.createLinearGradient(0,0,0,h);grad.addColorStop(0,'#6665b2');grad.addColorStop(.7,'#efa8c6');grad.addColorStop(1,'#ffcda8');
    ctx.fillStyle=grad;ctx.fillRect(0,0,w,h);ctx.fillStyle='#ffe5ae';ctx.beginPath();ctx.arc(w*.71,h*.39,h*.23,0,Math.PI*2);ctx.fill();
    for(let k=0;k<2;k++) {ctx.fillStyle=k?'#655781':'#9a82aa';ctx.beginPath();ctx.moveTo(0,h);
      for(let i=0;i<=33;i++) ctx.lineTo(i*w/32,h*(.7+k*.16)-Math.sin(i*1.68+k)*30-Math.cos(i*.51)*16);
      ctx.lineTo(w,h);ctx.fill();}
  });
  display(interior,0,2.8,-5.505,8.62,2.86,panorama);
  for(let i=-1;i<=1;i++) block(interior,i*2.23,2.8,-5.47,.09,2.95,.07,metal);
  function platform(parent,x,z,color) {
    cylinder(parent,x,.14,z,1.61,1.72,.2,ink,48);
    cylinder(parent,x,.26,z,1.58,1.61,.055,color,48,true);
    cylinder(parent,x,.33,z,1.51,1.57,.1,metal,48);
  }
  const atrium=group(interior);
  platform(atrium,.7,-1.95,aqua);
  const person=group(atrium,.7,.385,-1.95);
  const portrait=loader.load('assets/3d/maythas-3d-preview.png',invalidate);
  portrait.colorSpace=T.SRGBColorSpace;
  const standIn=new T.Sprite(new T.SpriteMaterial({map:portrait,transparent:true}));
  standIn.scale.set(2.9,2.9,1);standIn.position.y=1.43;person.add(standIn);
  let hostRequested=false, mixer;
  function loadHost() {
    if(hostRequested) return;
    hostRequested=true;
    new GLTFLoader().load('assets/3d/maythas-rigged.glb',gltf=>{
      const avatar=gltf.scene, bounds=new T.Box3().setFromObject(avatar);
      const scale=2.48/(bounds.max.y-bounds.min.y);
      avatar.scale.multiplyScalar(scale);
      bounds.setFromObject(avatar);
      const center=bounds.getCenter(new T.Vector3());
      avatar.position.sub(new T.Vector3(center.x,bounds.min.y,center.z));
      person.add(avatar);standIn.visible=false;
      if(gltf.animations.length) { mixer=new T.AnimationMixer(avatar);mixer.clipAction(gltf.animations[0]).play(); }
      invalidate();
    },undefined,()=>invalidate());
  }
  function seat(parent,x,z,color) {
    cylinder(parent,x,.37,z,.08,.22,.66,metal);
    cylinder(parent,x,.72,z,.4,.36,.14,color);
  }
  function plant(parent,x,z) {
    cylinder(parent,x,.38,z,.42,.28,.68,cream,8);
    for(let i=0;i<7;i++) {
      const a=i*2.4;
      const leaf=ball(parent,x+Math.sin(a)*.21,1+i%3*.19,z+Math.cos(a)*.21,.34,i%2?0x67b7ad:0x70cca2);
      leaf.scale.set(.44,1.4,.62); leaf.rotation.z=Math.sin(a)*.37;
    }
  }
  plant(atrium,3.46,-3.8);plant(atrium,-3.3,-1.4);
  block(atrium,-2.9,.55,-3.3,2.3,.45,.88,0xc680a9);
  block(atrium,-2.9,.97,-3.65,2.3,.74,.18,0xddabc7);
  contactShadow(atrium,.7,-1.88,4.65,3.5);
  contactShadow(atrium,-2.9,-3.25,3.6,1.95);
  const artwork=group(interior);
  let exhibitGroup, focal;
  const exhibits=[];
  function monitor(parent,x,y,z,w,h,map) {
    block(parent,x,y,z,w+.12,h+.12,.17,ink);
    return display(parent,x,y,z+.091,w,h,map);
  }
  function dashboard(name,accent,type) {
    return texture(768,424,(ctx,w,h)=>{
      ctx.fillStyle='#17162e';ctx.fillRect(0,0,w,h);ctx.fillStyle=accent;
      ctx.fillRect(32,36,12,35);ctx.font='bold 36px sans-serif';ctx.fillText(name,60,67);
      ctx.strokeStyle='#605475';ctx.lineWidth=1;
      for(let x=36;x<w-25;x+=43){ctx.beginPath();ctx.moveTo(x,108);ctx.lineTo(x,360);ctx.stroke();}
      for(let y=108;y<370;y+=42){ctx.beginPath();ctx.moveTo(36,y);ctx.lineTo(w-36,y);ctx.stroke();}
      ctx.fillStyle=accent;ctx.strokeStyle=accent;ctx.lineWidth=5;ctx.beginPath();
      for(let i=0;i<27;i++){const x=48+i*25,y=267-Math.sin(i*.55)*39-Math.sin(i*1.6)*25-(type?i*2:0);
        if(type) {if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y);} else ctx.fillRect(x,y,13,358-y);}
      if(type)ctx.stroke();
    });
  }
  function photo(path) {return loader.load(path,t=>{t.colorSpace=T.SRGBColorSpace;invalidate();});}
  function furnish(index) {
    if(exhibits[index]) return exhibits[index];
    const room=rooms[index],set=group(artwork), obj=group(set,.75,0,-2.2), c=room.color;
    contactShadow(obj,0,0,4.93,2.58);
    let labelHeight=2.66;
    const accent='#'+c.toString(16).padStart(6,'0');
    display(set,0,4.33,-5.37,3.18,.48,plaque(room.name[0].toUpperCase(),accent));
    for(const side of [-1,1]) {
      block(set,side*4.66,.12,-.8,.07,.08,8.5,c,true);
      block(set,side*3.85,2.23,-5.25,.10,3.63,.1,c,true);
    }
    if(index===0) {
      for(let rack=-1;rack<=1;rack++) {
        const x=rack*1.18;
        block(obj,x,1.43,0,1.08,2.75,.98,ink);
        block(obj,x,1.43,.5,.94,2.52,.06,metal);
        for(let i=0;i<8;i++) {
          block(obj,x,.37+i*.305,.555,.84,.21,.08,ink);
          block(obj,x-.22,.37+i*.305,.603,.23,.035,.02,c,true);
          block(obj,x+.26,.37+i*.305,.603,.07,.053,.02,i%3?c:cream,true);
        }
      }
      monitor(set,-2.75,2.48,-4.65,2.28,1.26,dashboard('MUSTHERD',accent,false));
      labelHeight=3.14;
    } else if(index===1) {
      block(obj,0,.99,-.05,3.36,.22,1.52,cream);
      for(const x of [-1.34,1.34]) block(obj,x,.50,0,.17,.96,1.1,metal);
      block(obj,0,1.42,-.25,.19,.75,.19,ink);
      monitor(obj,0,2.05,-.22,2.53,1.24,dashboard('CLOUD FINOPS',accent,true));
      for(let i=0;i<5;i++) cylinder(obj,-.87+i*.35,1.14,.33,.09,.09,.1,i%2?c:metal,16);
      seat(set,-1.83,-.63,c);plant(set,3.3,-3.9);
    } else if(index===2) {
      for(const x of [-1.04,1.04]) {
        const cab=group(obj,x,0,0);
        block(cab,0,.79,0,1.54,1.53,1.05,0x6f468d);
        block(cab,0,1.52,.25,1.64,.21,1.12,0xde89cb);
        block(cab,0,2.03,-.22,1.54,1.22,.73,metal);
        monitor(cab,0,2.07,.162,1.29,.82,x<0?photo(room.image):dashboard('PULSE',accent,true));
        block(cab,0,2.72,-.16,1.69,.3,.94,c);
        cylinder(cab,-.34,1.74,.55,.045,.055,.26,ink);ball(cab,-.34,1.9,.55,.1,c);
        for(let i=0;i<2;i++) cylinder(cab,.2+i*.25,1.65,.55,.085,.085,.08,cream);
      }
      labelHeight=3.12;
    } else if(index===3) {
      cylinder(obj,0,.65,0,.23,.42,1.2,ink);
      cylinder(obj,0,1.3,0,1.28,1.26,.17,cream);
      cylinder(obj,0,1.51,0,.53,.32,.23,0xc45b67);
      for(let i=0;i<7;i++){const a=i*2.4;ball(obj,Math.cos(a)*.28,1.65,Math.sin(a)*.25,.14,i%2?0xff8761:0x95c26c);}
      for(const x of [-1.75,1.75]) seat(obj,x,.22,0xf89493);
      for(let i=-1;i<=1;i++){
        block(set,i*2.0,4.18,-2.8,.035,1.34,.035,ink);
        const lantern=ball(set,i*2,3.52,-2.8,.45,0xff9271);lantern.scale.y=1.1;
        cylinder(set,i*2,3.05,-2.8,.21,.18,.1,cream);
      }
      labelHeight=2.05;
    } else if(index===4) {
      block(obj,0,.63,0,2.86,1.18,1.36,metal);
      block(obj,0,1.25,0,3.03,.15,1.51,cream);
      cylinder(obj,-.48,1.45,0,.43,.5,.3,ink);
      const arm = block(obj,-.6,1.9,0,.3,1.03,.32,c);arm.rotation.z=.29;
      ball(obj,-.74,2.35,0,.24,ink);
      const fore=block(obj,-.16,2.56,0,1.27,.24,.24,c);fore.rotation.z=.29;
      ball(obj,.44,2.73,0,.19,ink);
      for(const x of [.34,.54]) block(obj,x,2.52,0,.07,.37,.12,cream);
      for(let i=0;i<4;i++) block(obj,.72,.34+i*.23,.7,1.04,.055,.03,ink);
      monitor(set,-2.7,2.42,-4.62,2.31,1.3,dashboard('TOOLCHAIN',accent,true));
      labelHeight=3.12;
    } else {
      for(const x of [-1.18,1.18]) block(obj,x,1.59,-.15,.1,3.08,.52,metal);
      for(let i=0;i<4;i++){
        block(obj,0,.24+i*.89,-.18,2.53,.1,.78,cream);
        for(let j=0;j<4;j++) block(obj,-.92+j*.2,.56+i*.89,-.15,.15,.52-(j%2)*.1,.4,j%2?c:lilac);
      }
      monitor(obj,.45,1.69,.22,1.4,.99,photo(room.image));
      plant(set,3.1,-3.25);labelHeight=3.44;
    }
    const displays = room.works.map((work, n) => {
      const x = n ? 3.38 : -3.38;
      const z = -3.75;
      block(set,x,1.05,z,.12,1.95,.22,metal);
      cylinder(set,x,.12,z,.45,.53,.18,ink);
      const map = work.image ? photo(work.image) : plaque(work.title,accent);
      const screen = monitor(set,x,2.03,z,2.1,1.12,map);
      const label = display(set,x,1.31,z+.1,2.14,.28,plaque(work.title,accent));
      screen.userData.entry = label.userData.entry = work.id;
      return [screen,label];
    }).flat();
    exhibits[index]={set,obj,labelHeight,displays};return exhibits[index];
  }
  let place=-2, width=1, height=1, visible=false, lost=false, frame=0, lastTime=0, door=0;
  const desired=new T.Vector3(), position=new T.Vector3(), gaze=new T.Vector3(), desiredGaze=new T.Vector3();
  const movement=new T.Vector3(), at=new T.Vector3();
  const ray=new T.Raycaster(), ndc=new T.Vector2(), floorPlane=new T.Plane(new T.Vector3(0,1,0),0);
  const keys=new Set();
  let lookX=0, lookY=0, drag=null;
  const stage=canvas.parentElement;

  function homePose() {
    const narrow=width<=700;
    if(place===-2) {
      desired.set(narrow?4.1:5.9,narrow?2.75:2.95,narrow?15.9:12.7);
      desiredGaze.set(0,2.15,2.3);
    } else {
      desired.set(narrow?1.16:1.7,1.85,narrow?4.5:3.68);
      desiredGaze.set(.55,1.68,-2.15);
    }
    movement.set(0,0,0);lookX=0;lookY=0;
  }
  function enter(index,snap=false) {
    const previous=place;place=index;
    keys.clear();homePose();
    for(const exhibit of exhibits) if(exhibit) exhibit.set.visible=false;
    fill.color.setHex(index>=0?rooms[index].color:0x86e8ff);
    atrium.visible=index<0;
    exterior.visible=index<0;
    house.visible=index<0;
    ceiling.visible=index!==-2;
    if(index>=0) {
      const exhibit=furnish(index);
      exhibit.set.visible=true;exhibitGroup=exhibit.obj;
      focal=new T.Vector3(.75,exhibit.labelHeight,-2.2);
    } else {
      focal=index===-2?new T.Vector3(0,2.25,3.14):new T.Vector3(.7,3.03,-1.95);
      exhibitGroup=index===-2?house:person;
      if(index===-1) loadHost();
    }
    if(snap || reduced.matches || index===-2) {
      position.copy(desired);gaze.copy(desiredGaze);door=index===-2?0:1;
    } else if(previous!==-2 || index!==-1) {
      position.copy(desired);position.z+=1.4;gaze.copy(desiredGaze);door=1;
    }
    invalidate();
  }
  function invalidate() {
    if(visible && !lost && !document.hidden && !frame) frame=requestAnimationFrame(draw);
  }
  function draw(time) {
    frame=0;
    if(!visible || document.hidden || lost) return;
    const dt=Math.min((time-lastTime)/1000,.055);lastTime=time;
    const step=reduced.matches?1:1-Math.exp(-dt*4.9);
    door=T.MathUtils.lerp(door,place===-2?0:1,step);
    leaves.forEach((leaf,i)=>leaf.position.x=(i?1:-1)*(1.11+door*2.04));
    if(place>=-1 && keys.size) {
      let dx=Number(keys.has('d')||keys.has('arrowright'))-Number(keys.has('a')||keys.has('arrowleft'));
      let dz=Number(keys.has('s')||keys.has('arrowdown'))-Number(keys.has('w')||keys.has('arrowup'));
      const length=Math.hypot(dx,dz)||1;dx/=length;dz/=length;
      const angle=Math.atan2(desired.x-desiredGaze.x,desired.z-desiredGaze.z)-lookX;
      move((Math.cos(angle)*dx+Math.sin(angle)*dz)*dt*2.5,(-Math.sin(angle)*dx+Math.cos(angle)*dz)*dt*2.5);
    }
    at.copy(desired).add(movement);
    position.lerp(at,step);
    gaze.lerp(desiredGaze,step);
    camera.position.copy(position);
    at.copy(gaze).add(movement);
    camera.lookAt(at);
    camera.rotateY(-lookX);camera.rotateX(lookY);
    camera.updateMatrixWorld();
    at.copy(focal).project(camera);
    hotspot.style.left=((at.x+1)*.5*width)+'px';
    hotspot.style.top=((1-at.y)*.5*height)+'px';
    const outside=at.z>1 || at.z<0 || Math.abs(at.x)>.88 || Math.abs(at.y)>.90;
    hotspot.style.visibility=outside?'hidden':'visible';
    if(mixer && place===-1 && !reduced.matches) mixer.update(dt);
    renderer.render(scene,camera);
    if(keys.size || (!reduced.matches && (position.distanceToSquared(at.copy(desired).add(movement))>.00001 || Math.abs(door-(place===-2?0:1))>.0001 || (place===-1 && mixer)))) invalidate();
  }
  function move(dx,dz) {
    movement.x=T.MathUtils.clamp(movement.x+dx,-3.85-desired.x,3.85-desired.x);
    movement.z=T.MathUtils.clamp(movement.z+dz,-.65-desired.z,4.58-desired.z);
  }
  new ResizeObserver(([entry])=>{
    width=entry.contentRect.width;height=entry.contentRect.height;
    if(!width||!height) return;
    camera.aspect=width/height;
    camera.fov=width<=700?57:48;
    camera.setViewOffset(width,height,width*(width<=700?0:-.155),height*(width<=700?.155:0),width,height);
    camera.updateProjectionMatrix();
    renderer.setSize(width,height,false);
    homePose();position.copy(desired);gaze.copy(desiredGaze);invalidate();
  }).observe(stage);
  new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;
    if(visible) invalidate(); else keys.clear();
  }).observe(stage);
  canvas.addEventListener('pointerdown',e=>{
    if(!e.isPrimary || e.button!==0) return;
    canvas.focus({preventScroll:true});canvas.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,lookX,lookY,moved:false};
  });
  canvas.addEventListener('pointermove',e=>{
    if(drag?.id!==e.pointerId) return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(Math.hypot(dx,dy)>5) drag.moved=true;
    if(!drag.moved) return;
    lookX=T.MathUtils.clamp(drag.lookX-dx*.0034,-.88,.88);
    lookY=T.MathUtils.clamp(drag.lookY+dy*.0024,-.38,.36);invalidate();
  });
  canvas.addEventListener('pointerup',e=>{
    if(drag?.id!==e.pointerId) return;
    if(!drag.moved) {
      const rect=canvas.getBoundingClientRect();
      ndc.set((e.clientX-rect.left)/width*2-1,1-(e.clientY-rect.top)/height*2);
      ray.setFromCamera(ndc,camera);
      const displayHit = place >= 0 && ray.intersectObjects(exhibits[place].displays)[0];
      const objectHit = ray.intersectObject(exhibitGroup,true)[0];
      if (displayHit && (!objectHit || displayHit.distance < objectHit.distance)) {
        location.hash = displayHit.object.userData.entry;
      } else if (objectHit) activate();
      else if(place>=-1 && ray.ray.intersectPlane(floorPlane,at)) {
        move(at.x-(desired.x+movement.x),at.z-(desired.z+movement.z));invalidate();
      }
    }
    drag=null;
  });
  canvas.addEventListener('lostpointercapture',()=>{drag=null;});
  const walkKeys=new Set(['w','a','s','d','arrowup','arrowleft','arrowdown','arrowright']);
  canvas.addEventListener('keydown',e=>{
    const key=e.key.toLowerCase();
    if(!walkKeys.has(key) || place===-2 || e.metaKey || e.ctrlKey || e.altKey) return;
    e.preventDefault();keys.add(key);invalidate();
  });
  window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
  canvas.addEventListener('blur',()=>keys.clear());
  document.addEventListener('visibilitychange',()=>{keys.clear();invalidate();});
  canvas.addEventListener('webglcontextlost',()=>{lost=true;keys.clear();});
  canvas.addEventListener('webglcontextrestored',()=>{lost=false;invalidate();});
  reduced.addEventListener('change',invalidate);
  return {enter};
}
