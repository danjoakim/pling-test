# Lager ios/psyk.wav (psyk.caf i appen), kandidat til dobbeltpling-lyden i push (Dan 1. des 2026: xylofon 180 bpm, psykedelisk vreng, spøkelsestone). Deterministisk (fast frø).
# Kjør fra reporoten: python3 ios/make-ring-psyk.py   (krever numpy). Variant Q43 beregnes bare for at tilfeldighetsrekken skal bli lik; den skrives til /tmp.
import numpy as np, wave
SR=44100; N=int(6.5*SR); rng=np.random.default_rng(5); rng2=np.random.default_rng(9)
BPM=180; STEP=60/BPM/4; ROUND=60/BPM*4          # sekstendedeler, ny runde hvert 4. slag
D5,A5=1174.66,1760
def add(o,t,seg):
    i=int(t*SR); e=min(len(o),i+len(seg)); o[i:e]+=seg[:e-i]
def wood(f,vol,vib,vf=5.5,dur=1.6,knock=1.0,sus=1.0):
    t=np.arange(int(dur*SR))/SR
    ph=2*np.pi*np.cumsum(f*(1+vib*np.minimum(t/.12,1)*np.sin(2*np.pi*vf*t)))/SR
    s=sum(a*np.exp(-np.maximum(t-.002,0)/tau)*np.sin(m*ph) for m,a,tau in ((1,1,.075),(3.0,.55,.03),(6.0,.2,.012)))
    n=int(.012*SR); c=rng.standard_normal(n)*np.exp(-np.arange(n)/SR/.003); pass
    return vol*np.minimum(t/.0015,1)*s
def soft(f,vol,dur=.8):
    t=np.arange(int(dur*SR))/SR
    return vol*np.minimum(t/.002,1)*sum(a*np.exp(-t/tau)*np.sin(2*np.pi*f*m*t) for m,a,tau in ((1,1,.18),(2,.25,.08),(3,.08,.04)))
LAY=((1,1,0),(2,.6,.004))
def build(vib=.004,rounds=3,sus=1.0,canon=0):
    x=np.zeros(N); t=0
    for r in range(rounds):
        for k,f in enumerate([D5,A5,D5,A5,D5]):
            for m,v,dl in LAY:
                add(x,t+k*STEP+dl,wood(f*m,v,vib,sus=sus))
                if canon: add(x,t+k*STEP+dl+canon,wood(f*m,v*.55,vib,sus=sus))
        t+=ROUND
    return x
def lp(x,fc):
    X=np.fft.rfft(x); fr=np.fft.rfftfreq(len(x),1/SR); return np.fft.irfft(X/(1+(fr/fc)**4),len(x))
def ir(rt,pre,dark):
    n=int(rt*1.2*SR); h=rng2.standard_normal(n)*10**(-3*np.arange(n)/SR/rt)
    h=np.fft.irfft(np.fft.rfft(h)/(1+(np.fft.rfftfreq(n,1/SR)/dark)**2),n); h[:int(pre*SR)]=0; return h/np.abs(h).max()
def room(x,rt,pre,dark,wet):
    h=ir(rt,pre,dark); L=len(x)+len(h); y=np.fft.irfft(np.fft.rfft(x,L)*np.fft.rfft(h,L))[:len(x)]
    y*=np.abs(x).max()/np.abs(y).max(); return x+wet*y
def fin(x,tail):
    y=x[:int(tail*SR)].copy(); y=np.tanh(y/np.abs(y).max()*1.6); y*=.97/np.abs(y).max()
    f=int(.4*SR); y[-f:]*=np.linspace(1,0,f); return y
def out(n,x):
    w=wave.open(n,"wb"); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x*32767).astype("<i2").tobytes()); w.close()
LAY=((1,1,0),)
x1=build(vib=0)
def moddelay(x,base,depth,rate,fb=0,mix=.5):
    t=np.arange(len(x))/SR; d=(base+depth*np.sin(2*np.pi*rate*t))*SR; idx=np.arange(len(x))-d
    i0=np.clip(np.floor(idx).astype(int),0,len(x)-1); fr=idx-np.floor(idx); i1=np.clip(i0+1,0,len(x)-1)
    y=x[i0]*(1-fr)+x[i1]*fr
    return (1-mix)*x+mix*y
def wobble(x,cents,rate):   # båndvaklende tonehøyde
    t=np.arange(len(x))/SR; sh=cents/1200*np.log(2)
    ph=np.cumsum(1+sh*np.sin(2*np.pi*rate*t))/1.0; ph=np.clip(ph,0,len(x)-1)
    i0=np.floor(ph).astype(int); fr=ph-i0; i1=np.clip(i0+1,0,len(x)-1); return x[i0]*(1-fr)+x[i1]*fr
a1=moddelay(x1,.012,.008,.35,mix=.5); a2=moddelay(a1,.004,.003,.9,mix=.5)
y1=a2+.5*moddelay(x1,.02,.012,.23,mix=1.0)
w=wobble(x1,35,.8); w=np.tanh(w/np.abs(w).max()*2.2)
y2=moddelay(moddelay(w,.008,.006,.5,mix=.55),.003,.0025,1.3,mix=.5)
def ghost(dur,f0,f1,vol):
    n=int(dur*SR); t=np.arange(n)/SR; g=np.linspace(0,1,n)
    f=f0+(f1-f0)*(0.5-0.5*np.cos(np.pi*g))               # langsom glidning opp
    f=f*(1+.012*np.sin(2*np.pi*5.2*t)*np.minimum(t/1.0,1)+.004*np.sin(2*np.pi*.7*t))
    ph=2*np.pi*np.cumsum(f)/SR
    v=np.sin(ph)+.45*np.sin(2*ph)+.18*np.sin(3*ph)          # "ooo"-aktig, theremin
    X=np.fft.rfft(v); fr=np.fft.rfftfreq(n,1/SR); v=np.fft.irfft(X/(1+(fr/1400)**4),n)
    br=rng.standard_normal(n); X=np.fft.rfft(br); br=np.fft.irfft(X*np.exp(-((fr-1800)/900)**2),n); br*=.35/np.abs(br).max()  # luft/hvisking
    env=np.sin(np.pi*np.clip(t/dur,0,1))**1.6*(.75+.25*np.sin(2*np.pi*.9*t))
    y=(v+br*np.abs(np.sin(2*np.pi*.6*t)))*env; return vol*y/np.abs(y).max()
def withghost(y,vol):
    y=y.copy(); g=ghost(3.6,470,740,vol*np.abs(y).max()); add(y,.15,g); return y
out("/tmp/q43.wav",fin(room(withghost(y1,.5),1.5,.015,5000,.55),4.8))
out("ios/psyk.wav",fin(room(withghost(y2,.6),1.8,.02,4500,.6),5.0))
