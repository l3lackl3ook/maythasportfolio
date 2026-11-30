const gallery = document.querySelector('.portfolio-gallery');
const stage = gallery.querySelector('.studio-stage');
const heading = gallery.querySelector('#gallery-title');
const byline = gallery.querySelector('.studio-byline');
const description = gallery.querySelector('.studio-description');
const primary = gallery.querySelector('.studio-actions .studio-primary');
const secondary = gallery.querySelector('.studio-secondary');
const hotspot = gallery.querySelector('.studio-hotspot');
const hint = gallery.querySelector('.studio-controls');
const poster = gallery.querySelector('.studio-poster');
const canvas = stage.querySelector('canvas');

const rooms = [
  { key: 'systems', name: ['Server room','ห้องเซิร์ฟเวอร์'], intro: ['These racks represent the systems I run. Open Mustherd to see how six social networks become one creator catalog.','ตู้นี้เก็บเรื่องราวของระบบที่ผมดูแล ลองเปิด Mustherd ดูว่าผมรวมข้อมูลครีเอเตอร์จากหกแพลตฟอร์มอย่างไร'], image:'assets/story/mustherd-home.webp', color: 0x72ffee },
  { key: 'engineering', name: ['Signal lab','แล็บวิศวกรรม'], intro: ['This is where I work through constraints. The scope shows a decision that changed our cloud bill.','ผมใช้ห้องนี้เล่าเรื่องการแก้ปัญหา ลองเปิดจอดูการตัดสินใจที่ทำให้ค่าใช้จ่ายคลาวด์ลดลง'], color: 0xffb260 },
  { key: 'projects', name: ['Arcade','ห้องทดลองเล่น'], intro: ['My side projects live here. Try the cabinet to meet SnoopLens, a search tool I built for questions people ask in Thai.','ห้องนี้รวมของที่ผมทำเอง ลองแตะตู้เพื่อดู SnoopLens เครื่องมือค้นหาว่าคนไทยถามเรื่องเดียวกันอย่างไร'], image:'assets/story/snooplens-search.webp', color: 0xff7fd8 },
  { key: 'tigermala', name: ['Night kitchen','ครัวหลังร้าน'], intro: ['Pull up a seat. This corner is for Tiger MALA, where a guest can go from seeing a dish to asking the restaurant about it.','มานั่งด้วยกันครับ มุมนี้เป็นของ Tiger MALA ตั้งแต่ลูกค้าเห็นอาหารในคลิป จนถึงทักมาถามร้าน'], image:'assets/projects/tiger-mala-dishes.jpg', color: 0xff826e },
  { key: 'stack', name: ['Workshop','ห้องเครื่องมือ'], intro: ['On this bench are the tools I use to move an idea into production, from a Python worker to a browser interface.','โต๊ะนี้คือเครื่องมือที่ผมใช้เอาไอเดียไปทำเป็นระบบจริง ตั้งแต่งาน Python เบื้องหลังจนถึงหน้าจอบนเบราว์เซอร์'], color: 0xb7ef78 },
  { key: 'journey', name: ['Archive','ห้องความทรงจำ'], intro: ['This is how I got here. The wall holds a few things I kept from research, frontline work, and learning data science.','นี่คือเส้นทางก่อนมาถึงวันนี้ บนผนังมีทั้งเรื่องจากงานวิจัย งานหน้าร้าน และช่วงที่ผมเรียนด้านข้อมูล'], image:'assets/certs/datarockie-bootcamp.webp', color: 0xabacff },
];
// The same two exhibits are available as wall displays and ordinary links.
const roomWorks = [
  ['case-mustherd', 'case-dencrm'], ['case-brand-affinity', 'studio-case-finops'],
  ['case-snooplens', 'case-coins'], ['case-tiger-floor', 'case-tiger-line'],
  ['tools-ai', 'tools-creative'], ['journey-timeline', 'journey-credentials']
];
for (const [i, room] of rooms.entries()) {
  room.works = roomWorks[i].map(id => {
    const link = document.querySelector('.case-list a[href="#' + id + '"]');
    const title = link.querySelector('strong');
    return {
      id,
      title: title.querySelector('.en')?.textContent || title.textContent,
      link,
      image: link.querySelector('img')?.getAttribute('src')
    };
  });
}
const shortcuts = gallery.querySelector('.room-works');
const roomByKey = new Map(rooms.map((room,index) => [room.key, index]));
const entrance = -2;
const lobby = -1;
let place = entrance;
let world;
let language = document.documentElement.lang === 'th' ? 1 : 0;
const entranceHeading = heading.innerHTML;
const buttons = [...gallery.querySelectorAll('.studio-rooms a')].map((link, index) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.append(...link.childNodes);
  link.replaceWith(button);
  button.addEventListener('click', () => travel(index));
  return button;
});
const lang = (en,th) => language ? th : en;
const placeKey = index => index === entrance ? 'entrance' : index === lobby ? 'lobby' : rooms[index].key;
const collections = [
  ['Systems', 'ระบบงาน'], ['Engineering cases', 'เคสวิศวกรรม'], ['Projects', 'โปรเจกต์'],
  ['Tiger MALA', 'Tiger MALA'], ['Toolbox', 'เครื่องมือ'], ['Career & credentials', 'เส้นทางและใบรับรอง']
];

function update() {
  const room = rooms[place];
  stage.dataset.place = placeKey(place);
  if (place === entrance) heading.innerHTML = entranceHeading;
  else heading.textContent = room ? room.name[language] : lang('Hi, I’m Maythas.','สวัสดีครับ ผมเมธัส');
  byline.textContent = place === entrance ? 'Maythas Bodkennari' : place === lobby ? lang('Welcome home','ยินดีต้อนรับครับ') : lang('Maythas’ studio','สตูดิโอของเมธัส');
  description.textContent = room ? room.intro[language] : place === lobby
    ? lang('I build software for the people who use it every day. Come with me to the server room, or pick a room below.','ผมสร้างซอฟต์แวร์ให้คนที่ต้องใช้มันทุกวัน ตามผมไปห้องเซิร์ฟเวอร์ หรือเลือกห้องที่สนใจด้านล่างได้เลยครับ')
    : lang('I’m Maythas. Step inside my studio and I’ll show you the systems, experiments and tools I work on.','ผมเมธัสครับ เข้ามาในสตูดิโอสิ เดี๋ยวผมพาไปดูระบบที่สร้าง งานที่ทดลอง และเครื่องมือที่ใช้');
  primary.textContent = room ? lang('Browse ' + collections[place][0], 'เปิดดู' + collections[place][1]) : place === lobby ? lang('Tour the rooms','เริ่มทัวร์กับเมธัส') : lang('Enter the studio','เปิดประตูเข้าบ้าน');
  primary.href = room ? '#' + room.key : place === lobby ? '#studio-systems' : '#studio-lobby';
  secondary.textContent = room ? (place === rooms.length-1 ? lang('Back to host','กลับไปหาเมธัส') : lang('Next room','ห้องถัดไป')) : place === lobby ? lang('About me','เกี่ยวกับผม') : lang('Browse work','ดูผลงานทั้งหมด');
  secondary.href = room ? '#studio-' + placeKey(place === rooms.length - 1 ? lobby : place + 1) : place === lobby ? '#profile' : '#selected-work';
  hotspot.textContent = (room ? collections[place][language] : '') || (place === entrance ? lang('Open door','เปิดประตู') : lang('Follow me','ตามผมมา'));
  hint.textContent = place === entrance ? lang('Drag to look around','ลากเพื่อมองรอบบ้าน') :
    matchMedia('(pointer:coarse)').matches ? lang('Drag to look · Tap floor to walk','ลากเพื่อมอง · แตะพื้นเพื่อเดิน') :
    lang('Drag to look · Click the floor or use WASD to walk','ลากเพื่อมอง · คลิกพื้นหรือใช้ WASD เพื่อเดิน');
  canvas.setAttribute('aria-label',lang('Studio. Drag to look, tap the floor or use WASD to walk.','สตูดิโอ ลากเพื่อมอง แตะพื้นหรือใช้ WASD เพื่อเดิน'));
  shortcuts.hidden = !room;
  shortcuts.replaceChildren();
  if (room) {
    for (const work of room.works) {
      const link = document.createElement('a');
      link.href = '#' + work.id;
      link.append(work.link.querySelector('strong').cloneNode(true));
      shortcuts.append(link);
    }
  }
  buttons.forEach((button,index) => button.setAttribute('aria-pressed', String(index === place)));
  if (!stage.classList.contains('is-live')) poster.src = posterPath();
}
function posterPath() {
  return place === entrance ? 'assets/3d/portfolio-gallery-preview.webp' : 'assets/3d/studio-' + placeKey(place) + '.webp';
}
function travel(index, push = true) {
  place = index;
  update();
  world?.enter(place);
  if (push && location.hash !== '#studio-' + placeKey(place)) history.pushState(null,'','#studio-' + placeKey(place));
}
function activate() {
  if (place < 0) travel(place + 1);
  else location.hash = rooms[place].key;
}
primary.addEventListener('click', e => {
  if (place >= 0) return;
  e.preventDefault();
  activate();
});
secondary.addEventListener('click', e => {
  if (place < 0) return;
  e.preventDefault();
  travel(place === rooms.length - 1 ? lobby : place + 1);
});
hotspot.addEventListener('click', activate);
function restoreLocation() {
  const hash = location.hash.slice(1);
  if (!hash.startsWith('studio-')) {
    if (hash === 'top' || hash === '' || hash === 'explore' || hash === 'threshold') travel(entrance,false);
    return;
  }
  const key = hash.slice(7);
  const index = key === 'entrance' ? entrance : key === 'lobby' ? lobby : roomByKey.get(key);
  if (index !== undefined) {
    travel(index,false);
    gallery.scrollIntoView({behavior:'instant'});
  }
}
window.addEventListener('hashchange', restoreLocation);
new IntersectionObserver(([entry]) => {
  document.body.classList.toggle('studio-in-view', entry.isIntersecting);
}).observe(gallery);
new MutationObserver(() => { language = document.documentElement.lang === 'th' ? 1 : 0; update(); })
  .observe(document.documentElement, {attributeFilter:['lang']});
update();
restoreLocation();

function live(enabled) {
  stage.classList.toggle('is-live',enabled);
  hotspot.hidden = !enabled;
  hint.hidden = !enabled;
  canvas.tabIndex = enabled ? 0 : -1;
  if (!enabled) poster.src = posterPath();
}
const sceneObserver = new IntersectionObserver(([entry]) => {
  if (!entry.isIntersecting) return;
  sceneObserver.disconnect();
  Promise.all([import('three'), import('./portfolio-gallery-scene.js')])
  .then(([THREE,{buildStudio}]) => {
    world = buildStudio(THREE,canvas,hotspot,rooms,activate);
    world.enter(place,true);
    live(true);
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); live(false); });
    canvas.addEventListener('webglcontextrestored', () => live(true));
  })
  .catch(() => live(false));
});
sceneObserver.observe(stage);
