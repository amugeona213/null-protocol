// 튜토리얼: 실제 게임 안에서 한 단계씩 따라 하며 배운다. 방장(나)의 컴퓨터에서만 돌아간다.
import {HOST,act,say,alive,all,stageBody,tpTo} from './host.js';
import {FLOORS,FI,ITEM,ROOMS,hallC,randomSpot,near} from './map.js';
import {josa} from './data.js';
import {warm} from './roles.js';
let T=null;const S=s=>s*1000;
export const tut=()=>T;export const endTut=()=>{T=null};
// E: 화면 쪽에서 주는 것 {me 내 자리, touch(), pad() 단말기를 꺼냈는지, say 내가 한 말의 수}
export function startTut(kind,E){T={kind,E,i:-1,turn:0,walk:0,run:0,yaw:null,x:E.me.x,z:E.me.z,said:0,seen:{},wait:0};const G=HOST.G;for(const b of all())if(b.bot){const h=hallC(0);b.ai.busy=0}if(kind==='dop'){G.lit=true;HOST.dirty=true}G.tut.meet=()=>{T.m={t:performance.now(),n:0}};next()}
const Me=()=>HOST.G.P.P1,bots=()=>alive().filter(p=>p.bot),dop=()=>all().find(p=>p.dop&&p.bot),key=(k,b)=>T.E.touch()?`<b>${b}</b> 버튼`:`<kbd>${k}</kbd> 키`;
// 가장 조용한 방: 홀과 내 자리에서 먼 방
const far=n=>[...FLOORS[0].rooms].sort((a,b)=>D(b)-D(a))[n||0],D=r=>{const R=ROOMS[r],x=(R.x0+R.x1+1),z=(R.y0+R.y1+1);return Math.hypot(x-T.E.me.x,z-T.E.me.z)};
const mark=(o,n)=>({x:o.x,z:o.z,f:0,n,type:'spot'}),dev=()=>near(0,'dev',T.E.me.x,T.E.me.z,i=>HOST.G.devs[i.id]===0);
const lone=n=>{const b=bots().filter(p=>!p.dop&&!T.seen[p.sid])[0];T.seen[b.sid]=1;const r=far(n),s=randomSpot(r);tpTo(b,s.x,s.z,2);b.ai.path=null;b.ai.busy=0;b.ai.at=[s.x,s.z,2];T.v=b;return b};
const clearRoom=()=>{const h=hallC(0);bots().forEach((b,i)=>{if(b!==T.v)b.ai.at=[h.x+Math.sin(i*2.1)*3.4,h.z+Math.cos(i*2.1)*3.4,i]})};
const HUM=[
 {t:'둘러보기',d:()=>T.E.touch()?'화면 오른쪽을 손가락으로 밀어 주위를 둘러보세요.':'화면을 한 번 누른 뒤 마우스를 움직여 주위를 둘러보세요.',ok:()=>T.turn>1.6},
 {t:'걷기',d:()=>T.E.touch()?'화면 왼쪽 아래를 밀면 걸을 수 있습니다.':'<kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> 키로 걸으세요.',ok:()=>T.walk>4},
 {t:'뛰기',d:()=>T.E.touch()?'<b>뛰기</b> 버튼을 켜고 걸으면 빨리 움직입니다. 대신 발소리가 커집니다.':'<kbd>Shift</kbd> 키를 누른 채 걸으면 뜁니다. 대신 발소리가 커집니다.',ok:()=>T.run>4},
 {t:'전원 켜기',d:()=>`층이 바뀌면 불부터 켜야 합니다. 노란 표시를 따라가 차단기함 앞에서 ${key('E','조사하기')}를 누르세요.`,i:()=>near(0,'breaker',T.E.me.x,T.E.me.z),ok:G=>G.lit},
 {t:'부품 챙기기',d:()=>'고장 난 장치마다 필요한 부품이 다릅니다. 상자에서 부품을 챙기세요.',i:()=>{const d=dev();return d&&near(0,'box',T.E.me.x,T.E.me.z,i=>i.k===d.k)},ok:()=>Me().part!=null||Me().st.fix>0},
 {t:'장치 고치기',d:()=>'부품을 들고 고장 난 장치로 가서 고치세요. 층의 장치를 모두 고쳐야 위로 올라갈 수 있습니다.',i:()=>near(0,'dev',T.E.me.x,T.E.me.z,i=>HOST.G.devs[i.id]===0&&i.k===Me().part)||dev(),ok:()=>Me().st.fix>0},
 {t:'단말기 꺼내기',d:()=>`${key('R','단말기')}를 누르면 손에 단말기를 듭니다. 지도와 가야 할 곳이 나옵니다.`,ok:()=>T.E.pad()},
 {t:'생체 인증',d:()=>'중앙 홀의 인증기에 손을 대세요. <b>도플갱어는 인증을 통과하지 못합니다.</b> 누가 인증했는지 봐 두면 믿을 사람이 늘어납니다.',i:()=>ITEM.bio0,ok:G=>G.bio.by.includes('P1')},
 {t:'말 걸기',at:()=>{const b=T.v=bots().filter(p=>!p.dop).sort((a,b)=>Math.hypot(a.x-T.E.me.x,a.z-T.E.me.z)-Math.hypot(b.x-T.E.me.x,b.z-T.E.me.z))[0],h=hallC(0);b.ai.path=null;b.ai.at=[h.x+3.6,h.z+1.5,1.6];T.said=T.E.said()},d:()=>`${josa(T.v.look.name,'에게/에게')} 다가가 ${key('T','말하기')}를 누르고 말을 걸어 보세요. "누가 수상해요?"처럼 물으면 본 대로 대답합니다.`,i:()=>mark(T.v,T.v.look.name),ok:()=>T.E.said()>T.said},
 {t:'비명이 들렸습니다',at:()=>{T.v.ai.at=null;const v=bots().filter(p=>!p.dop&&p!==T.v)[0];T.r=far(1);T.b=stageBody(v,T.r,dop());T.bn=v.look.name;const h=hallC(0),k=dop();tpTo(k,h.x-3,h.z+3,0);k.ai.path=null},d:()=>'누군가 당했습니다. 표시된 곳으로 가서 무슨 일이 있었는지 확인하세요.',i:()=>mark(T.b,ROOMS[T.r].n),ok:()=>Math.hypot(T.E.me.x-T.b.x,T.E.me.z-T.b.z)<4.5},
 {t:'단서 찾기',d:()=>`시체 둘레에는 단서가 남습니다. <b>발자국</b>은 범인이 달아난 쪽으로 이어지고, <b>찢어진 옷 조각</b>은 범인의 옷 색을 알려 줍니다. 옷 조각을 보며 ${key('E','조사하기')}를 누르세요.`,i:()=>{const q=HOST.G.clues.find(q=>q.k==='cloth');return q&&mark(q,'옷 조각')},ok:()=>Me().plog.some(l=>/옷 조각/.test(l.m))},
 {t:'직책 쓰기',d:()=>`연구원은 판마다 <b>직책</b>을 하나씩 받습니다. 지금 당신은 <b>분석가</b>입니다. 시체를 보며 ${key('G','시체 조사')}를 눌러 언제 쓰러졌는지 알아내세요.`,i:()=>mark(T.b,'시체'),ok:()=>Me().st.role>0},
 {t:'신고하기',d:()=>`이제 시체를 보며 ${key('E','신고하기')}를 눌러 신고하세요. 모두 모여 회의를 엽니다.`,i:()=>mark(T.b,'시체'),ok:G=>!!G.meet},
 {t:'회의',d:G=>{const k=dop();return G.meet?.stage==='vote'?'수상한 사람에게 투표하세요. 가장 많은 표를 받은 사람이 격리됩니다.':`옷 조각은 <b>${warm(k.look.ci)?'따뜻한':'차가운'} 색</b>이었습니다. 사람들의 말을 듣고, 다 들었으면 <b>투표로 넘어가기</b>를 누르세요.`},ok:G=>!G.meet},
 {t:'연습을 마쳤습니다',last:1,d:()=>{const k=dop();return `${k.alive?`도플갱어는 <b>${k.look.name}</b>였습니다. 다음에는 꼭 찾아내세요.`:'도플갱어를 찾아냈습니다!'} 실제 게임에서는 층마다 <b>이상 현상</b>이 벌어지고, 1층 출구가 열리면 도플갱어가 본모습을 드러냅니다. 정해진 수만큼 탈출하면 이깁니다.`}}];
const DOP=[
 {t:'당신은 도플갱어입니다',at:()=>{lone(1);clearRoom()},d:()=>'사람인 척 돌아다니다가 <b>혼자 있는 사람</b>을 노리세요. 표시된 곳에 한 명이 혼자 있습니다.',i:()=>mark(T.v,ROOMS[far(1)]&&T.v.look.name),ok:()=>Math.hypot(T.E.me.x-T.v.x,T.E.me.z-T.v.z)<5},
 {t:'죽이기',at:()=>{Me().cd.kill=0},d:()=>`바로 앞까지 다가가 ${key('Q','죽이기')}를 누르세요. 시체와 발자국이 남으니 곧바로 자리를 떠야 합니다.`,i:()=>mark(T.v,T.v.look.name),ok:()=>!T.v.alive},
 {t:'환풍구로 달아나기',d:()=>`천장의 환풍구 아래에서 ${key('E','조사하기')}를 누르면 올라갑니다. 환풍구로 다니면 출입 기록에 남지 않습니다.`,i:()=>near(0,'vent',T.E.me.x,T.E.me.z),ok:()=>Me().duct},
 {t:'환풍구에서 내려오기',at:()=>{T.v0=near(0,'vent',T.E.me.x,T.E.me.z)},d:()=>'통로를 기어 다른 구멍으로 가서 내려오세요. 기어가는 소리는 아래로 들립니다.',i:()=>near(0,'vent',T.E.me.x,T.E.me.z,i=>i!==T.v0),ok:()=>!Me().duct},
 {t:'거짓 단서',at:()=>{Me().cd.skill=0},d:()=>`도플갱어도 직책이 있습니다. 지금은 <b>위조자</b>입니다. ${key('G','거짓 단서')}를 누르면 다른 색 옷 조각과 가짜 발자국이 남습니다.`,ok:()=>Me().st.role>0},
 {t:'설비 부수기',at:()=>{Me().cd.sabo=0},d:()=>'주 전원기를 부수면 층 전체가 어두워집니다. 표시된 곳으로 가서 부수세요.',i:()=>ITEM.pow0,ok:G=>!!G.sab.pow0},
 {t:'삼키기',at:()=>{const G=HOST.G;Me().cd.kill=0;lone(2);clearRoom()},d:()=>`이번에는 죽이지 말고 ${key('F','삼키기')}를 누르세요. 시체 대신 점액이 남고, 그 사람의 모습을 빼앗을 수 있습니다. 조준점 위에 <b>보는 사람 수</b>가 나오니, 아무도 없을 때 하세요.`,i:()=>mark(T.v,T.v.look.name),tick:()=>{if(!T.v.alive&&T.v.fate==='살해됨'){Me().cd.kill=0;lone(3)}},ok:()=>T.v.fate==='삼켜짐'},
 {t:'변신하기',at:()=>{const m=Me().may;if(m)m.until=HOST.G.clock+S(90);T.nm=T.v.look.name},d:()=>`<b>변신하기</b>를 고르세요. ${josa(T.nm,'이/가')} 되어 돌아다닐 수 있고, <b>투표로 들켜도 한 번은 달아나 다시 살아납니다.</b>`,ok:()=>Me().look.ci!==Me().own.ci||!Me().may},
 {t:'변신 풀기',at:()=>{Me().cd.form=0;if(!Me().form)T.skip=1},d:()=>`${key('C','변신 풀기')}를 누르면 원래 모습으로 돌아옵니다. 그 자리에 점액이 남으니 아무도 없을 때 하세요.`,ok:()=>T.skip||Me().look.ci===Me().own.ci},
 {t:'연습을 마쳤습니다',last:1,d:()=>'<b>사람을 다 죽이면 안 됩니다.</b> 생체 인증을 할 사람이 있어야 출구가 열립니다. 의심받지 않고 1층까지 올라간 뒤, 본모습을 드러내 남은 사람을 막으세요.'}];
const L=()=>T.kind==='dop'?DOP:HUM;
function next(){T.i++;T.wait=0;T.done=0;const s=L()[T.i];s.at?.()}
export function tutTick(){if(!T||!HOST.G)return;const G=HOST.G,E=T.E,s=L()[T.i],n=performance.now();
 if(T.yaw!=null)T.turn+=Math.min(1,Math.abs(E.me.yaw-T.yaw));T.yaw=E.me.yaw;const d=Math.hypot(E.me.x-T.x,E.me.z-T.z);if(d<3){T.walk+=d;if(E.me.mv===2)T.run+=d}T.x=E.me.x;T.z=E.me.z;
 if(G.meet)meet(G,n);s.tick?.();
 if(T.done){if(n>T.done)next()}else if(!s.last&&s.ok(G)){T.done=n+(s.t==='회의'?300:700);return 1}}
// 회의: 봇들이 정해진 말을 하고, 내가 투표하면 따라서 투표한다
function meet(G,n){const m=T.m,k=dop(),B=bots().filter(b=>!b.dop),t=n-m.t,tone=warm(k.look.ci)?'따뜻한':'차가운',V=[[1800,B[0],`${T.bn} 님이 당했다고요? 저는 중앙 홀에 있었어요.`],[5200,k,'저도 홀에 있었어요. 아무것도 못 봤어요.'],[8800,B[1]||B[0],`${josa(k.look.name,'이/가')} 환풍구에서 내려오는 걸 봤어요!`],[12200,k,'아니에요! 잘못 보신 거예요.'],[15400,B[0],`${tone} 색 옷 조각이 있었다면서요? ${josa(k.look.name,'의/의')} 옷도 ${tone} 색이에요.`]];
 while(V[m.n]&&t>V[m.n][0]&&G.meet.stage==='talk'){const [,b,x]=V[m.n++];say(b,x)}
 const v=G.meet.votes.P1;if(G.meet.stage==='vote'&&v!==undefined&&!m.v){m.v=1;for(const b of bots())act(b.sid,{type:'vote',to:b.dop||v===b.sid?B.find(q=>q!==b).sid:v==='skip'?k.sid:v})}}
export const tutView=()=>{if(!T)return null;const s=L()[T.i];return {n:T.i+1,m:L().length,t:s.t,d:s.d(HOST.G),i:T.done?null:s.i?.()||null,last:!!s.last,done:!!T.done,kind:T.kind}};
