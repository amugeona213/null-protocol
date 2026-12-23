# 배경 음악: 실제로 녹음한 악기 소리(VSCO 2 Community Edition, CC0)를 악보대로 연주시켜 만든다.
#   git clone https://github.com/sgossner/VSCO-2-CE.git  ->  python3 compose.py <VSCO 폴더> <나갈 폴더> [곡...]
# calm, tense, danger는 길이와 박자, 화음이 같아서 게임이 겹쳐 틀 수 있다. 모든 곡은 끝과 처음이 이어지게 원형으로 섞는다.
import sys,os,re,glob,subprocess,warnings;warnings.filterwarnings('ignore')
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter,sosfilt,sosfiltfilt,resample_poly
SR=44100;V,OUT=sys.argv[1:3];ONLY=sys.argv[3:]
rng=np.random.default_rng(20261)
NOTE={'C':0,'C#':1,'D':2,'D#':3,'E':4,'F':5,'F#':6,'G':7,'G#':8,'A':9,'A#':10,'B':11}
FL={'Db':'C#','Eb':'D#','Gb':'F#','Ab':'G#','Bb':'A#'}
def m(n): # 'D3' -> 50
    k,o=re.match(r'([A-G][#b]?)(-?\d)',n).groups();return NOTE[FL.get(k,k)]+12*(int(o)+1)
def load(p):
    sr,x=wavfile.read(p);x=x.astype(np.float32)/(2147483648. if x.dtype==np.int32 else 32768.)
    if x.ndim==1:x=np.stack([x,x],1)
    if sr!=SR:x=resample_poly(x,SR,sr,axis=0).astype(np.float32)
    e=np.abs(x).max(1);t=np.argmax(e>e.max()*.03);return x[max(0,t-int(.004*SR)):]
class Inst:
    # pat: 음이름을 잡는 정규식. up: 이름에 적힌 옥타브를 실제 음높이로 고치는 값
    def __init__(s,folder,pat,up=1,trim=None):
        s.S={};s.C={}
        for p in sorted(glob.glob(os.path.join(V,folder,'*.wav'))):
            q=re.search(pat,os.path.basename(p))
            if q:s.S.setdefault(m(q.group(1))+12*up,[]).append(p)
        assert s.S,folder
    def get(s,n,rr=0):
        k=min(s.S,key=lambda a:(abs(a-n),a));L=s.S[k];p=L[rr%len(L)];c=(p,n)
        if c not in s.C:
            x=load(p);r=2**((n-k)/12);t=np.arange(0,len(x)-2,r);i=t.astype(int);f=(t-i)[:,None].astype(np.float32);y=x[i]*(1-f)+x[i+1]*f
            s.C[c]=y/(np.sqrt((y[:SR]**2).mean())*6+1e-6) # 악기마다 다른 녹음 크기를 맞춘다
        return s.C[c]
class Hit(Inst):
    def __init__(s,pats):s.F=[p for q in pats for p in sorted(glob.glob(os.path.join(V,q)))];s.C={};assert s.F,pats
    def get(s,n,rr=0):
        p=s.F[rr%len(s.F)]
        if (p,n) not in s.C:
            x=load(p);r=2**(n/12);t=np.arange(0,len(x)-2,r);i=t.astype(int);y=x[i];s.C[(p,n)]=y/(np.abs(y).max()+1e-6)*.8
        return s.C[(p,n)]
def filt(x,lo=None,hi=None):
    if lo:x=sosfilt(butter(2,lo,'high',fs=SR,output='sos'),x,axis=0)
    if hi:x=sosfilt(butter(2,hi,'low',fs=SR,output='sos'),x,axis=0)
    return x
def ir(sec=3.6,pre=.022):
    n=int(sec*SR);t=np.arange(n)/SR;o=np.zeros((n,2))
    for lo,hi,d in [(60,250,1.15),(250,900,1.),(900,2800,.72),(2800,8000,.38)]:
        o+=filt(rng.normal(size=(n,2)),lo,hi)*np.exp(-6.9*t/(sec*d))[:,None]
    o*=np.minimum(1,t/.02)[:,None];o=np.concatenate([np.zeros((int(pre*SR),2)),o]);return o/np.sqrt((o**2).sum(0).mean())
IR=ir()
class Mix:
    def __init__(s,bpm,bars,beats=4):s.b=60/bpm;s.n=int(round(bars*beats*s.b*SR));s.dry=np.zeros((s.n,2));s.wet=np.zeros((s.n,2));s.bpb=beats
    def add(s,x,beat,g,pan=0,wet=.35,jit=.008):
        i=int(round((beat*s.b+(rng.normal()*jit if jit else 0))*SR));th=(pan+1)*np.pi/4;w=np.array([np.cos(th),np.sin(th)])*1.414
        y=x*w*g;idx=(i+np.arange(len(y)))%s.n;np.add.at(s.dry,idx,y*(1-wet*.55));np.add.at(s.wet,idx,y*wet)
    # 길게 끄는 음: 필요하면 활을 바꿔 잇듯이 녹음을 겹쳐 이어 붙인다. sw: 가운데가 부푸는 정도
    def sus(s,I,n,beat,beats,g,pan=0,wet=.45,att=.35,rel=.9,sw=.25,rr=0,vib=1):
        L=int((beats*s.b+rel)*SR);x=I.get(n,rr);cut=int(.12*SR);body=x[cut:]if len(x)>SR*1.5 else x
        e=np.abs(body).max(1);good=np.nonzero(e>e.max()*.22)[0];body=body[:good[-1]if len(good) else len(body)]
        o=np.zeros((L,2));p=0;xf=int(min(.7*SR,len(body)*.3));f=np.sin(np.linspace(0,np.pi/2,xf))[:,None]
        while p<L:
            y=body.copy();
            if p>0:y[:xf]*=f
            y[-xf:]*=f[::-1];k=min(len(y),L-p);o[p:p+k]+=y[:k];p+=len(body)-xf
        t=np.arange(L)/SR;T=L/SR;en=np.minimum(1,t/att)*np.clip((T-t)/rel,0,1)**1.4*(1-sw+sw*np.sin(np.pi*np.clip(t/T,0,1))*1.6);s.add(o*en[:,None],beat,g,pan,wet,.015)
    def dark(s,I,hi): # 배음을 눌러 어둡고 부드럽게 만든 같은 악기
        J=Inst.__new__(Inst);J.S=I.S;J.C={};G=I.get
        def get(n,rr=0):
            if (n,rr) not in J.C:J.C[(n,rr)]=filt(filt(G(n,rr),None,hi),None,hi*1.6)
            return J.C[(n,rr)]
        J.get=get;return J
    def hit(s,I,n,beat,g,pan=0,wet=.3,cut=None,rr=None,jit=.006):
        x=I.get(n,int(rng.integers(4)) if rr is None else rr)
        if cut:
            k=int(cut*SR);x=x[:k].copy();r=min(k//2,int(.12*SR));x[-r:]*=np.linspace(1,0,min(r,len(x)))[-r:,None]
        s.add(x,beat,g*(1+rng.normal()*.07),pan,wet,jit)
    def swell(s,I,beat,g,rr=0,pan=0,wet=.5): # 녹음의 끝이 beat에 오게 한다
        x=I.get(0,rr);k=int(np.argmax(np.convolve(np.abs(x).max(1),np.ones(2000)/2000,'same')));s.add(x,beat-k/SR/s.b,g,pan,wet,0)
    def out(s,rev=1.,lo=32,tail=0):
        N=s.n;h=np.zeros((N,2));
        for i in range(0,len(IR),N):h[:len(IR[i:i+N])]+=IR[i:i+N]
        w=np.fft.irfft(np.fft.rfft(s.wet,axis=0)*np.fft.rfft(h,axis=0),N,axis=0)
        x=s.dry+w*.55*rev;y=np.concatenate([x,x,x]);y=filt(y,lo)[N:2*N];return y # 거르개도 이어지게 세 번 돌려 가운데를 쓴다
# ---------- 악기 ----------
B=dict(
 bass=lambda:Inst('Strings/Solo Contrabass/SusVib',r'Vib_([A-G]#?\d)_v1'),bpz=lambda:Inst('Strings/Solo Contrabass/Pizz',r'Pizz_([A-G]#?\d)_v1'),bsp=lambda:Inst('Strings/Solo Contrabass/Spic',r'_([A-G]#?\d)_v'),btr=lambda:Inst('Strings/Solo Contrabass/Trem',r'_([A-G]#?\d)_v'),
 vc=lambda:Inst('Strings/Cello Section/susvib',r'_([A-G]#?\d)_v1'),vct=lambda:Inst('Strings/Cello Section/trem',r'_([A-G]#?\d)_v1'),vcT=lambda:Inst('Strings/Cello Section/trem',r'_([A-G]#?\d)_v2'),vcs=lambda:Inst('Strings/Cello Section/spic',r'_([A-G]#?\d)_v2'),vcq=lambda:Inst('Strings/Cello Section/spic',r'_([A-G]#?\d)_v1'),vcp=lambda:Inst('Strings/Cello Section/pizzT',r'_([A-G]#?\d)_v1'),
 va=lambda:Inst('Strings/Viola Section/susvib',r'_([A-G]#?\d)_v1'),vat=lambda:Inst('Strings/Viola Section/trem',r'_([A-G]#?\d)_v1'),vas=lambda:Inst('Strings/Viola Section/spic',r'_([A-G]#?\d)_v2'),
 vn=lambda:Inst('Strings/Violin Section/susVib',r'_([A-G]#?\d)_v1'),vnt=lambda:Inst('Strings/Violin Section/Trem',r'_([A-G]#?\d)_v1'),vnT=lambda:Inst('Strings/Violin Section/Trem',r'_([A-G]#?\d)_v2'),vns=lambda:Inst('Strings/Violin Section/Spic',r'_([A-G]#?\d)_v2'),
 hp=lambda:Inst('Strings/Harp',r'_([A-G]#?\d)_',0),hn=lambda:Inst('Brass/F Horn/sus',r'_([A-G]#?\d)_v1'),HN=lambda:Inst('Brass/F Horn/sus',r'_([A-G]#?\d)_v3'),tb=lambda:Inst('Brass/Tuba/sus',r'_([A-G]#?\d)_v1'),TB=lambda:Inst('Brass/Tuba/sus',r'_([A-G]#?\d)_v3'),tn=lambda:Inst('Brass/Tenor Trombone/sus',r'_([A-G]#?\d)_v1'),TN=lambda:Inst('Brass/Tenor Trombone/sus',r'_([A-G]#?\d)_v3'),TS=lambda:Inst('Brass/Tenor Trombone/stac',r'_([A-G]#?\d)_v[23]'),US=lambda:Inst('Brass/Tuba/stac',r'_([A-G]#?\d)_v[23]'),
 bsn=lambda:Inst('Woodwinds/Bassoon/sus',r'_([A-G]#?\d)_v1'),
 bd=lambda:Hit(['Percussion/BDrumNewhit_v2*','Percussion/BDrumNewhit_v3*']),BD=lambda:Hit(['Percussion/BDrumNewhit_v5*','Percussion/BDrumNewhit_v6*']),rub=lambda:Hit(['Percussion/bassdrum_rub*']),gong=lambda:Hit(['Percussion/gongHit_p.wav','Percussion/gongHit_mf.wav','Percussion/gongHit_f.wav']),scr=lambda:Hit(['Percussion/gongscrape*']),bow=lambda:Hit(['Percussion/susCymb1-bow*']),cr=lambda:Hit(['Percussion/susCymb1-cresc-Long*','Percussion/susCymb1-cresc-Median*','Percussion/susCymb1-cresc-Short*']),cy=lambda:Hit(['Percussion/cymbal-crash1_mf*','Percussion/cymbal-crash1_ff*']),clv=lambda:Hit(['Percussion/Claves1_Hit_v1*']),lg=lambda:Hit(['Percussion/LogDrumLo_MedM_v2*']),lgh=lambda:Hit(['Percussion/LogDrumHi_MedM_v1*','Percussion/LogDrumHi_MedM_v2*']),sr=lambda:Hit(['Percussion/Snare2-rollNS_v3*','Percussion/Snare2-rollNS_v5*']),al=lambda:Hit(['Percussion/alien1_pp*','Percussion/alien2*','Percussion/alien3*']))
def piano():
    I=Inst.__new__(Inst);I.S={};I.C={}
    for p in glob.glob(V+'/Keys/Upright Piano/Player_dyn1_rr1_*.wav'):I.S[21+2*int(p[-7:-4])]=[p] # 번호 하나가 두 반음이다
    return I
def timp():
    # 팀파니는 이름에 음이 없어, 울림의 배음(1 : 1.5 : 2)에서 잰 음높이를 적어 둔다
    I=Inst.__new__(Inst);I.S={};I.C={}
    for k,n in enumerate([41.4,46.8,49.5,52.4,54.6]):I.S[n]=sorted(glob.glob(V+f'/Percussion/Timpani/Timpani{k+1}_v3_*.wav')) or sorted(glob.glob(V+f'/Percussion/Timpani/Timpani{k+1}_Hit_v3_*.wav'))
    return I
_c={}
def I(k):
    if k not in _c:_c[k]=piano() if k=='pn' else timp() if k=='tp' else B[k]()
    return _c[k]
# ---------- 공통 화음 (라단조, 두 마디씩 여덟 화음) ----------
CH=[('D','D2 A2 D3 F3 A3'),('Dm9','D2 A2 E3 F3 A3'),('Bb','D2 Bb2 D3 F3 A3'),('Gm','D2 Bb2 D3 G3 Bb3'),('D','D2 A2 D3 F3 A3'),('Eb','D2 Bb2 Eb3 G3 Bb3'),('Gm6','D2 Bb2 E3 G3 Bb3'),('A','D2 A2 C#3 E3 G3')]
CH=[[m(n) for n in c.split()] for _,c in CH]
def calm():
    M=Mix(60,16);VA=M.dark(I('va'),520);VC=M.dark(I('vc'),620)
    for i,c in enumerate(CH):
        t=i*8;M.sus(I('bass'),c[0],t,8,.26,.15,.3,att=1.4,rel=1.8);M.sus(I('bass'),c[0]-12+(0 if c[0]-12>=m('E1') else 12),t,8,.12,-.1,.3,att=2,rel=2)
        M.sus(VC,c[1],t+.05,8,.17,.35,.5,att=1.6,rel=2);M.sus(VA,c[2],t+.1,8,.15,.1,.55,att=1.8,rel=2);M.sus(VA,c[3],t+.1,8,.13,-.05,.55,att=2,rel=2.2)
        if i%2:M.sus(I('vn'),c[4]+12,t+2,6,.07,-.4,.7,att=2.2,rel=2.4,sw=.6)
    # 멀리서 들리는 피아노: 대답 없는 물음 같은 가락
    for t,n,g in [(0,'A4',.3),(1.5,'D5',.34),(3,'C5',.26),(4,'A4',.3),(8,'E4',.22),(9.5,'F4',.27),(11,'A4',.3),(16,'D5',.33),(17.5,'F5',.36),(19,'E5',.28),(20,'D5',.3),(22,'Bb4',.24),(24,'G4',.24),(26,'Bb4',.27),(28,'A4',.3),(32,'A4',.3),(33.5,'D5',.34),(35,'E5',.3),(36,'F5',.36),(40,'Eb5',.33),(41.5,'D5',.28),(43,'Bb4',.27),(44,'G4',.25),(48,'E5',.3),(49.5,'D5',.28),(51,'C#5',.3),(52,'Bb4',.24),(56,'A4',.3),(57.5,'G4',.24),(59,'E4',.24),(60,'C#4',.28)]:
        M.hit(I('pn'),m(n),t,g*.95,-.12,.75,jit=.02)
    for t,n in [(0,'D2'),(16,'Bb1'),(32,'D2'),(40,'Eb2'),(48,'G1'),(56,'A1')]:M.hit(I('pn'),m(n),t,.34,.1,.7);M.hit(I('hp'),m(n)+12,t+.03,.12,.45,.7)
    for t,n in [(12,'D6'),(29,'A5'),(45,'G5'),(61.5,'E6')]:M.hit(I('hp'),m(n),t,.09,.5,.85)
    M.add(I('bow').get(0,0),20,.08,.5,.8);M.add(I('bow').get(-3,2),50,.08,-.5,.8);M.hit(I('gong'),-2,0,.07,0,.7,rr=0)
    return M.out()
def tense():
    M=Mix(60,16)
    for i,c in enumerate(CH):
        t=i*8;g=[.7,.75,.85,.9,.8,1,1,1.1][i]
        M.sus(I('vct'),c[0]+12,t,8,.15*g,.4,.4,att=1.2,rel=1.2,sw=.5);M.sus(I('vat'),c[2]+12,t,8,.11*g,.05,.45,att=1.6,rel=1.4,sw=.6);M.sus(I('vnt'),c[3]+12,t+4,4,.09*g,-.35,.5,att=1.6,rel=.9,sw=.5)
        if i in(2,5,6):M.sus(I('vnt'),c[3]+13,t+5,3,.05*g,-.5,.6,att=1.5,rel=.5) # 반음 부딪힘
        for b in range(8): # 심장 소리 같은 큰북, 걸어오는 듯한 베이스
            if b%2==0:M.hit(I('bd'),-3,t+b,.34*g,0,.25,rr=b//2);M.hit(I('bd'),-3,t+b+.38,.2*g,0,.25,rr=b//2+1)
            if b in(0,3,4,7):M.hit(I('bpz'),c[0]-12+(12 if c[0]-12<m('E1') else 0)+(1 if b==7 else 0),t+b+(.5 if b%4==3 else 0),.32*g,.15,.35)
        if i%2:M.sus(I('hn'),c[1]+12,t+4,4,.055*g,-.3,.75,att=1.2,rel=1.2,sw=.7)
        for b in(1,3,5,6.5):M.hit(I('vcq'),c[0]+12+(1 if b==5 else 0),t+b,.12*g,.35,.4,cut=.5)
    for t,k in [(14,0),(30,1),(46,2),(62,3)]:M.add(I('rub').get(-2,k),t,.16,0,.6)
    M.swell(I('cr'),32,.09,0,.4);M.swell(I('cr'),64,.1,1,-.4)
    return M.out()
def danger():
    M=Mix(60,16);P=[0,0,3,0,6,0,3,1] # 한 박에 네 번 긁는 낮은 현
    for i,c in enumerate(CH):
        t=i*8;r=m('D2') if i not in(5,7) else c[0]
        for b in range(8):
            for q in range(4):
                k=(b*4+q)%8;n=r+12+P[k];a=1.2 if q==0 else .72 if q%2 else .9;M.hit(I('vcs'),n,t+b+q/4,.25*a,.35,.28,cut=.24)
                if q%2==0 or i>=4:M.hit(I('vas'),n+12,t+b+q/4,.13*a,-.05,.3,cut=.2)
                if i in(3,6,7):M.hit(I('vns'),n+24,t+b+q/4,.085*a,-.4,.35,cut=.18)
            M.hit(I('bsp'),r,t+b,.28,.15,.25,cut=.35);
            if b%2==0:M.hit(I('BD'),-1,t+b,.42,0,.25)
            if b in(3,7):M.hit(I('BD'),0,t+b+.5,.28,0,.25);M.hit(I('BD'),0,t+b+.75,.34,0,.25)
        M.hit(I('tp'),m('D3') if i%2==0 else m('A2'),t,.42,.2,.45);M.hit(I('tp'),m('A2'),t+7.5,.3,.2,.45)
        M.sus(I('TB'),c[0]+(0 if c[0]>=m('D2') else 12),t,3,.12,.3,.5,att=.12,rel=1,sw=.1);M.sus(I('TN'),c[1]+12,t,3,.085,.1,.5,att=.15,rel=1,sw=.1);M.sus(I('HN'),c[3]+(1 if i in(2,6) else 0),t+4,4,.08,-.3,.6,att=.8,rel=.8,sw=.7)
        if i%2:M.swell(I('cr'),t+8,.15,i//2,(-1)**(i//2)*.4)
        if i%4==0:M.hit(I('cy'),0,t,.13,.3,.5,rr=i//4)
    return M.out()
def meet(): # 회의: 똑딱거리는 의심
    M=Mix(90,12);R=['D2','D2','Bb1','Bb1','G1','G1','Eb2','Eb2','D2','F2','E2','A1'];T='D4 F4 A4 G#4 A4 F4 E4 F4'.split()
    for b,r in enumerate(R):
        t=b*4;r=m(r);up=r+12
        for q,n,g in [(0,r,.42),(1.5,r+12,.26),(2,r+7,.3),(3,r+12,.24),(3.5,r+6 if b%2 else r+3,.22)]:M.hit(I('bpz'),n,t+q,g,.15,.35)
        for q in range(8):M.hit(I('clv'),-5 if q%4 else -7,t+q/2,.045 if q%2 else .085,.5 if q%2 else -.5,.45)
        for q in(1,3):M.hit(I('lg'),-4,t+q,.13,-.3,.4)
        for q,n in enumerate(T):
            if (b*8+q*3)%5<3:M.hit(I('hp'),m(n)+(1 if r==m('Eb2') and n in('A4','E4') else 0),t+q/2,.17 if q%4 else .24,.4,.55)
        for q in(.5,2.5):M.hit(I('vcp'),up+3,t+q,.2,.35,.4);M.hit(I('vcp'),up+7,t+q,.17,.35,.4)
        if b%2==0:M.sus(I('vnt'),m('A4') if b not in(6,) else m('Bb4'),t,8,.05,-.35,.6,att=2,rel=1.5,sw=.6);M.sus(I('bsn'),up,t,7,.08,-.15,.5,att=.6,rel=1,sw=.4);M.sus(I('vat'),m('D4') if b!=6 else m('Eb4'),t,8,.055,0,.6,att=2,rel=1.5)
        if b in(3,7,11):M.hit(I('bd'),-2,t+3,.3,0,.4);M.hit(I('pn'),m('D2') if b!=7 else m('Eb2'),t+3,.2,0,.7)
    return M.out()
def chase(): # 마지막 추격
    M=Mix(150,20);RT=['D2']*4+['F2']*2+['E2']*2+['D2']*4+['Bb1']*2+['A1']*2+['D2','Eb2','F2','G#2'];P=[0,12,0,7,0,12,3,2]
    for b,r in enumerate(RT):
        t=b*4;r=m(r);hot=b>=8
        for q in range(8):
            a=1.25 if q%4==0 else .85;n=r+P[q];M.hit(I('vcs'),n+12,t+q/2,.3*a,.35,.22,cut=.2);M.hit(I('bsp'),r+(0 if r>=m('E1') else 12),t+q/2,.22*a,.15,.2,cut=.2);M.hit(I('vas'),n+24 if n+24<m('D5') else n+12,t+q/2,.2*a,-.05,.25,cut=.18)
            if hot:M.hit(I('vns'),n+24+(12 if q%4==3 else 0),t+q/2,.13*a,-.4,.28,cut=.16);M.hit(I('vns'),n+24,t+q/2+.25,.075,-.4,.28,cut=.12)
        for q,g in [(0,.55),(1.5,.38),(2.5,.45)]+([(3.5,.4)] if b%2 else []):M.hit(I('BD'),1,t+q,g,0,.2)
        for q in(1,3):M.hit(I('lgh'),-7,t+q,.16,.4,.35);M.hit(I('tp'),m('A2') if q==1 else m('D3'),t+q,.32,.2,.35)
        if b%2==0:
            for q in(0,.5,3):M.hit(I('TS'),r+12,t+q,.2,.15,.4,cut=.4);M.hit(I('US'),r,t+q,.24,.3,.35,cut=.4);M.hit(I('TS'),r+15,t+q,.13,0,.4,cut=.4)
        if b%4==0:M.sus(I('HN'),r+19,t,7,.13,-.3,.5,att=.25,rel=.6,sw=.5);M.sus(I('HN'),r+20,t+8,7,.13,-.3,.5,att=.25,rel=.6,sw=.6);M.hit(I('cy'),1,t,.2,.3,.45)
        if b%4==3:M.swell(I('cr'),t+4,.2,1,-.3);M.add(I('sr').get(0,b//4),t+1,.09,-.1,.35)
        if b>=16:M.sus(I('vnT'),r+36,t,4,.12,-.4,.45,att=.1,rel=.3,sw=.1)
    return M.out()
def sting(kind):
    M=Mix(60,3 if kind!='body' else 2)
    if kind=='win':
        for n,g,k,p in [('D2',.3,'bass',.1),('A2',.22,'vc',.35),('D3',.2,'va',.1),('F#3',.2,'va',0),('A3',.17,'hn',-.3),('D4',.16,'hn',-.3),('F#4',.15,'vn',-.4),('A4',.13,'vn',-.4)]:M.sus(I(k),m(n),0 if k!='hn' else .8,6.5,g,p,.55,att=1.4,rel=2.6,sw=.7)
        for t,n in [(0,'D4'),(.5,'F#4'),(1,'A4'),(1.5,'D5'),(2.2,'F#5'),(3.2,'A5')]:M.hit(I('hp'),m(n),t,.24,.4,.6);M.hit(I('pn'),m(n),t,.26,-.1,.6)
        M.hit(I('tp'),m('D3'),0,.25,.2,.5);M.swell(I('cr'),2.4,.1)
    elif kind=='lose':
        for n,g,k in [('D2',.4,'bass'),('Eb2',.14,'TB'),('A2',.14,'TN'),('D3',.2,'vcT'),('Ab3',.13,'vnt'),('A3',.12,'vnt'),('Eb4',.08,'vnT')]:M.sus(I(k),m(n),.05,7,g,0,.55,att=.15,rel=3.2,sw=0)
        M.hit(I('gong'),-4,0,.4,0,.6,rr=2);M.hit(I('BD'),-4,0,.7,0,.4,rr=0);M.hit(I('pn'),m('D1'),0,.5,0,.6)
        for t,n in [(3,'A4'),(4.2,'G#4'),(5.6,'D4')]:M.hit(I('pn'),m(n),t,.26,-.1,.8)
    else:
        for n in('D4','Eb4','A4','Bb4','E5'):M.sus(I('vnT'),m(n),0,2.6,.11,-.3,.5,att=.02,rel=2,sw=0)
        M.sus(I('vcT'),m('D2'),0,3,.2,.3,.5,att=.02,rel=2,sw=0);M.hit(I('BD'),-3,0,.85,0,.4,rr=1);M.hit(I('gong'),-1,0,.24,0,.6,rr=1);M.hit(I('TS'),m('D3'),0,.35,0,.5,rr=0);M.hit(I('US'),m('Eb2'),0,.35,0,.5,rr=0);M.hit(I('pn'),m('D1'),0,.4,0,.6);M.hit(I('pn'),m('Eb1'),0,.35,0,.6)
    return M.out()
def rms(x):return np.sqrt((filt(x,120)**2).mean())
TGT=dict(calm=.052,tense=.058,danger=.085,meet=.062,chase=.12,win=.1,lose=.09,body=.12)
ALL=dict(calm=calm,tense=tense,danger=danger,meet=meet,chase=chase,win=lambda:sting('win'),lose=lambda:sting('lose'),body=lambda:sting('body'))
PAD=int(.25*SR) # 이어 틀 때 압축기의 앞뒤 빈틈을 피할 여유
os.makedirs(OUT,exist_ok=True)
for k in ONLY or ALL:
    x=ALL[k]();x*=TGT[k]/rms(x);x=np.tanh(x*1.15)/1.15;loop=k not in('win','lose','body')
    if loop:y=np.concatenate([x[-PAD:],x,x[:PAD]])
    else:
        n=len(x);f=np.ones(n);f[-int(1.2*SR):]=np.linspace(1,0,int(1.2*SR));y=x*f[:,None]
    p=f'{OUT}/{k}';wavfile.write(p+'.wav',SR,(np.clip(y,-1,1)*32767).astype(np.int16));br='56k' if loop else '48k'
    subprocess.run(['ffmpeg','-y','-loglevel','error','-i',p+'.wav','-ar','32000','-c:a','libmp3lame','-b:a',br,'-joint_stereo','1',p+'.mp3'],check=True)
    print(k,'len',round(len(x)/SR,3),'peak',round(float(np.abs(x).max()),2),'rms',round(float(rms(x)),3),os.path.getsize(p+'.mp3')//1024,'KB',flush=True)
