"""Faz a versão web funcionar dentro de uma subpasta (como o visualizador do Claude, que serve a página em /_f/v1/).
- Os caminhos "/gtx/..." e "/assets/..." do código passam a usar a pasta real, descoberta na hora (window.__GTB).
- A página volta o endereço para "/" antes de o app iniciar, para as rotas (/coach, /inicio...) funcionarem."""
import re, sys, pathlib
raiz = pathlib.Path(sys.argv[1])
for js in (raiz / 'gtx/static/js/web').glob('*.js'):
    t = js.read_text()
    t2 = t.replace('"/gtx/', 'window.__GTB+"gtx/').replace('"/assets/', 'window.__GTB+"assets/')
    if t2 != t:
        js.write_text(t2)
html = (raiz / 'index.html').read_text()
srcs = re.findall(r'<script src="/(gtx/[^"]+)" defer></script>', html)
assert srcs, 'nenhum script encontrado'
html = re.sub(r'<script src="/gtx/[^"]+" defer></script>', '', html)
html = html.replace('<link rel="icon" href="/favicon.ico"/>', '')
carregador = ('<script>(function(){var B=location.pathname.replace(/[^/]*$/,"");window.__GTB=B;'
              'try{history.replaceState(null,"","/"+location.search+location.hash)}catch(e){}'
              'var s=' + repr(srcs).replace("'", '"') + ';'
              's.forEach(function(p){var e=document.createElement("script");e.src=B+p;e.async=false;document.body.appendChild(e)})})()</script>')
html = html.replace('</body>', carregador + '\n</body>')
(raiz / 'index.html').write_text(html)
print('ok:', len(srcs), 'scripts')
