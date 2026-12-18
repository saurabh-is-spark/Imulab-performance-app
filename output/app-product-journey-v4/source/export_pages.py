"""Export native PDF and slide JPEGs when app screen renders are current."""
import build_journey as b
import subprocess,shutil,json
b.LINKS_ENABLED=True
c=b.canvas.Canvas(str(b.OUT),pagesize=(b.PW,b.PH),pageCompression=1)
c.setTitle('IMULAB | Refined Product Journey')
c.setAuthor('IMULAB')
c.setSubject('Product concepts; fictional data; labelled draft performance ranges.')
for n,info in enumerate(b.PAGES,1):b.page(c,info,n)
c.save()
subprocess.run([b.POP,'-r','172.8','-jpeg','-jpegopt','quality=96,optimize=y',str(b.OUT),str(b.TMP/'page')],check=True)
for n,info in enumerate(b.PAGES,1):shutil.copy2(b.TMP/f'page-{n:02d}.jpg',b.ROOT/'pages'/f'{info["id"]}.jpg')
(b.ROOT/'source/layout-checks.json').write_text(json.dumps(b.CHECKS,indent=2))
(b.ROOT/'source/internal-links.json').write_text(json.dumps(b.LINK_CHECKS,indent=2))
print(str(b.OUT))
