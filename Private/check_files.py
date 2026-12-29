"""Read-only local checks for the exact test builds. Run from any directory."""
from pathlib import Path
import hashlib,sys
root=Path(__file__).resolve().parents[1]
def check(manifest,base):
    n=0
    for line in manifest.read_text(encoding="utf-8").splitlines():
        sha,name=line.split("  ",1)
        if Path(name).name!=name:raise ValueError("Invalid manifest entry")
        p=base/name
        if not p.is_file():raise SystemExit(f"Missing file: {p}")
        h=hashlib.sha256()
        with p.open('rb') as f:
            while chunk:=f.read(1024*1024):h.update(chunk)
        if sha!=h.hexdigest():raise SystemExit(f"Checksum mismatch: {p}")
        print("OK",name)
        n+=1
    return n
if __name__=="__main__":
    n=0
    for d in ['Downloads','Python']:
        n+=check(root/d/'SHA256SUMS.txt',root/d)
    if len(sys.argv)>1:
        n+=check(root/'Private'/'DESKTOP-SHA256SUMS.txt',Path(sys.argv[1]))
    print(n,"files matched the original test package.")
    print("Check publisher identity separately. Recompute hashes for rebuilt or signed files.")
