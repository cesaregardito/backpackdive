"""Rebuild the portable edition with esbuild 0.25 by running python3 offline.py [esbuild]."""
from pathlib import Path
import base64, json, re, sys, subprocess
dst=Path(__file__).parent
def uri(name,mt):
    return 'data:'+mt+';base64,'+base64.b64encode((dst/name).read_bytes()).decode('ascii')
page=(dst/'index.html').read_text().replace('lang="it"','lang="it" data-offline')
page=re.sub('<link rel="preload".*?>','',page)
css=(dst/'style.css').read_text()
for a,m in [('cover.webp','image/webp'),('sans.ttf','font/ttf'),('bold.ttf','font/ttf'),('title.ttf','font/ttf')]:
    css=css.replace('url('+a+')','url('+uri(a,m)+')')
page=page.replace('<link rel="stylesheet" href="style.css">','<style>'+css+'</style>')
for n in ['icon.svg']:
    page=page.replace('"'+n+'"','"'+uri(n,'image/svg+xml')+'"')
for n in ['coast.webp','isles.webp','limestone.webp']:
    page=page.replace('\"'+n+'\"','\"'+uri(n,'image/webp')+'\"')
icons=[uri('item'+str(i)+'.png','image/png') for i in range(10)]
src=(dst/'main.js').read_text().replace("const art=i=>'item'+i+'.png'","const icons="+json.dumps(icons)+"; const art=i=>icons[i]")
esbuild=Path(sys.argv[1]).absolute() if len(sys.argv)>1 else 'esbuild'
js=subprocess.run([esbuild,'--bundle','--format=iife','--minify','--target=es2020','--legal-comments=inline','--sourcefile=offline.js'],input=src,cwd=dst,check=True,text=True,capture_output=True).stdout
for a in ['current.mp3','prize.mp3','fins.mp3']:
    assert a in js, a
    js=js.replace(a,uri(a,'audio/mpeg'))
page=page.replace('<script type="module" src="main.js"></script>','<script>'+js+'</script>')
for n in ['three-LICENSE.txt','sans-OFL.txt','title-OFL.txt']:
    page+='\n<!--\n'+(dst/n).read_text().replace('--','–')+'\n-->\n'
assert not re.search(r'(href|src)="(?!data:|#)',page.split('<script>')[0])
(dst/'Backpack-Dive.html').write_text(page)
