const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.join(__dirname,'../com.luxtinesdg470.codexmeter.sdPlugin');
const p=require(path.join(root,'plugin.js'));
const now=1800000000;
const limits=p.validateLimits({primary:{windowDurationMins:300,usedPercent:25.2,resetsAt:now+13020},secondary:{windowDurationMins:10080,usedPercent:4,resetsAt:now+599820}});
for(const mode of p.modes)for(const layout of ['bars','vertical','ring','text'])for(const orientation of ['rows','columns'])for(const hide of [true,false])for(const size of [.85,1,1.3])test(`render ${mode} ${layout} ${orientation} ${hide} ${size}`,()=>{const svg=p.render({limits},{mode,layout,orientation,hide,size},now);assert.match(svg,/^<svg.*<\/svg>$/);assert.doesNotMatch(svg,/NaN|undefined/)});
for(const [n,v] of [[0,'0m'],[1,'<1m'],[60,'1m'],[3600,'1h 0m'],[86400,'1d 0h 0m'],[604800,'7d 0h 0m'],[null,'--']])test(`countdown ${n}`,()=>assert.equal(p.countdown(n),v));
test('quota rounding',()=>assert.match(p.render({limits},{},now),/74%/));
test('invalid quota',()=>assert.throws(()=>p.validateLimits({primary:{windowDurationMins:300,usedPercent:101}})));
test('invalid settings',()=>{const s=p.clean({bg:'" onclick="bad',zone:'Invalid/Zone',low:90,warn:10});assert.equal(s.bg,undefined);assert.equal(s.zone,undefined);assert.equal(s.warn,90)});
test('authentication',()=>assert.equal(p.quotaError({message:'Unauthorized'}),'Sign in to Codex'));
test('manifest',()=>{const m=JSON.parse(fs.readFileSync(path.join(root,'manifest.json')));assert.equal(m.UUID,'com.luxtinesdg470.codexmeter');assert.equal(m.Version,'2.2.4.0');assert.equal(m.SDKVersion,3);assert.equal(m.Actions[0].UUID,m.UUID+'.remaining');for(const f of [m.CodePath,m.Actions[0].PropertyInspectorPath,m.Icon+'.png',m.CategoryIcon+'.png',m.Actions[0].Icon+'.png'])assert.ok(fs.existsSync(path.join(root,f)))});

for(const replacement of [true,false]){
 test('SDK registration with replacement class '+replacement, t=>{
  t.mock.method(global,'setInterval',()=>0);
  const events=[];
  const sdk={actions:{registerAction(instance){events.push(instance.manifestId)}},connect(){events.push('connected')}};
  function decorate({UUID}){return Base=>{
    if(replacement)return class extends Base {manifestId=UUID};
    Base.prototype.manifestId=UUID;
  }}
  require('../com.luxtinesdg470.codexmeter.sdPlugin/plugin.js').start(sdk,class {},decorate);
  assert.deepEqual(events,['com.luxtinesdg470.codexmeter.remaining','connected']);
 });
}

