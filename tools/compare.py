"""Build a side-by-side inspection page from two constant-rate gameplay captures."""
import argparse
import hashlib
import json
from html import escape
from pathlib import Path
import subprocess
from fractions import Fraction

def probe(file):
    raw = subprocess.check_output([
        "ffprobe","-v","error","-select_streams","v:0","-show_entries",
        "stream=width,height,avg_frame_rate,r_frame_rate","-of","json",str(file.resolve())
    ])
    v = json.loads(raw)["streams"][0]
    rate = Fraction(v["avg_frame_rate"])
    if rate <= 0 or rate != Fraction(v["r_frame_rate"]):
        raise SystemExit("Use constant-rate video captures for frame comparisons.")
    return v["width"],v["height"],rate

def extract(file,tag,out,frames):
    expr = "+".join(f"eq(n\\,{f})" for f in frames)
    path = out / (tag+"-%03d.png")
    subprocess.run(["ffmpeg","-nostdin","-v","error","-n","-i",str(file.resolve()),
        "-map","0:v:0","-an","-vf","select="+expr,"-fps_mode","vfr",
        "-frames:v",str(len(frames)),str(path)],check=True)
    shots=[]
    for i,f in enumerate(frames,1):
        shot = Path(str(path) % i)
        if not shot.is_file():
            raise SystemExit(f"{tag} is missing frame {f}. Check duration and input offsets.")
        shots.append((shot.name,hashlib.sha256(shot.read_bytes()).hexdigest()))
    return shots

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("before",type=Path)
    parser.add_argument("after",type=Path)
    parser.add_argument("out",type=Path,help="A new directory")
    parser.add_argument("--frames",type=int,nargs="+",required=True,help="Zero-based video frames")
    args=parser.parse_args()
    frames=sorted(set(args.frames))
    if frames[0]<0:
        parser.error("Frame numbers start at 0")
    info=probe(args.before)
    if info != probe(args.after):
        parser.error("Resolution or frame rate differs. Use the same capture settings.")
    path=args.out
    if path.exists():
        parser.error("Choose a new output directory to preserve prior evidence.")
    path.mkdir(parents=True)
    left=extract(args.before,"before",path,frames)
    right=extract(args.after,"after",path,frames)
    html=['''<!doctype html><html lang="en"><meta charset="utf-8">
<title>Sahyadri 1661 | Frame review</title>
<style>body{background:#141618;color:#e7dfd0;max-width:1740px;margin:4vw;font:16px system-ui}
h1{font:normal 2.1em Georgia}h2{font-size:.95rem;color:#eec892;margin-top:2rem}
section{display:grid;grid-template-columns:1fr 1fr;gap:1rem}img{width:100%;margin-top:.5rem}
a{color:#eee;text-decoration:none}p{color:#bbb}@media(max-width:740px){section{grid-template-columns:1fr}}</style>
<body><h1>Sahyadri 1661 &nbsp; / &nbsp; Frame review</h1>''']
    w,h,fps=info
    html.append(f"<p>{w} × {h} &nbsp; · &nbsp; {fps} fps &nbsp; · &nbsp; Select a frame for full size.</p>")
    for f,(a,sha1),(b,sha2) in zip(frames,left,right):
        text="identical frames" if sha1==sha2 else "different frames"
        html.append(f'<h2>Frame {f} &nbsp; · &nbsp; {float(f/fps):.3f} s &nbsp; · &nbsp; {text}</h2><section>')
        for image,title,file in [(a,"Before",args.before),(b,"After",args.after)]:
            html.append(f'<a href="{image}">{title} · {escape(file.name)}<img alt="{title} {f}" src="{image}"></a>')
        html.append("</section>")
    (path/"index.html").write_text("\n".join(html+["</body></html>"]),encoding="utf-8")
    print(f"{len(frames)} pairs written to {path/'index.html'}")

if __name__=="__main__":
    main()
