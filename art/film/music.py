import numpy as np
from scipy.signal import butter,sosfilt
from scipy.io import wavfile
SR=48000;D=47.0;N=int(SR*D);L=np.zeros(N+SR*4);Rr=np.zeros(N+SR*4);rng=np.random.default_rng(7);B=.5
def put(x,t,g=1,pan=0):
    i=int(t*SR);n=min(len(x),len(L)-i)
    if n<=0:return
    L[i:i+n]+=x[:n]*g*np.cos((pan+1)*np.pi/4)*1.2;Rr[i:i+n]+=x[:n]*g*np.sin((pan+1)*np.pi/4)*1.2
T=lambda d:np.arange(int(d*SR))/SR
def lp(x,f,o=2):return sosfilt(butter(o,f/(SR/2),output='sos'),x)
def hp(x,f,o=2):return sosfilt(butter(o,f/(SR/2),'high',output='sos'),x)
hz=lambda m:440*2**((m-69)/12)
saw=lambda f,t,p=0:2*((f*t+p)%1)-1
def kick():t=T(.42);return np.sin(2*np.pi*(46*t+ (150/34)*(1-np.exp(-34*t))))*np.exp(-7.5*t)+.25*rng.normal(size=len(t))*np.exp(-240*t)
def clap():t=T(.28);x=hp(lp(rng.normal(size=len(t)),7500),900);e=np.exp(-19*t);e+=sum(.8*np.exp(-170*np.abs(t-d)) for d in(.0,.011,.023));return x*e*.5
def hat(o=0):t=T(.24 if o else .06);return hp(rng.normal(size=len(t)),8200)*np.exp(-(16 if o else 75)*t)*.45
def bass(m,d):t=T(d);f=hz(m);x=saw(f,t)*.55+saw(f*1.006,t,.3)*.45+.8*np.sin(2*np.pi*f/1*t);x=lp(x,820);return np.tanh(x*1.5)*np.minimum(1,t/.006)*np.minimum(1,(d-t)/.03)*np.exp(-1.4*t)
def pluck(m,d=.34,b=3200):t=T(d);f=hz(m);x=saw(f,t)*.5+saw(f*1.004,t,.5)*.5+.4*np.sign(np.sin(np.pi*f*t));return lp(x,b)*np.exp(-9.5*t)*np.minimum(1,t/.003)
def pad(ms,d,b=1500):
    t=T(d);x=sum(saw(hz(m)*(1+k*.0035),t,rng.random()) for m in ms for k in(-1,0,1))/len(ms)/2;return lp(x,b)*np.minimum(1,t/.25)*np.minimum(1,(d-t)/.3)
def riser(d,a=400,b=9000):
    t=T(d);x=rng.normal(size=len(t));o=np.zeros_like(x);k=12;n=len(x)//k
    for i in range(k):f=a*(b/a)**(i/(k-1));y=sosfilt(butter(2,[f*.75/(SR/2),min(.95,f*1.3/(SR/2))],'band',output='sos'),x);w=np.clip(1-np.abs(np.arange(len(x))-(i+.5)*n)/n,0,1);o+=y*w
    return o*(t/d)**2.2
def whoosh():t=T(.62);x=riser(.62,500,6000)/(t/.62+1e-3)**2.2;return x*np.sin(np.pi*np.clip(t/.62,0,1))**2
def boom():t=T(2.6);return np.sin(2*np.pi*(33*t+5*(1-np.exp(-9*t))))*np.exp(-2.1*t)+lp(rng.normal(size=len(t)),2600)*np.exp(-5*t)*.35
def blip(f,d=.13):t=T(d);return (np.sign(np.sin(2*np.pi*f*t))*.5+np.sin(2*np.pi*f*t))*np.exp(-22*t)*.5
def tick():t=T(.018);return hp(rng.normal(size=len(t)),2500)*np.exp(-330*t)
CH=[(45,[57,60,64,67]),(41,[57,60,65,69]),(48,[55,60,64,67]),(43,[55,59,62,67])] # Am7 F C G
# a bad day: a drone, a heartbeat and alarms
t=T(4.2);put(lp(saw(hz(33),t)+saw(hz(33)*1.01,t),260)*np.minimum(1,t/1.2)*(1+.3*np.sin(2*np.pi*2*t)),0,.34)
for b in(0,1,2,3):put(kick(),b,.5);put(kick(),b+.22,.26)
for i,x in enumerate([.9,1.25,1.6,1.9,2.2,2.45,2.7,2.9]):put(blip([622,587,659,622,698,622,740,784][i]),x,.3,(-1)**i*.5);put(blip([622,587,659,622,698,622,740,784][i]),x+.12,.15,(-1)**i*-.5)
put(riser(1.5),2.5,.75);put(boom(),4,1.15);put(whoosh(),3.7,.7)
# the beat
def beat(a,b,full=1,arp=1,half=0,lead=0):
    for q in np.arange(a,b-1e-6,B):
        k=int(round((q-a)/B))
        if not half or k%4==0 or k%8==5:put(kick(),q,.95)
        if (k%4==2 if half else k%2==1):put(clap(),q,.62)
        if full:put(hat(1),q+.25,.34,.25)
        for s in range(4):put(hat(),q+s*B/4,.2+(.1 if s==2 else 0),-.3)
    for bar in np.arange(a,b-1e-6,2.0):
        r,c=CH[int(round(bar/2))%4];put(pad(c,2.05,1900 if full else 1100),bar,.3)
        for s in range(8 if not half else 4):
            d=.25 if not half else .5;put(bass(r-12+(12 if s in(3,6) and not half else 0),d),bar+s*d,.5*(1 if s%2==0 or half else .8))
        if arp:
            for s in range(16):
                n=c[[0,2,1,3,2,0,3,1,0,2,3,1,2,3,0,2][s]]+12*(1+(s%5==4));put(pluck(n),bar+s*.125,.25*(1 if s%4==0 else .7),.6*np.sin(s*1.3));put(pluck(n,.3,1700),bar+s*.125+.375,.085,-.6*np.sin(s*1.3))
        if lead:
            for s,(n,d) in zip([0,.75,1.25,1.5],[(c[3]+12,.7),(c[2]+12,.45),(c[3]+12,.25),(c[1]+24,.5)]):
                t=T(d+.25);f=hz(n)*(1+.004*np.sin(2*np.pi*5.5*t)*np.minimum(1,t/.2));ph=np.cumsum(f)/SR;x=lp(2*(ph%1)-1+2*((ph*1.005)%1)-1,3800)*np.minimum(1,t/.01)*np.exp(-2.6*t);put(x,bar+s,.17,.1);put(x,bar+s+.375,.06,-.5)
beat(4,8,0,1);beat(8,14,1,1);beat(14,20,1,1,half=1);beat(20,28,1,1);beat(28,34,1,1,lead=1);beat(34,38,1,1)
# trust: the drums step back
for i,bar in enumerate((38,40)):r,c=CH[(bar//2)%4];put(pad(c,2.2,1300),bar,.5);put(bass(r-12,1.8),bar,.45);[put(pluck(c[s%4]+12,.5,2200),bar+s*.25,.2,.5*(-1)**s) for s in range(8)]
for q in(38,38.5,39):put(kick(),q,.8)
put(blip(988,.3),39.6,.25);put(blip(1319,.4),39.72,.25);put(riser(1.6),40.4,.8)
put(boom(),42,1.15)
for q in np.arange(42,44,.5):put(kick(),q,.9);put(hat(1),q+.25,.3)
put(clap(),42.5,.6);put(clap(),43.5,.6);put(pad([57,60,64,69],2.1,2400),42,.42);put(bass(33,1.9),42,.5)
for s in range(16):c=CH[0][1];put(pluck(c[s%4]+12*(1+(s%5==4))),42+s*.125,.25,.5*np.sin(s))
put(pad([53,57,60,67],3.1,2200),44,.42);put(boom(),44,.7);put(bass(29,2.4),44,.5);[put(pluck(n,.9,3600),44+i*.09,.28,-.4+i*.2) for i,n in enumerate([65,69,72,79,81])]
for a in(8,14,20,24,28,34,38,42):put(whoosh(),a-.46,.62)
# typing, sorting and counting
for i in range(24):put(tick(),8.5+i*1.6/24,.5,.3)
for i in range(30):put(tick(),34.25+i*1.05/30,.4,-.3)
for i in range(20):put(tick(),36.5+i*.8/20,.4,-.3)
for i in range(6):put(blip(440*2**([0,3,5,7,10,12][i]/12),.1),25.25+i*.06,.2,.3)
for i in range(16):put(blip(300+i*45,.05),15+i*.055,.1)
x=np.stack([L,Rr],1)[:N];d=int(.11*SR);w=np.copy(x)
for k in range(1,9):w[d*k:]+=np.roll(x,k%2,1)[:-d*k]*.11*.72**k
w=np.tanh(w*.72/np.percentile(np.abs(w),99.7)*1.15);t=np.arange(N)/SR;w*=np.clip((D-t)/1.1,0,1)[:,None];w=w/np.abs(w).max()*.93
wavfile.write('/tmp/film/music.wav',SR,(w*32767).astype(np.int16))
