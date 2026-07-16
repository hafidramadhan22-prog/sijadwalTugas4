import json, re

def norm_time(v):
    if v is None: return None
    v = str(v).strip().replace(".", ":")
    m = re.match(r"^(\d{1,2})(?::(\d{2}))?$", v)   # "10" / "10:00" / "9"
    if m: return f"{int(m.group(1)):02d}:{m.group(2) or '00'}"
    return v.lower()   # "pagi", "sore", dst dibiarkan

def norm_slot(s):
    return (str(s.get("hari") or "").lower().strip(),
            norm_time(s.get("mulai")) or "",
            norm_time(s.get("selesai")) or "",
            s.get("status") or "bisa")

def score(exp, got):
    hit = tot = 0
    tot += 1; hit += (exp.get("intent") == got.get("intent"))
    es = sorted(map(norm_slot, exp.get("slots", [])))
    gs = sorted(map(norm_slot, got.get("slots", [])))
    for i in range(max(len(es), len(gs))):
        e = es[i] if i < len(es) else ("","","","")
        g = gs[i] if i < len(gs) else ("","","","")
        for j in range(4):
            tot += 1; hit += (e[j] == g[j])
    return hit, tot

for f in ["dump_qwen3_4b.jsonl", "dump_hermes3.jsonl", "dump_qwen3_4b_nothink.jsonl"]:
    try:
        rows = [json.loads(l) for l in open(f, encoding="utf-8") if l.strip()]
    except FileNotFoundError:
        print(f"(lewati {f} — tidak ada)"); continue
    H=T=exact=intent_ok=0
    for r in rows:
        h,t = score(r["exp"], r["got"]); H+=h; T+=t
        intent_ok += (r["exp"]["intent"] == r["got"]["intent"])
        exact += (sorted(map(norm_slot,r["exp"].get("slots",[]))) ==
                  sorted(map(norm_slot,r["got"].get("slots",[]))) and
                  r["exp"]["intent"]==r["got"]["intent"])
    n=len(rows)
    print(f"{f}: field={H/T:.0%}  intent={intent_ok}/{n}  exact={exact}/{n}")