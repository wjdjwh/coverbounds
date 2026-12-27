'use strict';
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const test=require('node:test');
const assert=require('node:assert/strict');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const scripts=[...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map(m=>m[1]);
function setup(permitted=true) {
  const controls={},clips=[];
  class Node {
    constructor(){
      this.style={};this.dataset={};this.children=[];this.textContent='';this.value='';
    }
    set id(value){controls[value]=this;}
    get firstElementChild(){return this.children[0];}
    cloneNode(){return new Node();}
    append(...els){this.children.push(...els);}
    replaceChildren(...els){this.children=els;}
    click(){if(!this.disabled)return this.onclick();}
    typeText(value){this.value=String(value);this.oninput();}
    getBoundingClientRect(){return {width:600,height:300,left:20,top:20};}
    focus(){}
    select(){this.selected=true;}
    setPointerCapture(){}
    setAttribute(){}
  }
  for(const m of html.matchAll(/\bid="([^"]+)"/g))controls[m[1]]=new Node();
  controls.art.append(new Node());
  controls.status.parentElement={parentElement:new Node()};
  const ctx=vm.createContext({
    document:{getElementById:id=>controls[id],createElement:()=>new Node()},
    navigator:{clipboard:{writeText:async v=>{if(!permitted)throw Error();clips.push(v);}}}
  });
  for(const js of scripts)vm.runInContext(js,ctx);
  return {ui:controls,clips};
}

test('Only explicit clicks copy CSS. Switching to a conflict clears the previous shared position',async()=>{
  const {ui,clips}=setup();
  assert.equal(clips.length,0);
  assert.match(ui.status.textContent,/可共用/);
  assert.equal(ui.copy.disabled,false);
  await ui.copy.click();
  assert.deepEqual(clips,['object-fit: cover;\nobject-position: 50% 50%;']);
  ui.conflict.click();
  assert.match(ui.status.textContent,/冲突/);
  assert.equal(ui.copy.disabled,true);
  assert.equal(ui.css.textContent,'');
  assert.equal(ui.copy1.hidden,false);
  await ui.copy1.click();
  assert.equal(clips[1],'object-fit: cover;\nobject-position: 25% 50%;');
  ui.l1.typeText('');
  assert.equal(ui.copy1.hidden,true);
  assert.equal(ui.copy.disabled,true);
  assert.equal(ui.solution.hidden,true);
  assert.match(ui.reason.textContent,/容器 1/);
});

test('Add/remove preserves dimensions. An exact repeating percentage disables copy',()=>{
  const {ui}=setup();
  ui.add.click();
  ui.w3.typeText(900);
  ui.add.click();
  assert.equal(ui.add.disabled,true);
  assert.equal(ui.cards.children.length,4);
  ui.remove2.click();
  assert.equal(ui.cards.children.length,3);
  assert.equal(ui.w2.value,'900');
  ui.remove3.click();
  assert.equal(ui.remove2.hidden,true);
  ui.demo.click();
  ui.l1.typeText(300);ui.r1.typeText(100);
  ui.l2.typeText(300);ui.r2.typeText(100);
  assert.equal(ui.copy.disabled,true);
  assert.match(ui.reason.textContent,/六位小数/);
  ui.l1.typeText(401);
  assert.match(ui.status.textContent,/无法保留/);
});

test('Drag coordinates map to source pixels, clamp during movement and allow reverse selection',()=>{
  const {ui}=setup();
  const pointer=(x,y,target)=>({isPrimary:true,button:0,pointerId:1,clientX:20+x,clientY:20+y,target});
  ui.stage.onpointerdown(pointer(540,240,ui.stage));
  ui.stage.onpointermove(pointer(400,190,ui.stage));
  ui.stage.onpointerup();
  assert.deepEqual([ui.x.value,ui.y.value,ui.rw.value,ui.rh.value],[800,380,280,100]);
  ui.stage.onpointerdown(pointer(500,220,ui.rect));
  ui.stage.onpointermove(pointer(720,-11,ui.rect));
  ui.stage.onpointerup();
  assert.deepEqual([ui.x.value,ui.y.value],[920,0]);
  ui.stage.onpointerdown(pointer(460,50,{dataset:{handle:'sw'}}));
  ui.stage.onpointermove(pointer(200,180,ui.stage));
  ui.stage.onpointerup();
  assert.deepEqual([ui.x.value,ui.y.value,ui.rw.value,ui.rh.value],[400,0,800,360]);
});

test('A denied clipboard selects CSS for manual copying and changes invalidate the selection',async()=>{
  const {ui,clips}=setup(false);
  await ui.copy.click();
  assert.equal(clips.length,0);
  assert.equal(ui.manual.selected,true);
  assert.match(ui.manual.value,/object-position/);
  ui.x.typeText(1001);
  assert.equal(ui.manual.value,'');
  assert.equal(ui.copy.disabled,true);
  assert.equal(ui.rect.hidden,true);
});
