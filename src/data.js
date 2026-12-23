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
// 방 코드를 너그럽게 받는다: 소문자, 띄어쓰기, 줄표, 초대 링크 통째로, 한글 자판으로 친 것까지
const KEY='r R rt s sw sg e E f fr fa fq ft fx fv fg a q Q qt t T d w W c z x v g k o i O j p u P h hk ho hl y n nj np nl b m ml l'.split(' '),CHO='r R s e E f a q Q t T d w W c z x v g'.split(' '),JONG=['',...'r R rt s sw sg e f fr fa fq ft fx fv fg a q qt t T d w c z x v g'.split(' ')];
export const codeOf=v=>{v=String(v||'').normalize('NFC');const m=/[?&]room=([^&#\s]+)/i.exec(v);return (m?m[1]:v).replace(/[ㄱ-ㅣ]/g,c=>KEY[c.charCodeAt(0)-0x3131]).replace(/[가-힣]/g,c=>{const n=c.charCodeAt(0)-0xac00;return CHO[n/588|0]+KEY[30+(n%588/28|0)]+JONG[n%28]}).replace(/[^a-z0-9]/gi,'').toUpperCase().slice(0,8)};
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const fmt=ms=>{const s=Math.max(0,Math.ceil(ms/1000));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
// 한국어 조사: josa('베타','이/가')
export const josa=(w,p)=>{const [a,b]=p.split('/');const c=String(w).charCodeAt(String(w).length-1);const has=c>=0xac00&&c<=0xd7a3?(c-0xac00)%28>0:/[lmnrLMNR136780]$/.test(w);return w+(has?a:b)};

// 이야기
export const INTRO=['지하 5층 연구시설 NULL. 이곳에서는 검은 점액질의 존재를 연구했다.','연구원들은 그것을 "도플갱어"라고 불렀다. 삼킨 사람의 모습을 그대로 흉내 냈기 때문이다.','오늘, 빨간 불빛이 번쩍이고 비상경보가 울렸다. 실험체가 탈출했다.','출입구는 모두 봉쇄되었다. 시설을 고치며 1층까지 올라가야 한다.','그리고 우리 중 누군가는, 이미 사람이 아니다.'];
export const LOGS={
 log0:['연구 기록 17','실험체는 사람을 삼키면 겉모습과 이름까지 똑같이 흉내 낸다. 그때 원래 쓰던 모습은 사라지지만, 언제든 되돌아올 수 있다. 누군가 보이지 않는다면, 그 사람이 당했거나 그 사람이 실험체였거나 둘 중 하나다.'],
 log1:['누군가의 일기','어제 동료가 사라졌다. 바닥에 검은 점액이 남아 있었다. 그런데 점액이 한 줄로 이어져 있었다. 따라가 보니 휴게실이었고, 모두가 웃으며 커피를 마시고 있었다.'],
 log2:['폐기 보고서','실험체는 생체 인증을 통과하지 못한다. 그래서 스스로는 이 시설을 나갈 수 없다. 만약 탈출한다면, 우리를 이용할 것이다. 낮은 온도에는 약하다. 1층에 냉각 소화기를 두었다.']};

export const RANKS=[{n:'ROOKIE',k:'신입 요원',xp:0},{n:'OBSERVER',k:'관찰자',xp:120},{n:'OPERATOR',k:'작전 요원',xp:350},{n:'SPECIALIST',k:'전문 요원',xp:800},{n:'SURVIVOR',k:'생환자',xp:1600}];
export const rankOf=xp=>{let r=0;RANKS.forEach((x,i)=>{if(xp>=x.xp)r=i});return r};
export const BOT_NAMES=['에코','노바','케스트','오라클','세이블','헤일로','리프트','제니스','모스','사이퍼','오닉스','링스','드리프트','펄스','퀼','레이븐','스펙터','탈론','벡스','아이리스'];
export const COLORS=['#d9483b','#3f7fd1','#e8b23a','#4fa35a','#9a62c4','#e57fa3','#48b8b0','#e2803a','#8f9aa3','#7a5539','#b7d04a','#2d4f8f','#f0e2c0','#a3324f','#5e6b2d','#7fc3ea','#c79bd8','#30343a','#f2a08c','#1f7a6b'];
export const GLYPHS=['▲','●','■','◆','✚','★','⬢','▼','✖','☾'];
export const QUICK=['누구 봤어요?','지금 뭐 해요?','누가 수상해요?','어디 있었어요?','같이 가요','누가 안 보여요','전 사람이에요','도와주세요!'];
