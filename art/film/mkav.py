import glob,os,subprocess,random
from PIL import Image
R='/home/claude/rigscout-repo/src/ui/avatars/'
f=sorted(os.listdir(R),key=lambda x:x); ids=sorted({x.split('.')[0] for x in f}); ims=[]
for i in ids:
    p=next(R+x for x in f if x.startswith(i+'.'))
    if p.endswith('.svg'): subprocess.run(['rsvg-convert','-w','200','-h','200',p,'-o',f'/tmp/film/av/{i}.png'],check=True); im=Image.open(f'/tmp/film/av/{i}.png')
    else: im=Image.open(p).resize((200,200))
    ims.append((i,im.convert('RGBA')))
random.seed(4); random.shuffle(ims); ims=ims[:160]; W=20; s=Image.new('RGBA',(W*200,8*200))
for k,(i,im) in enumerate(ims): s.paste(im,((k%W)*200,(k//W)*200),im)
s.save('/tmp/film/a/av.png'); print(len(ids))
t=sorted(glob.glob('/tmp/film/th/*.png')); random.seed(9); random.shuffle(t); W=10; s=Image.new('RGB',(W*480,6*270))
for k,p in enumerate(t[:60]): s.paste(Image.open(p).convert('RGB'),((k%W)*480,(k//W)*270))
s.save('/tmp/film/a/wall.jpg',quality=90); print(len(t),[os.path.basename(x)[:-4] for x in t[:60]])
