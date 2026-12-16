import re,base64,os
P='public/'
s=open(P+'index.html').read()
def css(m): return '<style>'+open(P+m.group(1).lstrip('/')).read()+'</style>'
s=re.sub(r'<link rel="stylesheet" href="(/assets/[^"]+)">',css,s)
def js(m): return '<script>'+open(P+m.group(1).lstrip('/')).read().replace('</script','<\\/script')+'</script>'
s=re.sub(r'<script src="(/assets/[^"]+)"></script>',js,s)
for f in os.listdir(P+'assets/img'):
    b=base64.b64encode(open(P+'assets/img/'+f,'rb').read()).decode()
    s=s.replace('/assets/img/'+f,'data:image/webp;base64,'+b)
# gallery.js builds the src dynamically: point it at inlined images
imgs={f.split('.')[0]:'data:image/webp;base64,'+base64.b64encode(open(P+'assets/img/'+f,'rb').read()).decode() for f in os.listdir(P+'assets/img')}
s=s.replace("img.src = '/assets/img/' + t.dataset.shot + '.webp';","img.src = window.__IMG[t.dataset.shot];")
s=s.replace('<script>(function () {\n  var tabs','<script>window.__IMG='+str(imgs).replace("'",'"')+';</script><script>(function () {\n  var tabs',1)
open('../ReconGuard_Store_Preview.html','w').write(s)
print(len(s)//1024,'KB')
