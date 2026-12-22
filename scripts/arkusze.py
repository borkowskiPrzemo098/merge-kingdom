from PIL import Image;import glob,os
f=sorted(glob.glob('e2e/zrzuty/[0-9]*.png'),key=lambda p:int(os.path.basename(p).split('-')[0]))
for k in range(0,len(f),4):
    P=Image.new('RGB',(4*480,1040))
    for i,p in enumerate(f[k:k+4]): P.paste(Image.open(p).convert('RGB').resize((476,1030)),(i*480,0))
    P.save(f'e2e/zrzuty/arkusz{k//4}.png')
