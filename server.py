# Servidor local para testar o app: python server.py  ->  http://localhost:8123
import functools, http.server, pathlib

class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map,
                      '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json'}

root = str(pathlib.Path(__file__).parent)
class Server(http.server.ThreadingHTTPServer):
    allow_reuse_address = False  # no Windows, impede duas versões na mesma porta

try:
    server = Server(('127.0.0.1', 8123), functools.partial(Handler, directory=root))
except OSError:
    raise SystemExit('A porta 8123 já está em uso: feche as outras janelas do AgroPerda (pode ser uma versão antiga) e tente de novo.')
print('AgroPerda v1.2: abra http://localhost:8123  (Ctrl+C para parar)')
server.serve_forever()
