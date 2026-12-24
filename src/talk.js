// 봇과의 대화. 사람이 한 말의 뜻을 가려서, 봇이 실제로 보고 들은 것(b.seen, b.ai)으로 대답한다.
// 봇마다 말투가 있고, 누구와 무슨 얘기를 했는지 기억한다. 기억은 몸(sid)에 남으므로, 남의 모습을 빼앗은 도플갱어는 그 사람이 나눈 얘기를 모른다.
import {HOST,say,typing,tempo,alive,humans,dist,onF,see as los,broken} from './host.js';
import {ITEM,ROOMS,FT,PARTS,near} from './map.js';
import {rnd,josa} from './data.js';
import {go,goI,sus,claim,face} from './bots.js';
import {ROLES,warm} from './roles.js';
import {EVENTS} from './events.js';
// 봇이 자기 직책을 소개하는 말
const ROLEDO={analyst:'시체를 조사하면 쓰러진 지 얼마나 됐는지 알 수 있어요.',watcher:'한 사람에게 추적기를 붙여서 어디로 가는지 볼 수 있어요.',guardian:'한 번은 누군가를 지켜 줄 수 있어요.',seeker:'발자국이나 옷 조각을 잘 찾아요.',recorder:'어디서나 출입 기록을 볼 수 있어요.',engineer:'층마다 한 번은 부품 없이도 고칠 수 있어요.',devoted:'인증을 하고도 쉬지 않아요.',judge:'투표할 때 제 표는 두 표예요.',mediator:'비상 회의를 두 번 열 수 있어요.',survivor:'독가스를 남들보다 오래 견뎌요.',pioneer:'어느 상자에서든 필요한 부품을 찾아내요.'};
const C=()=>HOST.G.clock,nameOf=c=>HOST.G.roster.find(r=>r.ci===c)?.name||'그 사람';
const rn=r=>{const R=ROOMS[r];return R?.n?(R.f<HOST.G.f?'아래층 ':'')+R.n:'복도'};
const ago=t=>{const s=(C()-t)/1000;return s<8?'방금':s<45?'조금 전에':s<100?'1분쯤 전에':`${Math.round(s/60)}분쯤 전에`};
const here=c=>alive().some(p=>!p.goo&&p.look.ci===c);
const free=b=>b.alive&&!b.goo&&!b.duct;
// 같은 말을 되풀이하지 않게 고른다
function pk(b,L){const S=b.ai.said=b.ai.said||[],F=L.filter(x=>!S.includes(x)),t=(F.length?F:L)[rnd((F.length?F:L).length)];S.push(t);if(S.length>8)S.shift();return t}
/* ---------- 말투: 모습(이름)마다 하나 ---------- */
const T_=['calm','shy','merry','gruff','neat','joker'],tone=b=>T_[(b.look.ci+HOST.G.roster.length)%6];
const OPEN={shy:['저, 저기... ','으... ','그게... '],merry:['아, ','음, '],gruff:['흠. ','음. '],neat:['제 기억으로는, ','정리하면, '],joker:['에이, ','자, ']};
function dress(b,r){const k=tone(b);let t=r.t;if(r.plain)return t;if(OPEN[k]&&r.info&&!(b.ai.op>C())&&Math.random()<.45&&t.length<70){b.ai.op=C()+25000;t=OPEN[k][rnd(OPEN[k].length)]+t}if(k==='merry'&&!r.sad)t=t.length<34||Math.random()<.4?t.replace(/요\.(?=\s|$)/,'요!'):t;return t}
const by=(b,o)=>pk(b,[...(o[tone(b)]||[]),...(o.all||[])]);
/* ---------- 기억 ---------- */
const memOf=(b,p)=>{const M=b.ai.mem=b.ai.mem||{},k=b.look.ci+':'+p.look.ci;return M[k]=M[k]||{n:0,log:[],like:0}};
// 층마다 정해지는 버릇: 같은 층에서 다시 물어도 같은 태도를 보인다
const mood=(b,n)=>((b.look.ci+3)*7919+(HOST.G.fi+1)*104729+n*1299709+HOST.G.roster[0].name.length*31+(HOST.G.salt=HOST.G.salt||1+rnd(1e6)))%100;
// 인증했다고 말하는지. 도플갱어는 다른 사람이 인증한 층이면 가끔 자기가 했다고 거짓말한다
const bioSaid=b=>{const G=HOST.G;return b.dop?G.bio.done>0&&mood(b,1)<35:G.bio.by.includes(b.sid)},restSaid=b=>b.dop?HOST.G.fi>0&&mood(b,2)<30:b.rest;
/* ---------- 봇이 아는 것 ---------- */
// 도플갱어 봇은 자기가 해친 사람 얘기를 모르는 척한다
const saw=(b,c)=>{const s=b.seen[c];return !s||b.dop&&!here(c)?null:s};
const recent=(b,skip)=>Object.entries(b.seen).map(([c,v])=>({ci:+c,...v})).filter(v=>v.ci!==skip&&v.ci>=0&&!(b.dop&&!here(v.ci))).sort((x,y)=>y.t-x.t);
const WHY={with:n=>`누가 당하기 직전에 ${josa(n,'이/가')} 바로 옆에 있었어요`,near:n=>`시체가 있던 곳 가까이에서 ${josa(n,'을/를')} 봤어요`,bio:n=>`${josa(n,'은/는')} 생체 인증에 실패했어요. 기계 오류일 수도 있지만요`,rig:n=>`${josa(n,'이/가')} 고친 장치가 다시 고장 났어요`,gas:n=>`${josa(n,'은/는')} 독가스를 그렇게 마시고도 멀쩡했어요`,back:n=>`${josa(n,'이/가')} 한동안 안 보이다가 갑자기 나타났어요`,lie:n=>`${n}의 말이 제가 본 것과 달라요`,vote:n=>`지난번에 ${josa(n,'이/가')} 엉뚱한 사람을 몰아갔어요`,test:n=>`검사기에서 ${josa(n,'은/는')} 사람이 아니라고 나왔어요`,wit:n=>`${josa(n,'이/가')} 사람을 공격하는 걸 제가 봤어요`,duct:n=>`${josa(n,'이/가')} 환풍구 쪽을 자꾸 쳐다봤어요`,stare:n=>`${josa(n,'이/가')} 말없이 저를 빤히 쳐다봤어요`,alone:n=>`${josa(n,'은/는')} 자꾸 혼자 다니려고 해요`,idle:n=>`${josa(n,'이/가')} 일하는 척만 하는 것 같았어요`,talk:n=>`다들 ${josa(n,'이/가')} 이상하다고 하더라고요`};
// 뚜렷한 근거가 없는 짐작. 사람도 도플갱어도 똑같은 방식으로 품으므로, 짐작만으로는 정체를 가릴 수 없다
function hunch(b){const G=HOST.G,a=b.ai;if(a.hu&&(a.hu.ci!=null?here(a.hu.ci):true)&&a.hu.k===G.fi+':'+b.look.ci)return a.hu;const S=recent(b).filter(v=>here(v.ci)&&v.ci!==b.look.ci&&(a.sus?.[v.ci]||0)>-.7&&!(b.dop&&alive().find(p=>p.look.ci===v.ci)?.dop));if(!S.length)return {};
 return a.hu={k:G.fi+':'+b.look.ci,...(mood(b,4)<42?{ci:S[rnd(Math.min(4,S.length))].ci,why:['duct','stare','alone','idle'][rnd(4)]}:{})}}
// 도플갱어는 가끔 사람이 할 법한 이유를 대며 남을 모함한다
function frame(b){const G=HOST.G,m=G.meet,k=m?.type==='body'?'m'+m.id:'f'+G.fi+b.look.ci,a=b.ai;if(a.fr?.k!==k||a.fr.ci!=null&&!here(a.fr.ci)){const S=recent(b).filter(v=>here(v.ci)&&!alive().find(p=>p.look.ci===v.ci)?.dop),rig=Object.values(G.devs).some(x=>x)?['rig']:[],W=m?.type==='body'?['near','near','with',...rig]:[...(G.lit?['bio']:[]),...rig];a.fr={k,ci:S.length&&W.length&&mood(b,m?20+m.id:6)<(m?45:G.lv>1?24:0)?S[rnd(S.length)].ci:null,why:W[rnd(W.length)]}}return a.fr}
// 그 사람을 얼마나 의심하는지 {v,why}
function view(b,c){const a=b.ai;if(b.dop){const F=frame(b),x=alive().find(p=>p.look.ci===c);if(c===F.ci&&x)return {v:1.4,why:F.why};if(x&&HOST.G.bio.by.includes(x.sid)&&mood(b,c+30)<50)return {v:-2};if(x?.dop)return {v:mood(b,c+9)<8?-1:.2}}
 else{if(a.known===c)return {v:5,why:'test'};if(a.wit===c)return {v:5,why:'wit'};const v=a.sus?.[c]||0;if(v>.7||v<-.7)return {v,why:a.why?.[c]?.[1]}}
 const h=hunch(b);return h.ci===c?{v:.75,why:h.why,h:1}:{v:.2}}
function suspect(b,skip){const L=HOST.G.roster.filter(r=>r.ci!==b.look.ci&&r.ci!==skip&&here(r.ci)).map(r=>({ci:r.ci,n:r.name,...view(b,r.ci)})).sort((x,y)=>y.v-x.v);return L[0]?.v>.7?L[0]:null}
const inRoom=b=>b.room!=null?rn(b.room):'중앙 홀';
function alibi(b,p){const M=HOST.G.meet;let re='';if(M){if(b.ai.alb===M.id)re='아까 말한 대로 ';b.ai.alb=M.id}return re+alibi0(b,p)}
function alibi0(b,p){const S=recent(b,p?.look.ci).filter(v=>C()-v.t<30000&&here(v.ci));return `저는 ${inRoom(b)}에 있었어요.`+(S.length?` ${josa(S.slice(0,2).map(v=>v.name).join(', '),'을/를')} 봤으니 물어보셔도 돼요.`:' 혼자였지만 정말이에요.')}
const itemRoom=id=>rn(ITEM[id].room);
// 도플갱어가 뭘 하느냐는 말에 둘러대는 일. 잠시 같은 핑계를 유지한다
function pretend(b){const a=b.ai,G=HOST.G,F=onF(b);if(a.pt&&a.pt.t>C()-25000&&a.pt.f===F)return a.pt.g;const L=left().map(k=>ITEM[k]),x=L.length&&near(F,'box',b.x,b.z,i=>i.k===L[0].k),n=rnd(100);const g=n<34&&x?{box:1,item:x.id}:n<56&&L.length?{fix:1,item:L[rnd(L.length)].id}:n<70&&G.lit&&G.bio.done<G.bio.need?{bio:1}:null;a.pt={g,t:C(),f:F};return g}
function doing(b){const a=b.ai;let g=a.goal||(a.busy>C()&&a.job1?.t>C()-15000?a.job1.g:null);const now=!a.goal&&g;if(b.dop&&(!g||!(g.box||g.fix||g.power||g.mend||g.stair||g.to||g.call||g.body)))g=pretend(b);
 const I=g&&ITEM[g.item];if(!g||g.kill||g.vent||g.smash)return '한 바퀴 둘러보는 중이에요';
 const r=I?rn(I.room):'';return g.box?now?'부품 상자를 뒤지는 중이에요':`부품 찾으러 ${r}에 가는 길이에요`:g.fix?`${r}의 ${josa(I.n,'을/를')} 고치${now?'는 중이에요':'러 가요'}`:g.power?`차단기를 올리${now?'는 중이에요':`러 ${r}에 가요`}`:g.bio?now?'생체 인증을 하는 중이에요':'생체 인증을 하러 가요':g.mend?`부서진 설비를 고치${now?'는 중이에요':`러 ${r}에 가요`}`:g.test?'점액 검사기를 써 보려고요':g.stair?'위층으로 올라가려고요':g.call?'비상 회의를 열러 가요. 할 얘기가 있어요':g.body?'저쪽에 누가 쓰러져 있는 것 같아요. 확인하러 가요':g.to&&HOST.G.P[g.to]?`${josa(HOST.G.P[g.to].look.name,'을/를')} 따라가는 중이에요. 혼자는 위험하니까요`:'한 바퀴 둘러보는 중이에요'}
const SAB={gas:['독가스가 새고 있어요. 밸브를 잠가야 해요','독가스 탱크'],pow:['주 전원기가 부서졌어요','주 전원기'],steam:['증기 배관이 터졌어요','증기 배관'],com:['통신이 끊겼어요','통신 중계기'],lock:['방화문이 닫혀 있어요. 조금 기다리면 열려요','방화문 제어반']};
const trouble=()=>{const G=HOST.G;for(const k of ['gas','pow','steam','com'])if(broken(k))return {k,t:`${SAB[k][0]}. ${rn(ITEM[k+G.f].room)}에 있어요.`};return broken('lock')?{k:'lock',t:SAB.lock[0]+'.'}:null};
const left=()=>Object.keys(HOST.G.devs).filter(k=>!HOST.G.devs[k]);
function next(){const G=HOST.G,x=trouble(),L=left();if(G.sealAt>G.clock||G.prev>=0)return '위층으로 가는 문이 열렸어요. 계단으로 올라가요.';if(x)return x.t+' 그것부터 고쳐야 해요.';if(!G.lit)return `먼저 불을 켜야 해요. 차단기는 ${itemRoom('br'+G.f)}에 있어요.`;if(L.length)return `고장 난 장치가 ${L.length}개 남았어요. ${[...new Set(L.map(itemRoom))].slice(0,3).join(', ')} 쪽이에요.`;if(G.bio.done<G.bio.need)return `이제 생체 인증만 하면 돼요. ${G.bio.need-G.bio.done}명 더 필요해요.`;return '할 일은 다 한 것 같아요. 계단으로 가요.'}
/* ---------- 시키는 일 ---------- */
// 하던 일을 놓고 부탁받은 일을 한다. 작업 중이면 마치고 한다
const task=(b,f)=>()=>{const a=b.ai;a.path=null;a.goal=null;a.next=f;a.chat=0};
const sides=(b,p)=>!b.dop&&view(b,p.look.ci).v>1.3; // 의심하는 사람의 부탁은 듣지 않는다
function work(b){const G=HOST.G,L=left().map(k=>ITEM[k]);if(!L.length)return false;const d=b.part!=null&&L.find(i=>i.k===b.part);if(d)return goI(b,d,{fix:1}),true;const x=near(onF(b),'box',b.x,b.z,i=>i.k===L[0].k);if(!x)return false;goI(b,x,{box:1});return true}
// 도플갱어는 인증기 앞까지 갔다가 하지 않고 돌아선다
function toBio(b){const G=HOST.G,I=ITEM['bio'+onF(b)];if(I&&G.lit&&G.bio.done<G.bio.need)b.dop?go(b,I.sx,I.sz,{}):goI(b,I,{bio:1})}
/* ---------- 말뜻 ---------- */
const YES=/^(응+|네+|넵|넹|예|그래요?|좋아요?|좋지|좋습니다|ㅇㅇ|ㅇㅋ|오케이|콜|맞아요?|그럼요?|당연|알겠|알았|부탁)/,NO=/^(아니|아뇨|아녜|싫|ㄴㄴ|노|됐|안돼|안해|별로|몰라|모르)/;
const BAD=/수상|의심|범인|도플|괴물|죽였|죽이|거짓말|가짜|이상해|이상한|이상하|환풍구에서|삼켰|삼키|변신|공격|뽑자|투표하|찍자/,GOOD=/믿(어|을|음)|사람이(야|에|맞|었|네)|사람맞|아니야|아니에요|아닌것|아냐|같이있었|결백|착해|통과했/;
const ASKSUS=/(누가|누구|누굴|뉘).*(수상|의심|범인|도플|뽑|투표|찍|같(아|애|니|냐|음|은)|죽였|괴물)|(범인|도플갱어|괴물)(은|는|이|가)?(누구|누가|누굴)|(수상|의심)(한|가는|되는|하는|스러운)(사람|애|놈|분)|짚이는|(누구|누굴)(를)?(뽑|찍|투표)/;
/* 각 항목: [이름, 알아듣는 조건, 대답]. 위에서부터 처음 맞는 것으로 대답한다.
   c: {G,b,p,m 기억,s 띄어쓰기 없는 말,q 물음,X 말에 나온 사람,r 말에 나온 방,you 봇을 가리키는 말,meet} */
const RULES=[
 ['fin',c=>c.G.fin,c=>({t:pk(c.b,['지금은 뛰어요! 출구로요!','얘기는 나가서 해요! 빨리요!','뒤돌아보지 말고 달려요!'])})],
 ['recall',c=>/(아까|방금|전에|좀전|저번).*(뭐라|뭐랬|무슨(말|얘기|이야기)|말했|얘기|물어|기억)|기억(나|해|하|안)|우리.*(무슨|뭔)(말|얘기)|나(를|랑|)알아/.test(c.s),c=>{const L=c.m.log;if(L.length){const x=L[Math.max(0,L.length-1-rnd(Math.min(2,L.length)))];return {t:`기억하죠. ${ago(x.t)} ${x.q}`+(x.a?` 저는 "${x.a.length>34?x.a.slice(0,34)+'...':x.a}"라고 했고요.`:''),plain:1}}
  return {t:pk(c.b,['글쎄요... 우리가 무슨 얘기를 했었죠?','저랑 얘기하는 건 지금이 처음 아니에요?','기억에 없는데요. 저희가 얘기한 적이 있었나요?'])}}],
 ['ai',c=>/챗봇|인공지능|로봇|npc|봇(이|임|아니|맞|인|야)|(^|너|넌)ai/.test(c.s),c=>({t:by(c.b,{merry:['네, 저 봇이에요! 그래도 살고 싶은 마음은 진짜예요!'],joker:['들켰네요. 네, 봇이에요. 월급도 없어요.'],all:['네, 저는 봇이에요. 그래도 본 것은 본 대로 말해요.','네, 봇 맞아요. 그래도 여기서 나가고 싶은 건 똑같아요.']}),plain:1})],
 ['what',c=>/도플갱어(가|는|란|이란|이)?(뭐|뭔|무엇|어떤|약점|어떻게|특징)|약점|규칙|게임방법|어떻게(이겨|이기|하는거|해야이)/.test(c.s),c=>({t:/약점|이기|이겨/.test(c.s)?'도플갱어는 생체 인증을 통과하지 못하고, 추위에 약해요. 인증하는 모습을 서로 지켜보면 좋아요.':'도플갱어는 사람을 삼키고 그 모습과 이름을 흉내 내요. 하지만 생체 인증은 못 하고, 그 사람이 나눈 얘기도 몰라요.',info:1})],
 // 왜? 정말?
 ['why',c=>c.X==null&&!/^왜냐하?면/.test(c.s)&&/^(왜|어째서|이유|근거|무슨근거|어떻게알|왜냐(?!하|면)|어쩌다)/.test(c.s)&&(c.m.why||/^(왜(요|죠|그래|그렇게|냐)?|이유가?뭐.*|근거.*)$/.test(c.s)),c=>({t:c.m.why?c.m.last?.includes(c.m.why)?pk(c.b,['방금 말한 게 다예요. 직접 지켜보시면 알 거예요.','그것 말고는 없어요. 그래도 그냥 넘기기엔 찜찜해요.','그것만으로 충분하지 않나요?']):c.m.why:pk(c.b,['딱히 이유는 없어요. 그냥 그런 느낌이에요.','설명하기는 어려운데, 분위기가 그래요.']),info:1})],
 ['because',c=>(/^(왜냐|그야|그게|니가|네가)/.test(c.s)||C()-c.m.accT<25000&&/(봤|있었|나왔|나오|갔)(어|다|거든|잖|는데|으니)/.test(c.s))&&c.r==null&&c.X==null&&c.m.acc&&!/\?|누구|누가|어디/.test(c.raw),c=>({t:pk(c.b,['그건 오해예요. 그럴 만한 사정이 있었어요.','그렇게 보였을 수도 있겠네요. 그래도 저는 아니에요.','그것만 보고 저라고 하시면 억울해요.']),ci:c.meet?c.b.look.ci:null,v:-.2})],
 ['really',c=>c.X==null&&/^(진짜|정말|레알|ㄹㅇ|확실|참말)[가-힣]{0,3}$/.test(c.s),c=>({t:c.m.last?pk(c.b,['네, 정말이에요. 제가 왜 거짓말을 하겠어요.','제가 본 대로 말한 거예요.','확실해요. 적어도 저는 그렇게 알고 있어요.']):'뭐가요?'})],
 // 앞서 봇이 물어본 것에 대한 대답
 ['answer',c=>c.m.ask&&C()-c.m.ask.t<40000&&answer(c),c=>c.ans],
 ['self',c=>/^(난|전|나는|저는|나|저)(정말|진짜)?(사람|인간|도플갱어아|아니|아냐|범인아|결백)|(내가|제가)(도플|범인).*(아니|아냐)/.test(c.s),c=>{const v=view(c.b,c.p.look.ci);return v.v>1?{t:`말로는 누구나 그래요. ${v.why&&WHY[v.why]?'솔직히 '+WHY[v.why]('당신')+'.':'인증하는 걸 보여 주세요.'}`}:v.v<-1.2?{t:'인증하는 걸 제가 봤잖아요. 저는 믿어요.'}:{t:pk(c.b,['믿고 싶어요. 생체 인증하는 걸 보면 마음이 놓일 것 같아요.','알겠어요. 그래도 서로 보이는 데 있어요.'])}}],
 ['meSus',c=>/(나|저|내가|제가|날|나를|저를)(는|도|를|가)?.*(의심|수상|믿|도플|범인|같아)/.test(c.s)&&c.q&&c.X==null&&!/^(너|네|넌|당신)/.test(c.s)&&!ASKSUS.test(c.s),c=>{const v=view(c.b,c.p.look.ci);return v.v>1?{t:`솔직히 조금요. ${v.why&&WHY[v.why]?WHY[v.why]('당신')+'.':'왠지 마음에 걸려요.'}`}:v.v<-.7?{t:'아니요, 믿어요. 여기서 제일 믿음직한걸요.'}:{t:pk(c.b,['아직은 의심할 이유가 없어요.','반반이에요. 저도 아무나 믿을 수는 없잖아요.'])}}],
 ['ask',c=>c.X==null&&ASKSUS.test(c.s),c=>{const S=suspect(c.b,c.p.look.ci);if(!S){const L=recent(c.b,c.p.look.ci)[0];return {t:pk(c.b,['아직은 모르겠어요. 다들 멀쩡해 보여요.','누구라고 말하기엔 본 게 부족해요.',...(L?[`모르겠어요. 마지막으로 본 사람은 ${L.name}인데, 이상한 점은 없었어요.`]:[])]),ask:c.meet?null:{k:'who'},tail:c.meet?'':' 혹시 의심 가는 사람 있어요?'}}
  const w=WHY[S.why]?.(S.n);c.m.why=w?w+'.':'움직임이 좀 이상했어요.';return S.h?{t:pk(c.b,[`확실하지는 않은데, ${josa(S.n,'이/가')} 좀 걸려요. ${w}.`,`굳이 말하자면 ${josa(S.n,'이에요/예요')}. ${w}. 느낌일 뿐이지만요.`])}:{t:`저는 ${josa(S.n,'이/가')} 수상해요.`+(w?` ${w}.`:''),ci:S.ci,v:Math.min(1.4,S.v*.6)}}],
 // 특정한 사람 얘기
 ['xme',c=>c.X!=null&&c.X===c.b.look.ci&&!/^(너|넌)/.test(c.s)&&BAD.test(c.s),c=>accused(c)],
 ['xview',c=>c.X!=null&&c.X!==c.b.look.ci&&c.q&&(BAD.test(c.s)||/어때|어떻게생각|믿|사람(이|맞)|같아/.test(c.s)),c=>{const n=nameOf(c.X),v=view(c.b,c.X),w=WHY[v.why]?.(n);c.m.ci=c.X;c.m.why=w&&v.v>.5?w+'.':null;if(!here(c.X))return {t:`${josa(n,'은/는')} 지금 안 보여서 뭐라고 못 하겠어요.`};
  return v.v>.7?{t:`저도 ${josa(n,'이/가')} 마음에 걸려요.${w?` ${w}.`:''}`,...(v.h?{}:{ci:c.X,v:.8})}:v.v<-.7?{t:`${josa(n,'은/는')} 괜찮을 거예요. ${v.v<-1.2?'인증을 통과하는 걸 봤어요.':'저랑 가까이 있었어요.'}`,ci:c.X,v:-.7}:{t:pk(c.b,[`${josa(n,'은/는')} 아직 모르겠어요. 딱히 이상한 건 못 봤어요.`,`${n}요? 말수가 적긴 한데, 그게 다예요.`,`${josa(n,'이/가')} 인증하는 걸 봐야 알 것 같아요.`])}}],
 ['xgood',c=>c.X!=null&&GOOD.test(c.s)&&!/아니야\?|맞아\?/.test(c.raw),c=>{const n=nameOf(c.X);if(c.X===c.b.look.ci)return {t:pk(c.b,['고마워요. 믿어 주셔서 힘이 나요.','알아주시니 다행이에요.']),like:1};c.m.ci=c.X;if(!c.meet&&c.G.lv>1&&!c.b.dop)c.fx=()=>sus(c.b,c.X,-.4);const v=view(c.b,c.X);return {t:v.v>.9?`글쎄요. ${WHY[v.why]?WHY[v.why](n)+'.':'저는 아직 못 믿겠어요.'}`:pk(c.b,[`${josa(n,'은/는')} 믿어도 된다는 거죠? 기억해 둘게요.`,`다행이네요. ${josa(n,'은/는')} 일단 빼고 생각할게요.`])}}],
 ['xbad',c=>c.X!=null&&BAD.test(c.s),c=>{const n=nameOf(c.X),v=view(c.b,c.X),w=WHY[v.why]?.(n);c.m.ci=c.X;if(!c.meet&&c.G.lv>1&&!c.b.dop){const k='h'+c.X;if(!(c.m[k]>C()-60000)){c.m[k]=C();c.fx=()=>sus(c.b,c.X,.5*Math.max(.2,1-view(c.b,c.p.look.ci).v*.4),'talk')}}
  return v.v>.7?{t:`역시 그렇죠? ${w?w+'.':`저도 ${josa(n,'이/가')} 이상했어요.`}`,...(v.h?{}:{ci:c.X,v:.8})}:v.v<-.7?{t:`${n}요? 저는 아닌 것 같아요.${v.v<-1.2?' 인증을 통과하는 걸 봤거든요.':' 저랑 가까이 있었거든요.'}`,ci:c.X,v:-.6}:{t:pk(c.b,[`${n}요? 왜 그렇게 생각하세요?`,`${josa(n,'이/가')} 뭘 하던가요?`]),ask:{k:'whyx',ci:c.X}}}],
 ['xroom',c=>c.X!=null&&c.X!==c.b.look.ci&&c.r!=null&&!c.q,c=>{(c.b.ai.told=c.b.ai.told||{})[c.X]={r:c.r,t:C(),by:c.p.look.name};c.m.ci=c.X;const s=saw(c.b,c.X),n=nameOf(c.X);return s&&C()-s.t<15000&&s.r!==c.r&&ROOMS[s.r]?.x0!=null?{t:`어? 저는 ${ago(s.t)} ${rn(s.r)}에서 ${josa(n,'을/를')} 봤는데요.`}:{t:`${josa(n,'이/가')} ${rn(c.r)}에 있었군요. 기억해 둘게요.`}}],
 ['xseen',c=>c.X!=null&&c.X!==c.b.look.ci,c=>{const n=nameOf(c.X),s=saw(c.b,c.X),h=c.b.ai.told?.[c.X];c.m.ci=c.X;const st=c.G.roster.find(r=>r.ci===c.X)?.st;if(st==='dead')return {t:`${josa(n,'은/는')}... 돌아가셨잖아요. 시체를 다 같이 봤어요.`,sad:1};if(st==='out')return {t:`${josa(n,'은/는')} 투표로 격리됐어요.`};
  if(s){const d=C()-s.t;return {t:d<6000&&!c.meet&&here(c.X)?`${n}요? 저기 가까이 있잖아요.`:`${ago(s.t)} ${rn(s.r)}에서 봤어요.${d>60000?' 그 뒤로는 못 봤어요.':''}`,info:1}}
  return h?{t:`저는 못 봤는데, ${josa(h.by,'이/가')} ${rn(h.r)}에 있었다고 했어요.`}:{t:pk(c.b,[`${josa(n,'은/는')} 못 봤어요.`,`${n}요? 저는 마주친 적이 없어요.`])}}],
 ['accuse',c=>/도플|괴물|범인|가짜|정체|(네|너|니|당신)(가|이)죽|거짓말|수상|사람(맞|이야|이에요|이냐|입니까|이니)|인간이/.test(c.s)&&(c.you||c.named||/^(너|넌|네|니|당신)/.test(c.s)||/사람(맞|이야|이냐|이니|이에요|입니까)|거짓말/.test(c.s)),c=>accused(c)],
 ['quiet',c=>/시끄|조용|닥쳐|말하지마|그만말/.test(c.s),c=>({t:pk(c.b,['네, 조용히 할게요.','알겠어요. 입 다물게요.']),like:-1})],
 ['away',c=>/따라오지|그만따라|저리가|떨어져|오지마|혼자(갈|할|있을|다닐)|비켜/.test(c.s),c=>({t:by(c.b,{shy:['네, 네... 멀리 있을게요.'],all:['알겠어요. 따로 다닐게요. 조심하세요.','네, 거리를 둘게요.']}),run:c.meet?null:task(c.b,()=>work(c.b))})],
 ['wait',c=>/기다려|멈춰|서봐|잠깐|잠시만|여기있어|가지마|거기서/.test(c.s)&&!c.meet,c=>sides(c.b,c.p)?{t:'미안해요. 당신 옆에는 오래 못 있겠어요.'}:{t:pk(c.b,['네, 여기서 기다릴게요.','알겠어요. 잠깐만이에요.']),run:()=>{c.b.ai.chat=C()+14000;c.b.ai.cw=c.p.sid}}],
 ['light',c=>/(불|전원|전기|차단기|전력).*(켜|올려|올리|고쳐|살려)/.test(c.s)&&!c.meet,c=>{const G=c.G,x=broken('pow');return G.lit?{t:'불은 이미 켜져 있어요.'}:{t:x?`주 전원기가 부서졌어요. ${itemRoom(x)}에 가서 고칠게요.`:`제가 ${itemRoom('br'+G.f)}에 가서 차단기를 올릴게요.`,run:task(c.b,()=>{const y=broken('pow');if(HOST.G.lit)return;goI(c.b,ITEM[y||'br'+HOST.G.f],y?{mend:1}:{power:1})})}}],
 ['mend',c=>/(가스|증기|통신|밸브|중계기|배관이터).*(잠가|잠궈|고쳐|막아|꺼|가줘|가봐)/.test(c.s)&&!c.meet,c=>{const k=/통신|중계/.test(c.s)?'com':/증기|터/.test(c.s)?'steam':'gas',x=broken(k);return x?{t:`${itemRoom(x)}로 가서 고칠게요!`,run:task(c.b,()=>{if(HOST.G.sab[x])goI(c.b,ITEM[x],{mend:1})})}:{t:'그건 지금 멀쩡해요.'}}],
 ['biodo',c=>/인증(좀)?(해|하러|받|부터|하자|보여)|(손|손바닥)대/.test(c.s)&&!/했|함\?|햇/.test(c.s)&&!c.meet,c=>{const {G,b}=c;if(bioSaid(b))return {t:'저는 이 층에서 벌써 했어요.'};if(!G.lit)return {t:'불이 꺼져 있어서 인증기가 안 돼요.'};if(restSaid(b))return {t:'아래층에서 해서 이번 층은 쉬어야 해요.'};if(G.bio.done>=G.bio.need)return {t:'이 층은 인증할 사람이 다 찼어요.'};if(mood(b,3)<(b.dop?60:30))return {t:pk(b,['지금은 부품부터 찾고 할게요.','조금 이따가요. 하던 일이 있어서요.','저 말고 다른 분이 먼저 하시면 안 될까요?'])};return {t:pk(b,['좋아요. 지금 할 테니 지켜봐 주세요.','네, 인증기로 갈게요. 보고 있어 주세요.']),run:task(b,()=>toBio(b))}}],
 ['workdo',c=>/고쳐(줘|주|요|라|봐)?|고치(러|자|세요)|수리(해|하자)|일(해|하자|좀해)|도와(줘|주|서|달)/.test(c.s)&&!/살려/.test(c.s)&&!c.meet&&!/가스|통신|증기/.test(c.s),c=>sides(c.b,c.p)?{t:'미안하지만 다른 사람한테 부탁하세요.'}:!c.G.lit?{t:`불부터 켜야 해요. ${itemRoom('br'+c.G.f)}에 가서 차단기를 올릴게요.`,run:task(c.b,()=>{if(!HOST.G.lit&&!broken('pow'))goI(c.b,ITEM['br'+HOST.G.f],{power:1})})}:left().length?{t:pk(c.b,['좋아요. 부품부터 구해 볼게요.','네, 제가 하나 맡을게요.']),run:task(c.b,()=>work(c.b))}:{t:'이 층 장치는 다 고쳤어요.'}],
 ['follow',c=>/같이(가|다|있|갈|움)|따라와|따라오|함께|가자|이리와|여기로|와줘|와봐|동행|뭉치|뭉쳐|살려|지켜줘|도와/.test(c.s)&&!c.meet,c=>sides(c.b,c.p)?{t:pk(c.b,['미안해요. 저는 혼자 갈게요.','글쎄요... 둘만 있는 건 좀 그래요.'])}:{t:by(c.b,{shy:['네! 저도 혼자는 무서웠어요.'],gruff:['알겠어요. 앞장서세요.'],merry:['좋아요. 같이 가요!'],all:['좋아요, 같이 가요. 제가 뒤를 볼게요.','네, 따라갈게요.']}),run:task(c.b,()=>{if(c.p.alive)go(c.b,c.p.x,c.p.z,{to:c.p.sid,fol:1,left:18+rnd(32)})})}],
 // 사정을 묻는 말
 ['biowho',c=>/인증|스캔/.test(c.s),c=>{const {G,b}=c;if(/몇|남|얼마|누가|다했/.test(c.s))return {t:`이 층 생체 인증은 ${G.bio.need}명 가운데 ${G.bio.done}명이 했어요.`,info:1};return {t:bioSaid(b)?'네, 저는 이 층에서 인증했어요.':restSaid(b)?'아래층에서 했어요. 연달아 할 수 없어서 이번 층은 쉬어요.':pk(b,['아직이요. 필요하면 같이 가요.','아직 안 했어요. 같이 가서 봐 주실래요?','아직이요. 하던 일부터 끝내고 하려고요.']),ask:!c.meet&&!bioSaid(b)&&!restSaid(b)&&G.lit?{k:'bio'}:null}}],
 ['missing',c=>/안보(이|여|임)|사라(졌|진)|없어졌|실종|어디갔/.test(c.s),c=>{const L=recent(c.b,c.p.look.ci).filter(v=>C()-v.t>45000&&c.G.roster.find(r=>r.ci===v.ci)?.st!=='dead'&&c.G.roster.find(r=>r.ci===v.ci)?.st!=='out').pop();if(L)c.m.ci=L.ci;return {t:L?`${josa(L.name,'을/를')} 한참 못 봤어요. 마지막으로 본 곳은 ${josa(rn(L.r),'이에요/예요')}.`:pk(c.b,['누가요? 저는 못 느꼈는데요.','다들 흩어져 있어서 잘 모르겠어요. 누구를 찾으세요?']),ask:L?null:{k:'who2'}}}],
 ['confess',c=>/^(사실|실은)?(나|난|내가|제가|저|전)(는|가)?(사실|진짜|바로)?(도플(갱어)?|범인|괴물)(이|야|다|임|입|예|에|맞)|(내가|제가)(다|사실)?죽였/.test(c.s)&&!/아니|아냐/.test(c.s),c=>{if(!c.b.dop&&c.G.lv>1)c.fx=()=>sus(c.b,c.p.look.ci,1.2);return {t:pk(c.b,['농담이 지나치네요... 농담 맞죠?','그런 말은 회의에서 하면 바로 뽑혀요.','저, 저한테서 떨어져 주세요!'])}}],
 ['split',c=>/흩어|나눠서|따로(가|하|다니)|갈라/.test(c.s)&&!c.meet,c=>({t:pk(c.b,['둘씩 나누면 어때요? 혼자는 위험해요.','빨리 끝내긴 하겠지만, 혼자 남으면 표적이 돼요.'])})],
 ['subject',c=>/실험체|누가만들|왜소각/.test(c.s),c=>({t:pk(c.b,['검은 점액이에요. 삼킨 사람의 모습을 그대로 흉내 내요.','실험체가 바깥으로 나가면 끝장이라, 시설을 통째로 태우는 거래요.'])})],
 ['again',c=>/뭐라고|못들었|다시말|안들려/.test(c.s),c=>({t:c.m.last&&typeof c.m.last==='string'?`다시 말할게요. ${c.m.last}`:'귀 기울여 주세요. 크게 말하면 위험해요.'})],
 // 직책, 이 층의 사건, 단서와 물건 얘기
 ['role',c=>/직책|역할|능력(이|은|뭐|있)/.test(c.s)&&!/^(나|난|저|전)(는|은)?/.test(c.s),c=>{const k=c.b.dop?c.b.cover:c.b.role,r=ROLES[k];c.m.why='직책은 증명할 수가 없네요. 믿어 달라는 말밖에는요.';return {t:`저는 ${josa(r.n,'이에요/예요')}. `+(ROLEDO[k]||r.t),info:1}}],
 ['myrole',c=>/^(나|난|저|전)(는|은)?/.test(c.s)&&Object.values(ROLES).some(r=>c.s.includes(r.n)),c=>{const k=Object.keys(ROLES).find(k=>c.s.includes(ROLES[k].n));if(ROLES[k].d)return {t:'그건 도플갱어나 할 일 아닌가요? 농담이죠?'};if(!c.b.dop&&c.b.role===k&&c.G.N<11){c.fx=()=>sus(c.b,c.p.look.ci,1.1);return {t:`이상하네요. ${josa(ROLES[k].n,'은/는')} 저인데요.`}}return {t:pk(c.b,['그렇군요. 도움이 되겠어요.','좋네요. 기억해 둘게요.'])}}],
 ['event',c=>/이상현상|사건|왜이렇게(춥|어두|안보)|무슨현상/.test(c.s)&&!/범인|살인/.test(c.s),c=>{const e=c.G.ev&&EVENTS[c.G.ev.k];return {t:e?`지금 이 층은 ${josa(e.n,'이에요/예요')}. ${e.t}`:'지금은 별다른 이상이 없는 것 같아요.',info:1}}],
 ['corpse',c=>/시체|시신|누가죽었어|죽어있/.test(c.s)&&!c.meet,c=>{const B=Object.values(c.G.bodies).some(b=>b.f===onF(c.b));c.b.ai.sc=C();return {t:/어디/.test(c.s)?'저는 못 봤어요. 보셨으면 바로 신고해 주세요!':B||!c.q?'정말요? 바로 신고하세요! 시체 앞에서 신고할 수 있어요.':'아니요, 저는 못 봤어요. 끔찍한 소리 하지 마세요.'}}],
 ['clueq',c=>/증거|단서|발자국|옷조각|흔적|알리바이있/.test(c.s),c=>{const q=[...c.G.clues].reverse().find(q=>q.f===onF(c.b)&&Math.hypot(q.x-c.b.x,q.z-c.b.z)<14);return {t:q&&!(c.b.dop&&q.k==='cloth'&&q.w===warm(c.b.look.ci))?q.k==='cloth'?`저쪽에 찢어진 옷 조각이 있었어요. ${q.w?'따뜻한':'차가운'} 색이었어요.`:'바닥에 발자국이 있어요. 따라가 보면 뭔가 나올지도 몰라요.':pk(c.b,['확실한 증거는 아직 없어요. 시체 근처의 발자국이나 옷 조각을 살펴보세요.','저도 찾고 있어요. 중앙 홀의 출입 기록기를 보면 누가 드나들었는지 나와요.']),info:1}}],
 ['callmeet',c=>/회의(를|좀)?(열|하|소집|부르)|모이자|모여봐|다모여/.test(c.s)&&!c.meet,c=>({t:c.p.meets>0?'좋아요. 중앙 홀의 탁자에서 비상 회의를 열 수 있어요.':'중앙 홀의 탁자로 가요. 아직 회의를 안 열어 본 사람이 열 수 있어요.'})],
 ['holding',c=>/(뭐|뭘|무엇|무슨).*(들고|갖고|가지고)|손에(든|뭐)/.test(c.s),c=>({t:c.b.part!=null?`${josa(PARTS[c.b.part].n,'을/를')} 들고 있어요. 고장 난 장치에 가져가는 중이에요.`:'지금은 빈손이에요. 보세요.'})],
 ['cctv',c=>/cctv|씨씨티비|시시티비|카메라|출입기록/.test(c.s),c=>({t:/출입/.test(c.s)?'중앙 홀 근처 벽에 출입 기록기가 있어요. 누가 방에 들어갔는지 옷 색으로 남아요.':'CCTV는 지하 1층 보안실에 있어요. 점으로만 보여서 누군지는 몰라요.',info:1})],
 ['ext',c=>/소화기/.test(c.s),c=>({t:'냉각 소화기는 1층에 있어요. 경비실, 제독실, 로비를 찾아보세요. 마지막에 도플갱어를 얼릴 수 있어요.',info:1})],
 ['tester',c=>/검사기|시약|검사(해|하)/.test(c.s),c=>{const x=near(onF(c.b),'test',c.b.x,c.b.z,i=>!c.G.items[i.id]);return {t:x?`점액 검사기는 ${rn(x.room)}에 있어요. 한 번밖에 못 쓰니 아껴 쓰세요.`:'점액 검사기는 지하 3층 분석실과 지하 1층 통신실에 있어요. 이 층에는 없네요.',info:1}}],
 ['flee',c=>/도망|튀어|달려|뛰어|숨(자|어|을)|피해|위험해/.test(c.s)&&!c.meet,c=>sides(c.b,c.p)?{t:'당신이 더 위험해 보이는데요.'}:{t:pk(c.b,['네! 같이 가요!','어디로요? 앞장서세요!']),run:task(c.b,()=>{c.b.ai.run=C()+8000;go(c.b,c.p.x,c.p.z,{to:c.p.sid,fol:1,left:16})})}],
 ['trustq',c=>/믿지마|조심해|조심하|방심/.test(c.s)&&c.X==null,c=>({t:pk(c.b,['네, 조심할게요. 그쪽도요.','아무도 완전히 믿지는 않아요.','알겠어요. 혼자 다니지 마세요.'])})],
 ['polite',c=>/존댓말|반말|말놔|말편하/.test(c.s),c=>({t:pk(c.b,['저는 이 말투가 편해서요. 그쪽은 편하게 말하세요.','나가면 그때 말 놓을게요.'])})],
 ['hobby',c=>/취미|특기|좋아하는(거|것|게|일)/.test(c.s),c=>({t:by(c.b,{joker:['방독면 닦기요. 요즘은 매일 해요.'],merry:['노래 듣기요! 여긴 방송도 무섭지만요.'],gruff:['살아남는 거요.'],shy:['화분 키우기요... 온실 식물이 걱정돼요.'],all:['산책이요. 햇빛 아래서 하는 산책이요.','퍼즐 맞추기요. 지금이랑 비슷하네요.']})})],
 ['parts',c=>/퓨즈|회로판|배관|부품/.test(c.s),c=>{const F=onF(c.b),k=/회로/.test(c.s)?1:/배관/.test(c.s)?2:/퓨즈/.test(c.s)?0:c.p.part==null&&left().length?ITEM[left()[0]].k:0,x=near(F,'box',c.p.x,c.p.z,i=>i.k===k);return {t:x?`${josa(PARTS[k].n,'은/는')} ${rn(x.room)}의 상자에 있어요.`:'글쎄요, 이 층에서는 못 봤어요.',info:1}}],
 ['time',c=>/몇분|시간(이|은|얼마|남|없|있)|얼마나남|몇시/.test(c.s),c=>{const s=Math.max(0,(c.G.end-C())/1000);return {t:`소각까지 ${s>90?`${Math.round(s/60)}분쯤`:`${Math.round(s)}초쯤`} 남았어요. ${s<240?'서둘러야 해요.':'아직은 괜찮아요.'}`,info:1}}],
 ['count',c=>/몇명|몇사람|누가죽|누가살|생존자|사망자|남은사람/.test(c.s),c=>{const D=c.G.roster.filter(r=>r.st==='dead').map(r=>r.name),O=c.G.roster.filter(r=>r.st==='out').map(r=>r.name);return {t:D.length||O.length?`확인된 것만 말하면,${D.length?` 죽은 사람은 ${D.join(', ')}`:''}${D.length&&O.length?'이고,':''}${O.length?` 격리된 사람은 ${O.join(', ')}`:''}. 나머지는 직접 봐야 알아요.`:'아직 확인된 사망자는 없어요. 다들 무사하면 좋겠네요.',info:1}}],
 ['sound',c=>/환풍구|천장|소리|기어(가|다|오|갔|왔|들)/.test(c.s),c=>({t:c.b.ai.noise>C()?'네, 저도 천장에서 뭔가 기어가는 소리를 들었어요.':pk(c.b,['환풍구로 다니는 건 도플갱어뿐이에요. 소리가 나면 그 밑을 피하세요.','저는 못 들었어요. 들리면 바로 말해 주세요.'])})],
 ['trouble',c=>/가스|증기|통신|방화문|갇|정전|전기|어두|깜깜|불(이|꺼)|고장|장치/.test(c.s),c=>{const x=trouble(),L=left();return {t:x?x.t:!c.G.lit?`아직 전원이 꺼져 있어요. 차단기는 ${itemRoom('br'+c.G.f)}에 있어요.`:L.length?`고장 난 장치는 ${[...new Set(L.map(itemRoom))].slice(0,4).join(', ')}에 있어요.`:'지금은 고장 난 데가 없어요.',info:1}}],
 ['next',c=>/뭐(부터|해야|하면|하지|할까)|어떻게(해|하|할)|어떡|어쩌|다음|할일|목표|어디로가야|계단|위층|출구|탈출/.test(c.s),c=>({t:next(),info:1})],
 ['story',c=>/여(기|기는|기가|긴)(뭐하는|무슨)|연구소|시설|왜갇|무슨일이있/.test(c.s),c=>({t:pk(c.b,['여기는 지하 연구 시설이에요. 실험체가 빠져나온 뒤로 문이 잠겼고, 곧 전부 소각된대요.','남의 모습을 흉내 내는 실험체가 도망쳤어요. 그게 지금 우리 사이에 있고요.']),info:1})],
 ['place',c=>/여기(가|는|)어디|몇층|무슨방|지도/.test(c.s),c=>({t:`여기는 ${FT[onF(c.b)]}이에요. 저는 ${josa(inRoom(c.b),'을/를')} 지나왔어요.`,info:1})],
 ['saw',c=>/(누구|누굴|누군가|사람|뭐|뭔가|뭘|아무).*(봤|봣|만났|보셨|못봤|마주)|본(사람|거|것|게)|목격|(누구|누구랑|누구하고)(같이)?있었/.test(c.s),c=>{const L=recent(c.b,c.p.look.ci).filter(v=>C()-v.t<90000);if(L[0])c.m.ci=L[0].ci;return {t:!L.length?pk(c.b,['아무도 못 봤어요. 여기 좀 으스스하네요.','한동안 저 혼자였어요.']):L.length===1||C()-L[1].t>45000?`${ago(L[0].t)} ${rn(L[0].r)}에서 ${josa(L[0].name,'을/를')} 봤어요.`:`${rn(L[0].r)}에서 ${josa(L[0].name,'을/를')} 봤고, ${josa(L[1].name,'은/는')} ${L[1].r===L[0].r?'그 옆에':`${rn(L[1].r)}에`} 있었어요.`,info:1}}],
 // 자기가 어디 있었는지 말하는 경우
 ['meroom',c=>c.r!=null&&!c.q&&/있었|왔|에서|갔|들렀|있어/.test(c.s),c=>place(c)],
 ['roomq',c=>c.r!=null,c=>{const L=recent(c.b,c.p.look.ci).filter(v=>v.r===c.r&&C()-v.t<60000);return {t:L.length?`${rn(c.r)}에서 ${josa(L[0].name,'을/를')} 봤어요. ${ago(L[0].t)}요.`:c.b.room===c.r?`저도 ${rn(c.r)}에 있었는데 별일 없었어요.`:`${rn(c.r)} 쪽은 제가 잘 몰라요.`,info:1}}],
 ['where',c=>/어디(에|서|있|다녀|였|갔)|어디\??$|알리바이|뭐(하고있었|했|하셨)|동선/.test(c.s),c=>({t:/있어|있니|있냐|있나/.test(c.s)&&!/있었/.test(c.s)&&!c.meet?`지금 ${josa(rn(c.b.room??-1),'이에요/예요')}. 바로 앞에 있잖아요.`:`${alibi(c.b,c.p)}`,info:1,ci:c.meet?c.b.look.ci:null,v:-.15,ask:c.meet||Math.random()<.5?null:{k:'where'},tail:' 그쪽은 어디 계셨어요?'})],
 ['doing',c=>/뭐해|뭐하|뭐함|뭐해요|어디가|어디로|무슨일|하는중|바빠/.test(c.s),c=>c.meet?{t:'회의하고 있잖아요. 누가 어디 있었는지부터 맞춰 봐요.'}:{t:doing(c.b)+'.',ask:Math.random()<.4?{k:'follow'}:null,tail:' 같이 가실래요?'}],
 ['name',c=>/이름|누구(야|세요|예요|니|냐|신가|십)|소개/.test(c.s),c=>({t:by(c.b,{shy:[`저, 저는 ${josa(c.b.look.name,'이에요/예요')}... 잘 부탁해요.`],joker:[`${josa(c.b.look.name,'이에요/예요')}. 이 시설에서 제일 잘생긴 방독면이죠.`],all:[`저는 ${josa(c.b.look.name,'이에요/예요')}. 여기 연구원이에요.`]}),plain:1})],
 // 가벼운 얘기
 ['bye',c=>/잘가|나중에봐|이따봐|바이|빠이|수고/.test(c.s),c=>({t:pk(c.b,['네, 조심하세요. 1층에서 만나요.','이따 봐요. 꼭이요.'])})],
 ['hi',c=>/^(안녕|하이|ㅎㅇ|헬로|hello|hi$|반가|저기요|저기$|여보세요|야$|어이)/.test(c.s),c=>({t:c.m.n>1?pk(c.b,[`또 만났네요, ${c.p.look.name} 님.`,'네, 아직 무사하시네요. 다행이에요.']):by(c.b,{shy:['아, 안녕하세요... 깜짝 놀랐어요.'],merry:[`안녕하세요, ${c.p.look.name} 님! 만나서 반가워요!`],gruff:['네. 무슨 일이죠?'],all:[`안녕하세요, ${c.p.look.name} 님. 별일 없으세요?`]}),ask:c.m.n>1?null:{k:'ok'}})],
 ['thx',c=>/고마|감사|땡큐|ㄱㅅ|최고|잘했|멋(지|있)|대단|착하|똑똑/.test(c.s),c=>({t:by(c.b,{joker:['월급에 반영해 주세요.'],shy:['아, 아니에요... 별것 아니에요.'],all:['별말씀을요. 서로 도와야죠.','저야말로 고마워요. 같이 살아 나가요.']}),like:1})],
 ['sorry',c=>/미안|죄송|쏘리/.test(c.s),c=>({t:pk(c.b,['괜찮아요. 다들 예민할 때잖아요.','아니에요. 신경 쓰지 마세요.']),like:1})],
 ['rude',c=>/바보|멍청|꺼져|죽어|못생|싫어|짜증|병신|시발|씨발|ㅅㅂ|ㅂㅅ|개새|미친|새끼/.test(c.s),c=>({t:by(c.b,{shy:['너, 너무해요...'],gruff:['말조심하세요.'],joker:['방독면 때문에 잘 안 들리네요.'],all:['그런 말은 좀 서운하네요. 지금은 힘을 합쳐야 해요.','화내지 마세요. 다들 무서운 건 똑같아요.']}),like:-1,sad:1})],
 ['fear',c=>/무서|무섭|떨려|겁나|소름|살고싶|죽기싫|불안/.test(c.s),c=>({t:by(c.b,{shy:['저도요... 손이 계속 떨려요. 옆에 있어도 돼요?'],gruff:['겁먹을 시간에 하나라도 고쳐요.'],merry:['괜찮아요! 둘이면 덜 무서워요!'],joker:['저는 방독면 안에서 울고 있어요. 티 안 나죠?'],all:['무섭죠. 그래도 서로 보이는 데 있으면 괜찮을 거예요.']}),sad:1})],
 ['hungry',c=>/배고|밥|먹을|간식|커피|라면|치킨|피자/.test(c.s),c=>({t:by(c.b,{joker:['지금 여기서 배부른 건 도플갱어뿐일걸요.'],merry:['나가면 제가 라면 살게요!'],all:['나가면 제일 먼저 따뜻한 밥을 먹고 싶어요.','휴게실 커피가 그리워요. 방독면을 벗을 수가 없네요.']})})],
 ['tired',c=>/졸려|피곤|힘들|지쳤|쉬고/.test(c.s),c=>({t:by(c.b,{gruff:['쉬는 건 나가서 하죠.'],all:['저도 지쳐요. 그래도 1층까지만 버텨요.','조금만 더요. 앉아 쉬면 표적이 돼요.']})})],
 ['bored',c=>/심심|지루|따분/.test(c.s),c=>({t:by(c.b,{joker:['그럼 끝말잇기 할까요? 저 먼저 할게요. 도플갱어.'],gruff:['심심하면 장치나 고쳐요.'],all:['심심할 틈이 있어요? '+hint(c),'그럼 같이 다녀요. 얘기 상대가 되어 드릴게요.']})})],
 ['joke',c=>/농담|웃겨|재밌는|재미있는|심심풀이|노래|개그/.test(c.s),c=>({t:pk(c.b,['도플갱어가 제일 싫어하는 말은? "본인 맞으세요?"','방독면을 쓰면 좋은 점이 하나 있어요. 양치를 안 해도 아무도 몰라요.','저희 부서 회식이 왜 취소됐는지 아세요? 한 명이 부장님을 삼켰거든요.','환풍구 청소 담당이 저였는데, 이제 안 할래요.'])})],
 ['weather',c=>/날씨|춥|더워|추워|비(가|와|오)|눈(이|와)온|하늘/.test(c.s),c=>({t:pk(c.b,['바깥 날씨가 어떤지도 잊었어요. 여기는 창문이 없잖아요.','하늘을 본 지 오래됐어요. 나가면 한참 올려다볼래요.','여기는 늘 서늘해요. 그래도 도플갱어는 추위를 싫어한대요.'])})],
 ['age',c=>/몇살|나이|생일|결혼|애인|여친|남친|가족|엄마|아빠/.test(c.s),c=>({t:by(c.b,{joker:['방독면 나이로는 세 살이에요.'],gruff:['그런 건 나가서 묻죠.'],all:['그 얘기는 나가서 천천히 해요. 지금은 살아남는 게 먼저예요.','바깥에 기다리는 사람이 있어요. 그래서 꼭 나가야 해요.']})})],
 ['jobq',c=>/직업|무슨일하|담당|연구(원이|하)|전공/.test(c.s),c=>({t:by(c.b,{merry:['표본 정리가 제 담당이에요. 이제 정리할 표본이 없지만요!'],neat:['기록 담당이에요. 그래서 누가 어디 있었는지는 잘 기억해요.'],all:['여기서 실험 기록을 정리했어요. 지금은 그냥 도망치는 사람이죠.','설비 점검을 맡았어요. 그래서 장치 고치는 건 좀 해요.']})})],
 ['game',c=>/게임|재밌|재미|노잼|꿀잼/.test(c.s),c=>({t:pk(c.b,['저한테는 게임이 아니라 살고 죽는 일인데요.','재미있으시다니 다행이네요. 저는 다리가 후들거려요.'])})],
 ['love',c=>/사랑|좋아해|사귀|친구/.test(c.s),c=>({t:by(c.b,{shy:['그, 그런 말은 나가서 해 주세요...'],joker:['방독면 벗은 얼굴 보고 결정하세요.'],all:['살아서 나가면 친구 해요.','고마워요. 지금은 그 말이 힘이 되네요.']}),like:1})],
 ['how',c=>/괜찮|기분|어때|잘지내|별일|다쳤/.test(c.s),c=>({t:by(c.b,{shy:['솔직히 안 괜찮아요... 그래도 얘기하니까 좀 낫네요.'],merry:['아주 멀쩡해요! 그쪽은요?'],gruff:['멀쩡해요. 할 일이나 하죠.'],all:['저는 괜찮아요. 그쪽은 다친 데 없어요?','버틸 만해요. 물어봐 줘서 고마워요.']}),ask:{k:'ok'}})],
 ['weird',c=>/수상|이상해|이상한|의심/.test(c.s),c=>({t:pk(c.b,['누가요? 아니면 이 방이요?','저도 느낌이 안 좋아요. 뭘 보셨어요?']),ask:{k:'who'}})],
 ['laugh',c=>/^[ㅋㅎ]+$|ㅋㅋ|ㅎㅎ/.test(c.s),c=>({t:pk(c.b,['웃음이 나와요? 저도 좀 웃고 싶네요.','하하, 이 와중에 웃으시네요.','웃으니까 좀 낫네요.'])})],
 ['cry',c=>/ㅠ|ㅜ/.test(c.s),c=>({t:pk(c.b,['울지 마세요. 꼭 나갈 수 있어요.','기운 내요. 제가 같이 있을게요.']),sad:1})],
 ['yes',c=>YES.test(c.s)&&c.s.length<8,c=>({t:pk(c.b,['좋아요. 그럼 계속 움직여요.','네. 서두르죠.'])})],
 ['no',c=>NO.test(c.s)&&c.s.length<8,c=>({t:pk(c.b,['그렇군요. 알겠어요.','알겠어요. 생각이 바뀌면 말해 주세요.'])})],
 ['okq',c=>c.q,c=>{const w=/^\s*([가-힣]{2,7}?)(이|가|은|는|을|를|란|이란)?\s*(뭐|무엇|뭔|알아|알고|어떤)/.exec(c.raw)?.[1];return {t:pk(c.b,[...(w?[`${w}요? 그건 저도 잘 몰라요.`]:[]),'어려운 질문이네요. 누굴 봤는지, 뭘 해야 하는지는 말해 줄 수 있어요.','그건 저도 모르겠어요. 그보다, '+hint(c),'글쎄요. 저는 본 것만 말할 수 있어요.'])}}],
 ['etc',()=>true,c=>({t:pk(c.b,['그렇군요. '+hint(c),'음, 무슨 말인지 알 것 같아요. '+hint(c),'그랬군요. 계속 말해 주세요.','듣고 있어요. 더 얘기해 주세요.','그래요? '+hint(c)])})]];
// 지금 상황에 맞는 한마디
function hint(c){const {b,p}=c,L=recent(b,p.look.ci)[0];return pk(b,[c.meet?'누가 어디 있었는지부터 맞춰 봐요.':next(),...(L&&C()-L.t<60000?[`${ago(L.t)} ${rn(L.r)}에서 ${josa(L.name,'을/를')} 봤어요.`]:[]),'혼자 다니지는 마세요.'])}
function accused(c){const {b,p,m}=c;m.acc=(m.acc||0)+1;m.accT=C();if(!c.meet&&c.G.lv>1&&!b.dop&&m.acc<4)c.fx=()=>sus(b,p.look.ci,.25);const done=bioSaid(b);
 return {t:/사람|인간/.test(c.s)?`그럼요, 사람이에요.${done?' 이 층에서 인증도 했어요.':pk(b,[' 못 믿겠으면 지켜보세요.',' 방독면을 벗을 수 없어서 답답하네요.'])}`:done?'저는 이 층에서 생체 인증을 통과했어요. 도플갱어는 못 하는 일이에요.':m.acc>2?pk(b,['자꾸 그러시니까 오히려 그쪽이 수상해요.','벌써 몇 번째예요. 저 말고 다른 사람도 봐 주세요.']):by(b,{shy:[`저, 저 아니에요! 진짜예요... ${alibi(b,p)}`],joker:['제가 도플갱어면 이렇게 말이 많겠어요?'],gruff:[`아니에요. ${alibi(b,p)}`],all:[`아니에요. ${alibi(b,p)}`,'왜 저를 의심하세요? 저는 사람이에요.']}),ci:c.meet?b.look.ci:null,v:-.4}}
function place(c){const {b,p}=c,s=b.seen[p.look.ci];(b.ai.told=b.ai.told||{})[p.look.ci]={r:c.r,t:C(),by:p.look.name};
 if(s&&C()-s.t<25000&&C()-s.t>3000&&s.r!==c.r&&ROOMS[s.r]?.x0!=null){if(c.G.lv>1&&!b.dop)c.fx=()=>sus(b,p.look.ci,.6,'lie');return {t:`어? 저는 ${ago(s.t)} ${rn(s.r)}에서 당신을 봤는데요.`}}
 const L=recent(b,p.look.ci).find(v=>v.r===c.r&&C()-v.t<60000);return L?{t:`${rn(c.r)}요? 그럼 ${josa(L.name,'을/를')} 보셨겠네요. 거기 있었거든요.`,ask:{k:'met',ci:L.ci}}:{t:pk(b,[`${rn(c.r)}에 계셨군요. 거기 별일 없었어요?`,`알겠어요. ${rn(c.r)}에 있었다는 거죠? 기억해 둘게요.`]),ask:{k:'ok'}}}
// 봇이 물어본 것에 대답했는지 보고, 맞으면 c.ans에 이어갈 말을 담는다
function answer(c){const {b,p,m,s}=c,k=m.ask.k,y=YES.test(s),n=NO.test(s);let r=null;
 if(k==='follow'||k==='bio'){if(y)r=k==='bio'?{t:'좋아요. 인증기로 갈게요. 지켜봐 주세요.',run:task(b,()=>toBio(b))}:{t:'좋아요. 그럼 제가 옆에 붙을게요.',run:task(b,()=>{if(p.alive)go(b,p.x,p.z,{to:p.sid,fol:1,left:18+rnd(32)})})};else if(n)r={t:'네, 그럼 저는 하던 일 할게요.'}}
 else if(k==='where'){if(c.r!=null)r=place(c);else if(n)r={t:'말하기 곤란하세요? 그럼 더 궁금해지는데요.'}}
 else if(k==='ok'){if(/없|괜찮|멀쩡|좋|아니|응|네|그냥/.test(s)&&s.length<14&&!c.q)r={t:pk(b,['다행이에요. 계속 조심해요.','그럼 됐어요. '+hint(c)])};else if(/있|이상|아파|다쳤|죽|힘들/.test(s)&&s.length<14&&!c.q)r={t:'무슨 일인데요? 자세히 말해 주세요.',ask:{k:'tell'}}}
 else if(k==='who'||k==='who2'){if(n||/없|글쎄/.test(s))r={t:'그렇군요. 뭔가 보이면 바로 말해 주세요.'};else if(c.X!=null&&s.length<nameOf(c.X).length+6){if(k==='who2'){m.ask=null;return false}c.s+='수상해'}}
 else if(k==='whyx'){if(c.X==null&&!/\?/.test(c.raw)&&!NO.test(s)&&!ASKSUS.test(s)&&!/^(누구|누가|뭐|왜|어디|너|안녕)(?!냐)/.test(s)){const nm=nameOf(m.ask.ci);if(c.G.lv>1&&!b.dop){const ci=m.ask.ci;c.fx=()=>sus(b,ci,/봤|봣|죽|환풍구|변신|삼/.test(s)?.6:.25,'talk')}r={t:pk(b,[`그런 일이 있었군요. ${josa(nm,'을/를')} 지켜볼게요.`,`음, 그 얘기는 회의에서 꼭 해 주세요. 저도 ${josa(nm,'을/를')} 조심할게요.`])}}else if(n)r={t:'느낌만으로는 부족해요. 본 게 있으면 말해 주세요.'}}
 else if(k==='met'){const nm=nameOf(m.ask.ci);if(y||/봤|있었/.test(s)&&!/못봤|안봤|없/.test(s))r={t:`그럼 두 분 말이 맞네요. ${josa(nm,'은/는')} 일단 괜찮겠어요.`};else if(n||/못봤|안봤|없/.test(s))r={t:`이상하네요. 저는 거기서 ${josa(nm,'을/를')} 봤거든요.`}}
 else if(k==='tell'){if(!c.q&&c.X==null)r={t:pk(b,['큰일이네요. 혼자 있지 마세요.','알려 줘서 고마워요. 다른 사람들한테도 말해야겠어요.']),sad:1}}
 if(r)m.ask=null;c.ans=r;return !!r}
/* ---------- 듣고 대답하기 ---------- */
const flat=t=>t.toLowerCase().replace(/[\s.,!~?'"“”‘’…·]/g,'');
const nameIn=(t,n)=>t.includes(flat(n));
// 물음표가 없어도 묻는 말인지 어미로 가린다
const asks=(raw,s)=>/\?/.test(raw)||/(까|니|냐|나요|가요|는데요|던가요|누구|어디|뭐|왜|언제|얼마|했어|봤어|있어|봤어요|했어요|맞아|어때|같아|같아요|인가|은가|수상해요|의심해요)$/.test(s)&&/누구|누가|어디|뭐|왜|언제|얼마|몇|어때|까$|니$|냐$|나요$|가요$|봤어요?$|했어요?$|맞아$/.test(s);
const HOW=/^(저기|야|어이|헤이|그럼|근데|그런데|혹시)?/.source;
// 불린 이름을 떼어 낸다: "노바야 에코 봤어?" → 노바에게, "에코 봤어?"
function called(L,raw){const t=raw.trim();for(const b of L){const m=new RegExp(HOW+'\\s*'+b.look.name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(야|아|님|씨|이야|양|군)?([\\s,!?~.]+|$)','i').exec(t);if(m){const rest=t.slice(m[0].length).trim(),s=flat(rest);if(!m[2]&&!m[3]?.includes(',')&&/^(못?봤|본|어디(있|갔)(어|니|지|냐|는지)|수상|의심|믿|이상|어때|도플|범인|누구|사람|인간|괜찮|착해|죽)/.test(s)&&L.length>1)continue;return {b,rest}}}return null}
export function read(G,b,p,raw,o={}){const s=flat(raw),m=memOf(b,p),R=G.roster.filter(r=>r.ci!==p.look.ci&&nameIn(s,r.name)).sort((x,y)=>s.indexOf(flat(x.name))-s.indexOf(flat(y.name)));
 let X=R[0]?.ci??null;if(X==null&&/(걔|쟤|그사람|그분|저사람|그애|그놈)/.test(s)&&m.ci!=null)X=m.ci;
 let r=null;ROOMS.forEach((q,i)=>{if(q.n&&q.n.length>1&&s.includes(flat(q.n))&&(r==null||q.f===G.f&&ROOMS[r].f!==G.f))r=i});
 return {G,b,p,m,raw,s,q:asks(raw,s),X,r,you:/(^|[^가-힣])(너|넌|네가|니가|너는|너가|당신|그쪽)/.test(raw),named:o.named,meet:!!G.meet}}
export function reply(G,b,p,raw,o={}){const c=read(G,b,p,raw,o);let k,r;for(const [n,f,g] of RULES)if(f(c)){k=n;r=g(c);break}r.k=k;r.c=c;return r}
// 대답이 끝난 뒤 기억할 한 줄: 무엇을 물었는지
const TOPIC={ask:'누가 수상한지 물어보셨잖아요.',where:'제가 어디 있었는지 물어보셨잖아요.',saw:'누구를 봤는지 물어보셨잖아요.',doing:'뭐 하냐고 물어보셨잖아요.',next:'뭘 해야 하는지 물어보셨잖아요.',follow:'같이 가자고 하셨잖아요.',accuse:'저를 의심하셨잖아요.',hi:'저한테 인사하셨잖아요.',biowho:'생체 인증 얘기를 했잖아요.',parts:'부품이 어디 있는지 물어보셨잖아요.',fear:'무섭다고 하셨잖아요.',hungry:'먹을 것 얘기를 했잖아요.',joke:'농담을 해 달라고 하셨잖아요.',rude:'저한테 심한 말을 하셨잖아요.',thx:'저를 칭찬해 주셨잖아요.',workdo:'저한테 일을 부탁하셨잖아요.',light:'불을 켜 달라고 하셨잖아요.',missing:'누가 안 보인다고 하셨잖아요.',self:'본인은 사람이라고 하셨잖아요.',love:'친구 얘기를 했잖아요.'};
const wait=(ms,f)=>setTimeout(f,ms/tempo());
// 봇이 회의에서 사람에게 먼저 물었을 때, 그 대답을 기다린다
export function waitFor(b,p,k){memOf(b,p).ask={k,t:C()};p.tk={sid:b.sid,t:C(),m:HOST.G.meet?.id}}
export function respond(G,b,p,raw,o={}){const a=b.ai,mid=G.meet?.id,r=reply(G,b,p,raw,o),m=r.c.m;let t=dress(b,r);if(o.side)r.ask=null;if(r.ask&&r.tail)t+=r.tail;m.ask=r.ask?{...r.ask,t:C()}:null;
 const no=a.rq=(a.rq||0)+1,tn=p.tn,ok=()=>HOST.G===G&&(!o.late||p.tn===tn)&&!G.result&&a.rq===no&&G.meet?.id===mid&&G.meet?.stage!=='result'&&(G.meet?b.alive&&!b.goo:free(b)&&dist(b,p)<13);
 if(!G.meet&&!G.fin){a.chat=C()+9000;a.cw=p.sid}
 const d=(o.late||0)+450+rnd(450)+Math.min(1700,t.length*36);wait((o.late||0)+260,()=>ok()&&typing(b));
 wait(d,()=>{if(!ok())return;say(b,t);m.n++;m.last=t;if(r.like)m.like+=r.like;const X=r.c.X;m.log.push({k:r.k,t:C(),q:X!=null&&X!==b.look.ci&&/^x/.test(r.k)?`${nameOf(X)} 얘기를 했잖아요.`:TOPIC[r.k]||`"${raw.slice(0,20)}"라고 하셨잖아요.`,a:t});if(m.log.length>6)m.log.shift();
  r.c.fx?.();if(G.meet){const M=G.meet;if(M.claims&&r.ci!=null&&here(r.ci)){const n=M.said=M.said||{},key=b.sid+r.ci;if(!n[key]){n[key]=1;claim(G,b,r.ci,r.v)}}}else{a.chat=Math.min(C()+6500,(a.ch0||C())+40000);r.run?.()}});
 return r}
// 사람이 말했을 때: 들은 봇 가운데 불린 봇, 얘기하던 봇, 또는 가장 잘 아는 봇이 대답한다
export function heard(p,raw){const G=HOST.G;if(p.bot||!p.alive||G.meet?.stage==='result')return;const meet=!!G.meet,F=onF(p),s=flat(raw);if(!s)return;
 let L=alive().filter(b=>b.bot&&!b.goo&&(meet||free(b)&&!(G.fin&&b.dop)&&b.stun<=C()&&onF(b)===F&&dist(b,p)<8&&(dist(b,p)<3||los(b.x,b.z,p.x,p.z)))).sort((x,y)=>dist(x,p)-dist(y,p));if(!L.length)return;
 const call=called(L,raw);p.tn=(p.tn||0)+1;p.tt=C();if(call){p.tk={sid:call.b.sid,t:C(),m:G.meet?.id};return respond(G,call.b,p,call.rest||'저기요',{named:1})}
 if(/다들|모두|여러분|누구없|아무도없/.test(s)){L.slice(0,meet?3:2).forEach((b,i)=>respond(G,b,p,raw,{late:i*1500}));return}
 const X=G.roster.find(r=>r.ci!==p.look.ci&&nameIn(s,r.name))?.ci,W=L.find(b=>b.look.ci===X),M=G.meet;
 let b=null;if(W&&(BAD.test(s)||L.length<2)&&!asks(raw,s))b=W; // 의심받은 봇이 직접 해명한다
 const O=L.filter(q=>q!==W),w=L.find(q=>q.sid===p.tk?.sid&&(meet||q.ai.cw===p.sid&&C()-p.tk.t<20000)&&p.tk.m===M?.id),st=!!w?.ai.mem?.[w.look.ci+':'+p.look.ci]?.ask;if(!b&&w&&w!==W&&(X==null||st||!asks(raw,s)||w.seen[X]))b=w;
 if(!b&&X!=null&&O.length)b=[...O].sort((x,y)=>(y.seen[X]?.t||0)-(x.seen[X]?.t||0))[0];
 if(meet&&!st&&X==null&&ASKSUS.test(s))b=[...L].sort((x,y)=>(suspect(y,p.look.ci)?.v||0)-(suspect(x,p.look.ci)?.v||0))[0];
 if(!b)b=meet?L[rnd(L.length)]:L[0];
 p.tk={sid:b.sid,t:C(),m:M?.id};if(!(b.ai.chat>C()))b.ai.ch0=C();const r=respond(G,b,p,raw,{named:b===W});
 // 가끔 옆에 있던 봇이 한마디 보탠다
 if(['ask','saw','missing','xview','xseen'].includes(r.k)&&Math.random()<.35){const q=L.find(q=>q!==b&&q.look.ci!==X);if(q)respond(G,q,p,raw,{late:2300+rnd(900),side:1})}}
/* ---------- 봇이 먼저 거는 말 ---------- */
const PAIR=[(a,b)=>[`${b.look.name} 님, 괜찮아요?`,pk(b,['네, 아직은요.','솔직히 좀 무서워요.','빨리 나가고 싶어요.'])],(a,b)=>['방금 무슨 소리 못 들었어요?',pk(b,['배관 소리 아닐까요?','못 들었어요. 천장이었어요?'])],(a,b)=>[`여기 원래 이렇게 추웠나요?`,pk(b,['전원이 나가서 그럴 거예요.','저는 식은땀이 나는데요.'])],(a,b)=>{const s=recent(a,b.look.ci)[0];return s?[`${s.name} 못 봤어요?`,saw(b,s.ci)?`${ago(b.seen[s.ci].t)} ${rn(b.seen[s.ci].r)}에서 봤어요.`:'저는 못 봤어요.']:['다들 어디 갔을까요?','흩어져서 일하고 있겠죠.']},(a,b)=>['나가면 뭐부터 할 거예요?',pk(b,['잠이요. 이틀은 잘 거예요.','창문 있는 방에 갈래요.','따뜻한 밥이요.'])]];
export function chatter(G){if(G.fin||G.meet)return;if(!G.chatAt)G.chatAt=C()+16000+rnd(12000);if(G.chatAt>C())return;G.chatAt=C()+26000+rnd(24000);
 const H=alive().filter(p=>!p.bot&&p.on&&free(p)),ok=b=>b.bot&&free(b)&&b.stun<=C()&&!(b.ai.chat>C())&&!b.ai.goal?.kill;for(const p of H.sort(()=>Math.random()-.5)){if(C()-(p.tt??-1e9)<18000)continue;const L=alive().filter(b=>ok(b)&&onF(b)===onF(p)&&dist(b,p)<6.5&&los(b.x,b.z,p.x,p.z)).sort((x,y)=>dist(x,p)-dist(y,p));if(!L.length)continue;const a=L[0],b=L.find(q=>q!==a&&dist(q,a)<5);
  if(b&&Math.random()<.5){const [x,y]=PAIR[rnd(PAIR.length)](a,b);for(const q of [a,b]){q.ai.chat=C()+5500;q.ai.cw=(q===a?b:a).sid}say(a,x);const id=G.meet?.id;wait(1300,()=>HOST.G===G&&!G.meet&&free(b)&&typing(b));wait(2500,()=>{if(HOST.G===G&&!G.meet&&free(b)&&dist(a,b)<9)say(b,y)});return}
  const m=memOf(a,p),n=p.look.name,s=suspect(a,p.look.ci),O=[[`${n} 님, 어디서 오는 길이에요?`,{k:'where'}],[`${n} 님, 별일 없었어요?`,{k:'ok'}],[doing(a)+'. 같이 가실래요?',{k:'follow'}],['혹시 수상한 사람 봤어요?',{k:'who'}]];if(s&&G.lv>1)O.push([`${n} 님, 조심하세요. ${WHY[s.why]?.(s.n)||`${josa(s.n,'이/가')} 좀 이상해요`}.`,null]);
  const [t,k]=O[rnd(O.length)];a.ai.chat=C()+9000;a.ai.ch0=C();a.ai.cw=p.sid;m.ask=k?{...k,t:C()}:null;if(s)m.ci=s.ci;say(a,t);m.last=t;return}}
// 얘기하는 동안 상대를 보고 서 있는다. 서 있어야 하면 true
export function chatting(G,b){const a=b.ai;if(!(a.chat>C())||G.fin||b.inGas||a.run>C()||a.goal?.body)return false;const p=G.P[a.cw];if(!p?.alive||onF(p)!==onF(b)||dist(p,b)>9||p.duct){a.chat=0;return false}a.gz={sid:p.sid,t:C()+900};if(a.busy>C())return false;if(a.goal?.to===p.sid&&!a.goal.kill&&dist(b,p)>3)return false;face(b,p.x,p.z);return true}
