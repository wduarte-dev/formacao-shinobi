"""Renderiza uma cena do Gravador em vídeo MP4, quadro a quadro (tempo determinístico, sem depender da velocidade da máquina).
Uso: python3 tools/lab/render_video.py cena.json [cena2.json ...] --out pasta [--fps 30] [--zoom 1] [--junto]
  --junto  junta todas as cenas num só vídeo (com um cartão de título entre elas)
O palco sai limpo (sem anel, trilha ou etiqueta de editor). Precisa de ffmpeg e playwright."""
import base64
import json
import subprocess
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[2]
args = sys.argv[1:]
def opt(nome, pad):
    return args[args.index(nome) + 1] if nome in args else pad
out = Path(opt("--out", "/tmp/lab_video")); out.mkdir(parents=True, exist_ok=True)
fps = int(opt("--fps", 30)); extra = float(opt("--hold", 0.4))
cenas = [a for a in args if a.endswith(".json")]
if not cenas:
    raise SystemExit(__doc__)

class Silencioso(SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass

videos = []
with ThreadingHTTPServer(("127.0.0.1", 0), partial(Silencioso, directory=root)) as srv, sync_playwright() as pw:
    Thread(target=srv.serve_forever, daemon=True).start()
    br = pw.chromium.launch()
    page = br.new_page(viewport={"width": 1600, "height": 900})
    page.goto(f"http://127.0.0.1:{srv.server_port}/tools/lab/gravador.html")
    page.wait_for_function("window.LAB && [...document.querySelectorAll('#quadros canvas')].length>0")
    page.wait_for_timeout(700)
    for arq in cenas:
        cena = json.loads(Path(arq).read_text(encoding="utf-8"))
        nome = (cena.get("nome") or Path(arq).stem).replace(" ", "_")
        page.evaluate("c=>{LAB.abre(c); LAB.V.limpo=true; LAB.V.modo='parado';}", cena)
        dur = page.evaluate("LAB.M.duracao(LAB.V.cena)") + extra * 1000
        n = int(dur / 1000 * fps) + 1
        pasta = out / f"quadros_{nome}"; pasta.mkdir(exist_ok=True)
        for i in range(n):
            page.evaluate("t=>{LAB.V.t=t}", min(i * 1000 / fps, dur))
            page.evaluate("()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))")
            url = page.evaluate("document.getElementById('palco').toDataURL('image/png')")
            (pasta / f"{i:05d}.png").write_bytes(base64.b64decode(url.split(",")[1]))
        mp4 = out / f"{nome}.mp4"
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(fps), "-i", str(pasta / "%05d.png"),
                        "-vf", "scale=1152:648:flags=neighbor,format=yuv420p", "-c:v", "libx264", "-crf", "17", str(mp4)], check=True)
        videos.append((nome, mp4, n))
        print(f"{nome}: {n} quadros, {dur/1000:.2f} s -> {mp4}")
    br.close()

if "--junto" in args and len(videos) > 1:
    lista = out / "lista.txt"
    partes = []
    for nome, mp4, _ in videos:
        cartao = out / f"cartao_{nome}.mp4"
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "lavfi", "-i", f"color=c=0x15161b:s=1152x648:d=1.2:r={fps}",
                        "-vf", f"drawtext=text='{nome.replace('_', ' ')}':fontcolor=white:fontsize=48:x=(w-text_w)/2:y=(h-text_h)/2",
                        "-c:v", "libx264", "-pix_fmt", "yuv420p", str(cartao)], check=True)
        partes += [cartao, mp4]
    lista.write_text("".join(f"file '{p}'\n" for p in partes))
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", str(lista), "-c", "copy", str(out / "todos.mp4")], check=True)
    print("junto ->", out / "todos.mp4")
