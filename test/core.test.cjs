'use strict';
const assert=require('node:assert/strict');
const test=require('node:test');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const html=read('index.html');
const code=html.match(/<script id="coverbounds-core">([\s\S]*?)<\/script>/)[1];
const api=vm.runInNewContext(code+'\nCoverBounds');
const source={w:1200,h:600},rect={x:500,y:100,w:200,h:360};
const target=(changes={})=>({w:600,h:600,t:0,l:0,r:0,b:0,...changes});
const demo=m=>api.solve(source,rect,[target({l:m}),target({r:m})]);

test('Self-contained MIT app with local image input and no remote or persisted data',()=>{
  assert.ok(html.includes(read('LICENSE').trim()));
  assert.match(html,/img-src blob:; connect-src 'none'/);
  assert.doesNotMatch(html,/https?:\/\/|@import|XMLHttpRequest|\bfetch\(|localStorage|sessionStorage|indexedDB|clipboard\.read|\.innerHTML/);
  const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
  assert.equal(ids.length,new Set(ids).size);
});

test('Two opposing 150px title areas allow one shared position',()=>{
  const r=demo(150);
  assert.equal(r.status,'ok');
  assert.equal(r.common.css,'object-fit: cover;\nobject-position: 50% 50%;');
  assert.equal(api.range(r.x),'41.666667% – 58.333333%');
  assert.equal(api.range(r.y),'0% – 100%');
});

test('Two opposing 300px title areas are feasible separately but conflict horizontally',()=>{
  const r=demo(300);
  assert.equal(r.status,'conflict');
  assert.equal(r.common,null);
  assert.match(r.reason,/X 轴.*容器 2.*容器 1/);
  assert.ok(r.frames.every(f=>f.position.css));
  assert.equal(api.range(r.frames[0].x),'16.666667% – 33.333333%');
  assert.equal(api.range(r.frames[1].x),'66.666667% – 83.333333%');
});

test('Vertical overflow is independent and can fail on a different pair of frames',()=>{
  const r=api.solve({w:600,h:1200},{x:100,y:500,w:360,h:200},[target(),target({b:300}),target(),target({t:300})]);
  assert.equal(r.status,'conflict');
  assert.match(r.reason,/Y 轴.*容器 2.*容器 4/);
  const s=api.solve({w:1000,h:1000},{x:400,y:400,w:200,h:200},[
    target({w:500,h:1000,l:250}),target({w:500,h:1000,r:250}),
    target({w:1000,h:500,t:250}),target({w:1000,h:500,b:250})]);
  assert.match(s.reason,/X 轴.*Y 轴/);
});

test('An oversized subject, a fixed axis and a limit on travel have distinct diagnostics',()=>{
  const tooWide=api.solve(source,rect,[target({l:401}),target()]);
  assert.equal(tooWide.status,'impossible');
  assert.match(tooWide.reason,/主体大于/);
  assert.equal(tooWide.frames[0].position,null);
  assert.ok(tooWide.frames[1].position.css);
  assert.match(api.solve(source,rect,[target({t:110}),target()]).reason,/没有可移动空间/);
  assert.match(api.solve(source,{...rect,x:0},[target({l:10}),target()]).reason,/移到尽头/);
  assert.match(api.solve(source,{...rect,x:1000},[target({r:1}),target()]).reason,/右侧/);
});

test('Inclusive boundaries and exact repeating fractions never emit invalid rounded CSS',()=>{
  const touching=demo(200);
  assert.equal(touching.status,'ok');
  assert.equal(api.range(touching.x),'50%');
  const third=target({l:300,r:100});
  const r=api.solve(source,rect,[third,third]);
  assert.equal(r.status,'precision');
  assert.equal(r.common.css,'');
  assert.equal(r.frames[0].position.css,'');
  assert.match(api.range(r.x),/100\/3/);
  const narrow=api.pick({lo:{n:123451n,d:1000000n},hi:{n:123453n,d:1000000n}});
  assert.equal(narrow.label,'12.3452%');
});

test('Full aligned image permits every percentage, endpoints can force 0% or 100%',()=>{
  const same=target({w:1200});
  const full=api.solve(source,{x:0,y:0,...source},[same,same]);
  assert.equal(api.range(full.x),'0% – 100%');
  assert.equal(api.range(full.y),'0% – 100%');
  for(const x of [0,600]) {
    const r=api.solve(source,{x,y:0,w:600,h:600},[target(),target()]);
    assert.equal(api.range(r.x),x?'100%':'0%');
  }
});

test('Exhaustive small layouts agree with an independent pixel-edge containment test',()=>{
  let cases=0;
  for(let full=1;full<=9;full++)for(let box=1;box<=full;box++){
    for(let start=0;start<full;start++)for(let length=1;length<=full-start;length++){
      for(let l=0;l<box;l++)for(let r=0;r<box-l;r++){
        const a=api.axis(full,start,length,box,l,r,1,1,'水平');
        for(let p=0;p<=10;p++){
          const expected=start*10-(full-box)*p>=l*10 && (start+length)*10-(full-box)*p<=(box-r)*10;
          const got=!a.issue && a.lo.n*10n<=BigInt(p)*a.lo.d && a.hi.n*10n>=BigInt(p)*a.hi.d;
          assert.equal(got,expected);
          cases++;
        }
      }
    }
  }
  assert.ok(cases>100000);
});

test('Every emitted percentage string contains the subject when applied at its exact decimal value',()=>{
  let seed=1337,success=0;
  const rand=max=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%max;};
  const units=s=>{
    const [integer,decimals='']=s.split('.');
    return BigInt(integer+decimals.padEnd(6,'0'));
  };
  const fits=(css,s,q,b)=>{
    const [,x,y]=css.match(/object-position: ([0-9.]+)% ([0-9.]+)%;/);
    const n=BigInt(Math.max(b.w*s.h,b.h*s.w)),d=BigInt(s.w*s.h);
    const check=(p,full,a,len,span,before,after)=>{
      const z=100000000n;
      const shift=(n*BigInt(full)-d*BigInt(span))*units(p);
      assert.ok(n*BigInt(a)*z-shift>=d*BigInt(before)*z);
      assert.ok(n*BigInt(a+len)*z-shift<=d*BigInt(span-after)*z);
    };
    check(x,s.w,q.x,q.w,b.w,b.l,b.r);
    check(y,s.h,q.y,q.h,b.h,b.t,b.b);
    success++;
  };
  for(let trial=0;trial<1200;trial++) {
    const s={w:1024+rand(15361),h:1024+rand(15361)};
    const q={x:rand(s.w-400),y:rand(s.h-400),w:1+rand(400),h:1+rand(400)};
    const boxes=Array.from({length:2+rand(3)},()=>({
      w:512+rand(15873),h:512+rand(15873),l:rand(160),r:rand(160),t:rand(160),b:rand(160)
    }));
    const r=api.solve(s,q,boxes);
    for(const f of r.frames) {
      if(f.position?.css)fits(f.position.css,s,q,f.box);
      if(r.common?.css)fits(r.common.css,s,q,f.box);
    }
  }
  assert.ok(success>1000);
});

test('Invalid dimensions, empty space, out-of-bounds selection or frame count stop calculation',()=>{
  for(const w of [0,16385,-1,1.3,'','1e2',' 1',NaN])assert.throws(()=>api.solve({...source,w},rect,[target(),target()]));
  for(const x of [1001,-1,'',3.1])assert.throws(()=>api.solve(source,{...rect,x},[target(),target()]));
  for(const v of [{l:-1},{l:100,r:500},{t:601},{t:''}])assert.throws(()=>api.solve(source,rect,[target(),target(v)]));
  for(const count of [0,1,5])assert.throws(()=>api.solve(source,rect,Array(count).fill(target())));
});

test('Image header preflight enforces supported formats, static PNG and byte and pixel caps',()=>{
  const png=Buffer.alloc(45);
  Buffer.from('89504e470d0a1a0a0000000d49484452','hex').copy(png);
  png.writeUInt32BE(1200,16);png.writeUInt32BE(600,20);png.write('IEND',37);
  assert.equal(api.imageType(png).type,'image/png');
  png.write('acTL',37);assert.throws(()=>api.imageType(png),/动画/);
  png.writeUInt32BE(4096,16);png.writeUInt32BE(4096,20);
  assert.throws(()=>api.imageType(png),/像素/);
  const jpeg=Buffer.alloc(40);
  Buffer.from('ffd8ffe000040000ffc2001108025804b0','hex').copy(jpeg);
  assert.equal(api.imageType(jpeg).type,'image/jpeg');
  assert.equal(api.imageType(jpeg).w,1200);
  jpeg.writeUInt16BE(4500,13);assert.throws(()=>api.imageType(jpeg),/像素/);
  for(const b of [Buffer.alloc(10),Buffer.alloc(30),Buffer.alloc(api.limit+1),Buffer.alloc(120,255)])assert.throws(()=>api.imageType(b));
});
