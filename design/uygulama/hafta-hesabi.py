# Haftalık program hesabı (20 Aralık 2026 önerisi; oyunda yok). Oyunun bugünkü antrenman formülleri (manage.ts: INTENSITY, gainMult)
# + önerinin iki kuralı: takvim günü başına 6 yorgunluk silinir, uyum / taktik / fizik haftada 1 puan geriler. Lig maçı oynayana +9.
# Kullanım: python3 hafta-hesabi.py  -> çizimdeki örnek hafta, iki şablon ve 60 haftalık denge (Metrik sekmesindeki tablo)
PTS=[(0,1),(40,.8),(70,.5),(90,.3),(100,.2)]
def gm(v):
    for i in range(1,len(PTS)):
        if v<=PTS[i][0]:
            x0,y0=PTS[i-1]; x1,y1=PTS[i]; return y0+(y1-y0)*(v-x0)/(x1-x0)
    return .2
INT=[(1.0,5),(2.0,10),(3.5,18)]
def run(plan, U,T,F,M,fat, kT=1,kF=1,kG=1,kFt=1, passive=6, decay=1.0, match=9, rest=20, verbose=False, days=('Pzt','Sal','Çar','Per','Cum','Cmt')):
    U-=decay;T-=decay;F-=decay; U0,T0,F0=U,T,F; log=[]
    clamp=lambda v:max(0,min(100,v))
    peak=fat
    for d,slots in zip(days,plan):
        for s in slots:
            if not s: continue
            kind,lv=s
            if kind=='rest': fat=clamp(fat-rest); M=clamp(M+1); log.append((d,'Dinlenme',f'yorg −{rest}')); continue
            g,f=INT[lv]
            if kind=='coh': a=g*.7*gm(U)*kG; U=clamp(U+a); fat=clamp(fat+f/2*kFt); log.append((d,'Uyum',f'U +{a:.1f}'))
            elif kind=='tac':
                a=g*kT*gm(T)*kG; T=clamp(T+a); fat=clamp(fat+f*kFt)
                if lv>0: F=clamp(F-.5)
                log.append((d,'Taktik',f'T +{a:.1f}'))
            elif kind=='phy':
                a=g*kF*gm(F)*kG; F=clamp(F+a); fat=clamp(fat+f*kFt)
                if lv>0: T=clamp(T-.3)
                log.append((d,'Fiziksel',f'F +{a:.1f}'))
            elif kind=='ind': fat=clamp(fat+f/3*kFt); log.append((d,'Bireysel',f'GG +{[.2,.4,.7][lv]}'))
            if lv==2: M=clamp(M-1)
            peak=max(peak,fat)
        fat=clamp(fat-passive)
    pre=fat  # maç günü sabahı
    post=clamp(fat+match-passive)
    return dict(U=round(U,1),T=round(T,1),F=round(F,1),dU=round(U-U0-0,1),dT=round(T-T0,1),dF=round(F-F0,1),netU=round(U-(U0+decay),1),netT=round(T-(T0+decay),1),netF=round(F-(F0+decay),1),M=round(M,1),pre=round(pre,1),post=round(post,1),peak=round(peak,1),log=log)
if __name__=='__main__':
    E=None
    dengeli=[[('rest',0),E],[('phy',1),E],[('tac',1),('ind',0)],[('coh',1),E],[('tac',0),E],[('coh',0),E]]
    r=run(dengeli,61,63,58,70,38,kT=1.2); print('Dengeli',{k:v for k,v in r.items() if k!='log'}); print(r['log'])
    yuk=[[('rest',0),E],[('phy',2),('tac',1)],[('coh',1),E],[('phy',2),('rest',0)],[('tac',2),E],[('coh',0),E]]
    r=run(yuk,61,63,58,70,38,kT=1.2); print('Yükleme',{k:v for k,v in r.items() if k!='log'})
    hafif=[[('rest',0),E],[E,E],[('tac',0),E],[('rest',0),E],[('coh',0),E],[E,E]]
    r=run(hafif,61,63,58,70,38,kT=1.2); print('Hafif',{k:v for k,v in r.items() if k!='log'})
    # denge: her turden haftada n orta seans, metrik nerede durur (ekipsiz)
    for label,plan in [('haftada 1er orta',[[('coh',1),E],[('tac',1),E],[('phy',1),E],[E,E],[E,E],[E,E]]),('haftada 2şer orta',[[('coh',1),('tac',1)],[('phy',1),E],[('coh',1),E],[('tac',1),E],[('phy',1),('rest',0)],[E,E]]),('haftada 1er ağır',[[('coh',2),E],[('tac',2),E],[('phy',2),E],[('rest',0),E],[E,E],[E,E]])]:
        U=T=F=55; fat=30; M=70
        for w in range(60):
            r=run(plan,U,T,F,M,fat); U,T,F,fat,M=r['U'],r['T'],r['F'],r['post'],70
        print(label,'→ 60 hafta sonra U/T/F',U,T,F,'maç günü yorgunluk',r['pre'])
