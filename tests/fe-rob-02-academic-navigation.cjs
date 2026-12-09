const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const read = p => fs.readFileSync(require('path').join(__dirname, '..', p.startsWith('tests/') ? p : 'src/frontend/' + p), 'utf8');
const courses = ['iot', 'logica', 'micropython'];

// DOM minimo para ejercitar los scripts reales; no simula teclado ni renderizado.
function environment(course) {
  const listeners = {}, ids = {}, requests = [];
  let doc;
  class Element {
    constructor(tag) {
      this.tagName = tag.toUpperCase(); this.children = []; this.parentElement = null;
      this.dataset = {}; this.attributes = {}; this.hidden = false; this.inert = false;
      this.handlers = {}; this.style = {}; const classes = new Set();
      this.classList = { add: (...xs) => xs.forEach(x => classes.add(x)),
        remove: (...xs) => xs.forEach(x => classes.delete(x)), contains: x => classes.has(x),
        toggle: (x, force) => { const on = force === undefined ? !classes.has(x) : force; on ? classes.add(x) : classes.delete(x); return on; } };
    }
    setAttribute(k,v) { this.attributes[k] = String(v); }
    getAttribute(k) { return this.attributes[k] ?? null; }
    removeAttribute(k) { delete this.attributes[k]; }
    appendChild(x) { x.parentElement = this; this.children.push(x); return x; }
    set innerHTML(v) { if (v === '') this.children = []; }
    addEventListener(n,fn) { (this.handlers[n] ||= []).push(fn); }
    focus() { doc.activeElement = this; }
    contains(node) { return node === this || this.children.some(x => x.contains(node)); }
    matches(s) {
      if (s === 'li') return this.tagName === 'LI';
      if (s === 'li.has-submenu') return this.tagName === 'LI' && this.classList.contains('has-submenu');
      if (s === 'button.submenu-toggle') return this.tagName === 'BUTTON' && this.classList.contains('submenu-toggle');
      if (s === 'a[data-lesson]') return this.tagName === 'A' && this.dataset.lesson !== undefined;
      return this.tagName === s.toUpperCase();
    }
    closest(s) { for (let x=this; x; x=x.parentElement) if(x.matches(s)) return x; return null; }
    querySelectorAll(s) {
      const out=[]; const walk=x=>x.children.forEach(y=>{ if(y.matches(s)) out.push(y); walk(y); }); walk(this); return out;
    }
    querySelector(s) { if (s.startsWith(':scope > ')) return this.children.find(x=>x.matches(s.slice(9))) || null; return this.querySelectorAll(s)[0] || null; }
    click() {
      const event={target:this,currentTarget:this,preventDefault(){},stopPropagation(){this.stopped=true;}};
      for(let x=this;x;x=x.parentElement) { event.currentTarget=x; for(const fn of x.handlers.click || []) fn(event); if(event.stopped) break; }
    }
  }
  doc = { readyState:'loading', activeElement:null, createElement:t=>new Element(t),
    getElementById:id=>ids[id] || null, addEventListener:(n,f)=>(listeners[n] ||= []).push(f),
    querySelectorAll:()=>[], querySelector:()=>null };
  const container=ids[`aside-nav-curso-${course}-container`]=new Element('div');
  const toggle=ids[`toggle-sidebar-${course}`]=new Element('button');
  toggle.setAttribute('aria-expanded','true');
  const context={document:doc,console,URLSearchParams,history:{pushState(){}},location:{search:'',pathname:'/'},
    fetch:()=>{requests.push('fetch');}, ProgresoState:{onLessonChange:()=>requests.push('visit'),toggleCompletado:()=>requests.push('write')}};
  context.window=context; vm.createContext(context);
  vm.runInContext(read('js/sidebar_nav.js'),context);
  vm.runInContext(read(`js/loader_${course}.js`),context);
  for(const fn of listeners.DOMContentLoaded.slice(0,1)) fn();
  vm.runInContext(`COURSE_DATA={estructura:[{id:'module',titulo:'Module',archivo:'module.html',items:[{id:'section',titulo:'Section',archivo:'section.html',items:[{id:'lesson',titulo:'Lesson',archivo:'lesson.html'}]}]},{id:'other',titulo:'Other',archivo:'other.html'}]}; buildSidebar();`,context);
  return {context,container,toggle,requests,doc, listeners};
}
let failures=0;
function test(id,fn) { try { fn(); console.log(id+' OK'); } catch(e) { failures++; console.error(id+' FALLO',e); } }
for (const course of courses) {
  test(course+' T01-T04',()=>{
    const {container}=environment(course), buttons=container.querySelectorAll('button.submenu-toggle');
    assert.equal(buttons.length,2); const ids=new Set();
    for(const b of buttons) { const ul=b.parentElement.querySelector(':scope > ul');
      assert.equal(b.type,'button'); assert.ok(b.getAttribute('aria-label').includes(b.parentElement.children[0].textContent));
      assert.equal(b.getAttribute('aria-controls'),ul.id); assert.ok(!ids.has(ul.id)); ids.add(ul.id);
      assert.equal(b.getAttribute('aria-expanded'),'false'); assert.equal(ul.hidden,true); }
  });
  test(course+' T05-T07 T09-T10 T12 T14',()=>{
    const e=environment(course), [outer,inner]=e.container.querySelectorAll('button.submenu-toggle');
    e.listeners.DOMContentLoaded[0](); assert.equal(e.container.handlers.click.length,1); assert.equal(e.toggle.handlers.click.length,1); outer.click();
    assert.equal(outer.getAttribute('aria-expanded'),'true'); assert.equal(outer.parentElement.querySelector(':scope > ul').hidden,false);
    inner.click(); assert.equal(inner.getAttribute('aria-expanded'),'true');
    inner.focus(); outer.click(); assert.equal(e.doc.activeElement,outer);
    assert.equal(outer.getAttribute('aria-expanded'),'false'); assert.equal(outer.parentElement.querySelector(':scope > ul').hidden,true);
    assert.deepEqual(e.requests,[]);
  });
  test(course+' T08 T13',()=>{
    const e=environment(course), links=e.container.querySelectorAll('a[data-lesson]');
    e.context.QuynzaSidebarNav.highlight(`aside-nav-curso-${course}-container`,'lesson');
    const lesson=links.find(x=>x.dataset.lesson==='lesson'); assert.equal(lesson.getAttribute('aria-current'),'page');
    assert.ok(lesson.classList.contains('active'));
    for(const b of e.container.querySelectorAll('button.submenu-toggle')) assert.equal(b.getAttribute('aria-expanded'),'true');
    e.context.QuynzaSidebarNav.highlight(`aside-nav-curso-${course}-container`,'other');
    assert.equal(lesson.getAttribute('aria-current'),null); assert.ok(!lesson.classList.contains('active'));
    assert.match(read(`js/loader_${course}.js`),/highlightCompletedLessons/);
  });
  test(course+' seleccion desde indicador',()=>{
    const e=environment(course);
    vm.runInContext("loadLesson = id => { window.selectedLesson = id; }", e.context);
    const link=e.container.querySelectorAll('a[data-lesson]').find(x=>x.dataset.lesson==='lesson');
    const badge=e.doc.createElement('span'); link.appendChild(badge); badge.click();
    assert.equal(e.context.selectedLesson,'lesson');
  });
  test(course+' navegación especial conserva anterior y oculta siguiente',()=>{
    for (const special of course==='logica' ? ['recopilacion_ejercicios','glosario'] : ['recopilacion_ejercicios']) {
      const e=environment(course), buttons={'btn-prev':{style:{},dataset:{}},'btn-next':{style:{},dataset:{}}};
      const original=e.doc.getElementById; e.doc.getElementById=id=>buttons[id] || original(id);
      e.context.special=special;
      vm.runInContext("COURSE_DATA={estructura:[{id:'inicio',titulo:'Inicio',archivo:'inicio.html'},{id:special,titulo:'Especial',archivo:'especial.html',excluirOrden:true}]}; buildMappings(); loadLesson=id=>{window.selectedLesson=id}; updatePrevNext(special)",e.context);
      assert.equal(buttons['btn-prev'].style.visibility,'visible');
      assert.equal(buttons['btn-prev'].dataset.lesson,'inicio'); buttons['btn-prev'].onclick();
      assert.equal(e.context.selectedLesson,'inicio');
      assert.equal(buttons['btn-next'].style.visibility,'hidden');
      assert.equal(buttons['btn-next'].onclick,null);
    }
  });
  test(course+' T11',()=>{
    const e=environment(course); e.container.querySelectorAll('button.submenu-toggle')[0].focus(); e.toggle.click();
    assert.equal(e.doc.activeElement,e.toggle); assert.equal(e.container.inert,true);
    assert.equal(e.toggle.getAttribute('aria-expanded'),'false'); e.toggle.click();
    assert.equal(e.container.inert,false); assert.equal(e.toggle.getAttribute('aria-expanded'),'true');
    const html=read(`products/curso_${course}/contenido/index.html`);
    assert.ok(html.includes(`aria-controls="aside-nav-curso-${course}-container"`));
  });
  test(course+' T15-T17',()=>{
    const s=read(`js/loader_${course}.js`), html=read(`products/curso_${course}/contenido/index.html`);
    for(const token of ['authorizedStudent','QuynzaAuthGuard.ready','QuynzaCourseData.load','ProgresoState.init','onLessonChange','toggleCompletado','updatePrevNext']) assert.ok(s.includes(token),token);
    assert.ok(html.includes('data-auth-role="student"')); assert.ok(html.includes('/js/sidebar_nav.js'));
    assert.ok(html.includes(`/js/loader_${course}.js`));
    if(course==='micropython') assert.ok(s.includes('activarMiniIDEs()'));
    if(course==='logica') assert.ok(s.includes('glosario'));
  });
}
if(failures) process.exitCode=1; else console.log('Navegacion academica: comprobaciones completadas');
