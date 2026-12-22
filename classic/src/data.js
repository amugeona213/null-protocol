// 게임 데이터: 시스템, 직책, 클래스, 계급, 공용 함수
export const Q=new URLSearchParams(location.search);
export const SPEED=Math.max(1,+Q.get('speed')||1); // 개발용 시간 가속
export const DEV=!!Q.get('dev');
export const $=s=>document.querySelector(s);
export const $$=s=>[...document.querySelectorAll(s)];
export const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const rnd=n=>Math.floor(Math.random()*n);
export const pick=a=>a[rnd(a.length)];
export const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=rnd(i+1);[a[i],a[j]]=[a[j],a[i]]}return a};
export const rid=n=>Array.from({length:n},()=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[rnd(32)]).join('');
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const fmt=ms=>{const s=Math.max(0,Math.ceil(ms/1000));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
// 한국어 조사: josa('베타','이/가')
export const josa=(w,p)=>{const [a,b]=p.split('/');const c=String(w).charCodeAt(String(w).length-1);const has=c>=0xac00&&c<=0xd7a3?(c-0xac00)%28>0:/[lmnrLMNR136780]$/.test(w);return w+(has?a:b)};

export const SYS=[
 {n:'전력',room:0,col:'#e0a526'},{n:'보안',room:1,col:'#b5443a'},{n:'통신',room:2,col:'#4c7fb8'},
 {n:'냉각',room:3,col:'#58a9b5'},{n:'제어',room:4,col:'#7d6aa8'},{n:'생명유지',room:5,col:'#6b9a4b'}];

export const PHASES=[
 {n:'브리핑',d:'직책을 고르고 시설을 둘러보세요'},
 {n:'탐색과 거래',d:'단말기를 조사하고, 사람을 만나 정보를 모으세요'},
 {n:'시설 복구',d:'시스템 콘솔에 올바른 코드를 입력하세요'},
 {n:'최종 경쟁',d:'마지막 복구 기회. 입력 오류의 피해가 커집니다'}];

export const CLASSES={
 VERIFIER:{n:'검증관',d:'분석실에 가지 않고도 어디서나 카드를 검증할 수 있다 (60초마다)'},
 BROKER:{n:'중개상',d:'거래로 위조 카드를 받으면 절반 확률로 위화감을 느낀다'},
 JAMMER:{n:'교란병',d:'정보를 위조할 수 있는 횟수가 2회 더 많다'},
 WATCHER:{n:'감시관',d:'보안실 CCTV에서 점의 주인 이름까지 볼 수 있다'},
 SURVIVOR:{n:'생존자',d:'기습당해도 카드를 잃지 않고 빨리 일어난다'},
 SCOUT:{n:'탐색병',d:'이동 속도가 빠르다'}};

export const JOB_CATS=['기여와 협력','정보와 수집','기만과 조작','관찰과 통제','특수한 목적'];
// {P} 목표 인물, {S} 목표 시스템, {3}/{2} 인원에 맞춘 필요 수
export const JOBS=[
{id:'perfect',c:0,n:'완벽주의자',d:'올바른 코드를 가장 많이 입력하라.'},
{id:'devote',c:0,n:'헌신자',d:'다른 사람에게 정보를 3번 이상 건네라.'},
{id:'architect',c:0,n:'설계자',d:'서로 다른 시스템 3곳에 올바른 코드를 입력하라.'},
{id:'helper',c:0,n:'조력자',d:'내가 준 정보로 {2}명이 코드를 올바르게 입력하게 하라.'},
{id:'pioneer',c:0,n:'개척자',d:'아무도 손대지 않은 시스템에 첫 번째로 올바른 코드를 입력하라.'},
{id:'mediator',c:0,n:'중재자',d:'나와 정보를 주고받은 두 사람이 서로 처음으로 거래하게 만들어라.'},
{id:'guardian',c:0,n:'수호자',need:'s',d:'{S} 카드를 끝까지 1장 이상 지니고, {S} 시스템이 복구되게 하라.'},
{id:'vanguard',c:0,n:'선구자',d:'시설 복구 단계 전에 한 시스템의 모든 칸 정보를 모아라.'},
{id:'collector',c:1,n:'수집가',need:'s',d:'{S} 카드를 가장 많이 손에 넣어라. (2장 이상)'},
{id:'recorder',c:1,n:'기록자',d:'서로 다른 {3}명에게서 정보를 받아라.'},
{id:'analyst',c:1,n:'분석가',d:'검증으로 거짓 카드를 2장 찾아내라.'},
{id:'decoder',c:1,n:'해독자',d:'암호 카드를 2장 해독하고, 해독한 카드로 코드를 올바르게 입력하라.'},
{id:'seeker',c:1,n:'탐색자',d:'단말기에서 정보를 4장 찾아라.'},
{id:'appraiser',c:1,n:'감정사',d:'다른 사람에게 받은 카드를 3장 검증하라.'},
{id:'courier',c:1,n:'전달자',d:'서로 다른 {3}명에게 정보를 건네라.'},
{id:'monopolist',c:1,n:'독점자',need:'s',d:'게임이 끝날 때 {S} 카드를 가장 많이 가지고 있어라.'},
{id:'manipulator',c:2,n:'조작자',d:'내가 위조한 카드를 다른 사람이 퍼뜨리거나 콘솔에 입력하게 하라.'},
{id:'traitor',c:2,n:'배신자',d:'거래 상대에게 위조 카드를 2번 넘겨라.'},
{id:'agitator',c:2,n:'선동가',d:'상대가 가진 정보와 다른 값을 2번 건네 판단을 흔들어라.'},
{id:'forger',c:2,n:'위조자',d:'내가 위조한 카드가 콘솔에 2번 입력되게 하라.'},
{id:'deceiver',c:2,n:'기만자',d:'내 위조 카드를 검증 없이 지니고 있는 사람을 {2}명 만들어라.'},
{id:'double',c:2,n:'이중첩자',d:'같은 칸에 대해 두 사람에게 서로 다른 값을 건네라.'},
{id:'swindler',c:2,n:'협잡꾼',d:'거짓 카드를 주고 진짜 카드를 받는 거래를 2번 하라.'},
{id:'demagogue',c:2,n:'선동꾼',d:'내가 준 카드를 다른 사람들이 콘솔에 3번 입력하게 하라.'},
{id:'observer',c:3,n:'관찰자',d:'올바른 입력은 1번 이하로 하고, CCTV·검증·기록 조회를 합쳐 4번 하라.'},
{id:'watcher',c:3,n:'감시자',need:'p',d:'{P} 근처에 머물며 총 60초 동안 지켜보라.'},
{id:'judge',c:3,n:'심판자',d:'회의에서 위조나 기습을 저지른 사람에게 투표하라.'},
{id:'broker',c:3,n:'중개인',d:'서로 다른 {3}명과 거래하라.'},
{id:'conductor',c:3,n:'지휘자',d:'제어실 상황판에 복구 순서를 올리고, 처음 복구된 두 시스템이 그 순서와 같게 하라.'},
{id:'prophet',c:3,n:'예언자',d:'다른 사람의 다음 행동을 2번 맞혀라.'},
{id:'tracker',c:3,n:'추적자',d:'기록실에서 카드의 이동 경로를 3번 추적하라.'},
{id:'bystander',c:3,n:'방관자',d:'거래도 올바른 입력도 하지 않은 채, 남들의 힘으로 복구가 끝나게 하라.'},
{id:'opportunist',c:4,n:'기회주의자',d:'다른 사람에게 받은 카드로 코드를 2번 올바르게 입력하라.'},
{id:'survivalist',c:4,n:'생존주의자',d:'처음 받은 핵심 카드 2장을 끝까지 지켜라.'},
{id:'ambitious',c:4,n:'야심가',need:'s',d:'{S} 콘솔에 올바른 코드를 가장 많이 입력하라.'},
{id:'liquidator',c:4,n:'청산자',need:'p',d:'{P}와(과) 거래한 다음 관계를 끊어라.'},
{id:'buffer',c:4,n:'완충자',need:'s',d:'{S} 시스템이 입력 오류 없이 복구되게 하라.'},
{id:'gambler',c:4,n:'도박사',d:'검증하지 않은 카드로 코드를 3번 올바르게 입력하라.'},
{id:'hermit',c:4,n:'은둔자',d:'정보를 건네거나 거래하는 일은 1번 이하로 하고, 올바른 코드를 1번 이상 입력하라.'},
{id:'returner',c:4,n:'생환자',d:'핵심 카드를 최종 경쟁 단계에서 올바르게 입력하라.'}];
export const JOB=Object.fromEntries(JOBS.map(j=>[j.id,j]));

export const RANKS=[{n:'ROOKIE',k:'신입 요원',xp:0},{n:'OBSERVER',k:'관찰자',xp:120},{n:'OPERATOR',k:'작전 요원',xp:350},{n:'STRATEGIST',k:'전략가',xp:800},{n:'ARCHITECT',k:'설계자',xp:1600}];
export const rankOf=xp=>{let r=0;RANKS.forEach((x,i)=>{if(xp>=x.xp)r=i});return r};
export const ACT_TYPES={send:'정보 건네기',trade:'거래',submit:'코드 입력',verify:'카드 검증',search:'단말기 조사'};
export const BOT_NAMES=['에코','노바','케스트','오라클','세이블','헤일로','리프트','제니스','모스','사이퍼','오닉스','링스','드리프트','펄스','퀼','레이븐','스펙터','탈론','벡스','아이리스'];
export const COLORS=['#d9483b','#3f7fd1','#e8b23a','#4fa35a','#9a62c4','#e57fa3','#48b8b0','#e2803a','#8f9aa3','#7a5539','#b7d04a','#2d4f8f','#f0e2c0','#a3324f','#5e6b2d','#7fc3ea','#c79bd8','#30343a','#f2a08c','#1f7a6b'];
export const GLYPHS=['▲','●','■','◆','✚','★','⬢','▼','✖','☾'];
export const QUICK=['따라와요','여기 수상해요','정보 교환할래요?','저 사람 조심해요','전 아니에요','도와주세요!'];
