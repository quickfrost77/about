import numpy as np, json, wave
SR=48000
T=json.load(open('audio/timing.json')); dur=T['shots'][-1][1]+0.5
N=int(dur*SR); mus=np.zeros(N)
rng=np.random.default_rng(3)
def pluck(f, d=0.9, amp=0.3):
    n=int(d*SR); p=int(SR/f); buf=rng.uniform(-1,1,p); out=np.zeros(n)
    for i in range(n):
        out[i]=buf[i%p]; buf[i%p]=0.5*(buf[i%p]+buf[(i+1)%p])*0.996
    return out*amp*np.exp(-np.linspace(0,3,n))
def add(x, t, sig):
    i=int(t*SR); j=min(len(x), i+len(sig)); x[i:j]+=sig[:j-i]
bpm=104; beat=60/bpm
notes={'C':[261.6,329.6,392.0],'G':[196.0,246.9,392.0],'Am':[220.0,261.6,329.6],'F':[174.6,220.0,349.2]}
prog=['C','G','Am','F']
cache={}
def P(f,d,a):
    k=(f,d,a)
    if k not in cache: cache[k]=pluck(f,d,a)
    return cache[k]
t=0; bar=0
patt=[0,1,2,1,0,1,2,1]
while t<dur:
    ch=notes[prog[bar%4]]
    for s in range(8):
        tt=t+s*beat/2
        if tt>=dur: break
        add(mus,tt,P(ch[patt[s]]*(2 if s in (2,6) else 1),0.7,0.22 if s%2==0 else 0.14))
        if s%2==0: add(mus,tt,P(ch[0]/2,1.0,0.25) if s==0 else np.zeros(1))
        # shaker
        n=int(0.06*SR); add(mus,tt+beat/4,rng.normal(0,1,n)*np.exp(-np.linspace(0,8,n))*0.025)
    t+=4*beat; bar+=1
# fade in/out
fi=int(0.5*SR); mus[:fi]*=np.linspace(0,1,fi); fo=int(2.5*SR); mus[-fo:]*=np.linspace(1,0,fo)
# sfx: pop at each shot start + small blips
sfx=np.zeros(N)
def pop(f0=900,f1=300,d=0.09,a=0.35):
    n=int(d*SR); tt=np.arange(n)/SR; f=np.geomspace(f0,f1,n); ph=2*np.pi*np.cumsum(f)/SR
    return np.sin(ph)*np.exp(-tt*35)*a
def whoosh(d=0.25,a=0.12):
    n=int(d*SR); x=rng.normal(0,1,n); x=np.convolve(x,np.ones(30)/30,'same'); env=np.sin(np.linspace(0,np.pi,n))**2; return x*env*a
for i,(a,b) in enumerate(T['shots']):
    if i>0: add(sfx,a-0.08,whoosh())
    add(sfx,a+0.05,pop(700+80*(i%3),250))
def w(fn,x):
    x=np.clip(x,-1,1); d=(x*32767).astype(np.int16)
    with wave.open(fn,'wb') as f: f.setnchannels(1); f.setsampwidth(2); f.setframerate(SR); f.writeframes(d.tobytes())
w('audio/music.wav',mus/ max(1e-9,np.abs(mus).max())*0.8); w('audio/sfx.wav',sfx)
print('ok',dur)
