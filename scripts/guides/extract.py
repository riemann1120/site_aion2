#!/usr/bin/env python3
"""Extract aion2hub guides/leveling articles (HTML snapshot) -> guide markdown + catalog metadata."""
import re, json, os, sys, glob
from html.parser import HTMLParser

VOID = {"area","base","br","col","embed","hr","img","input","link","meta","param","source","track","wbr"}

class Node:
    __slots__ = ("tag","attrs","children")
    def __init__(self, tag, attrs=None):
        self.tag = tag; self.attrs = attrs or {}; self.children = []
    def cls(self): return self.attrs.get("class","") or ""
    def text(self):
        out=[]
        for c in self.children:
            if isinstance(c,str): out.append(c)
            elif c.tag not in ("script","style","svg"): out.append(c.text())
        return "".join(out)
    def find(self, pred):
        for c in self.children:
            if isinstance(c, Node):
                if pred(c): return c
                r = c.find(pred)
                if r: return r
        return None
    def findall(self, pred, out=None):
        out = [] if out is None else out
        for c in self.children:
            if isinstance(c, Node):
                if pred(c): out.append(c)
                c.findall(pred, out)
        return out

class P(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.root = Node("root"); self.stack=[self.root]
    def handle_starttag(self, tag, attrs):
        n = Node(tag, {k: (v or "") for k,v in attrs})
        self.stack[-1].children.append(n)
        if tag not in VOID: self.stack.append(n)
    def handle_startendtag(self, tag, attrs):
        self.stack[-1].children.append(Node(tag, {k:(v or "") for k,v in attrs}))
    def handle_endtag(self, tag):
        for i in range(len(self.stack)-1, 0, -1):
            if self.stack[i].tag == tag:
                del self.stack[i:]
                break
    def handle_data(self, data):
        self.stack[-1].children.append(data)

def parse(html):
    p=P(); p.feed(html); return p.root

def has_cls(n, *parts):
    c=n.cls()
    return all(p in c.split() for p in parts)

def inline(n):
    out=[]
    for c in n.children:
        if isinstance(c,str):
            out.append(c)
        else:
            t=c.tag
            if t in ("script","style","svg"): continue
            if t=="a":
                href=c.attrs.get("href","")
                txt=inline(c).strip()
                if href: out.append(f"[{txt}]({href})")
                else: out.append(txt)
            elif t=="em":
                out.append("*"+inline(c).strip()+"*")
            elif t=="strong":
                out.append("**"+inline(c).strip()+"**")
            elif t=="br":
                out.append(" ")
            else:
                out.append(inline(c))
    s="".join(out)
    s=re.sub(r"\s+"," ",s)
    return s.strip()

def clean(s):
    s=re.sub(r"\s+"," ",s).strip()
    return s

def is_label_p(n):
    return n.tag=="p" and "font-cinzel" in n.cls()

def is_callout_p(n):
    return n.tag=="p" and "rounded-lg" in n.cls() and "border-gold-500/20" in n.cls()

def conv_ul(n):
    """Return list of markdown lines for a ul."""
    lis=[c for c in n.children if isinstance(c,Node) and c.tag=="li"]
    if not lis: return []
    first=lis[0]
    # checklist: li.flex.gap-3 with badge span (font-mono)
    if "gap-3" in first.cls() and first.find(lambda x: x.tag=="span" and "font-mono" in x.cls()):
        lines=[]
        for li in lis:
            spans=[c for c in li.children if isinstance(c,Node) and c.tag=="span"]
            badge=clean(spans[0].text()) if spans else ""
            body=""
            if len(spans)>1:
                parts=[clean(inline(sp)) for sp in spans[1].children if isinstance(sp,Node)]
                name=clean(inline(spans[1].children[0])) if spans[1].children and isinstance(spans[1].children[0],Node) else ""
                rest=clean("".join(inline(sp) for sp in spans[1].children[1:])) if len(spans[1].children)>1 else ""
                body=(f"**{name}** {rest}" if name and rest else (f"**{name}**" if name else rest)).strip()
            lines.append(f"- [{badge}] {body}".strip())
        return lines
    # dot list: li with span.size-1.5
    if first.find(lambda x: x.tag=="span" and "size-1.5" in x.cls()):
        out=[]
        for li in lis:
            txt=clean(inline(li))
            out.append("- · "+txt)
        return out
    # plain bullets
    return ["- "+clean(inline(li)) for li in lis]

def conv_table(tbl):
    rows=[]
    for tr in tbl.findall(lambda x: x.tag=="tr"):
        cells=[c for c in tr.children if isinstance(c,Node) and c.tag in ("th","td")]
        if not cells: continue
        vals=[clean(inline(c)) for c in cells]
        rows.append("| "+" | ".join(vals)+" |")
    return rows

def conv_cards(div):
    lines=[":::cards"]
    for a in div.findall(lambda x: x.tag=="a"):
        href=a.attrs.get("href","")
        spans=[sp for sp in a.findall(lambda x: x.tag=="span")]
        parts=[]
        for sp in spans:
            c=sp.cls()
            if "block" in c or "inline-flex" in c:
                parts.append(clean(inline(sp)))
        if len(parts)>=3:
            title, sub, cta = parts[0], parts[1], parts[-1]
        elif len(parts)==2:
            title, sub, cta = parts[0], "", parts[1]
        else:
            title, sub, cta = clean(inline(a)), "", ""
        cta=cta.replace("↗","").strip()
        lines.append(f"- {title} | {sub} | {cta} | {href}")
    lines.append(":::")
    return lines

def conv_panel(div):
    # div.aion-panel mt-10 p-5 : h2 + ul links (or table)
    tbl=div.find(lambda x: x.tag=="table")
    if tbl: return conv_table(tbl)
    h=div.find(lambda x: x.tag in ("h2","h3"))
    title=clean(inline(h)) if h else ""
    ul=div.find(lambda x: x.tag=="ul")
    lines=[f":::sources {title}"]
    if ul:
        for li in [c for c in ul.children if isinstance(c,Node) and c.tag=="li"]:
            lines.append("- "+clean(inline(li)))
    lines.append(":::")
    return lines

def conv_body(n, out):
    for c in n.children:
        if not isinstance(c,Node): continue
        t=c.tag
        if t=="p":
            if is_callout_p(c):
                region=c.attrs.get("data-region","")
                txt=clean(inline(c))
                out.append(("> "+txt).strip())
            elif is_label_p(c):
                out.append("#### "+clean(inline(c)))
            else:
                txt=clean(inline(c))
                if txt: out.append(txt)
        elif t=="h3":
            out.append("### "+clean(inline(c)))
        elif t=="h2":
            out.append("## "+clean(inline(c)))
        elif t=="ul":
            out.extend(conv_ul(c))
        elif t=="ol":
            lis=[x for x in c.children if isinstance(x,Node) and x.tag=="li"]
            out.extend(f"{i+1}. {clean(inline(li))}" for i,li in enumerate(lis))
        elif t=="div":
            if "aion-panel" in c.cls():
                out.extend(conv_panel(c))
            elif "grid" in c.cls() and c.find(lambda x: x.tag=="a" and "aspect-video" in x.cls()):
                out.extend(conv_cards(c))
            else:
                conv_body(c, out)
        elif t=="table":
            out.extend(conv_table(c))
        elif t in ("section","article"):
            conv_body(c, out)

def extract(path):
    root=parse(open(path, encoding="utf-8").read())
    main=root.find(lambda x: x.tag=="main")
    art=main.find(lambda x: x.tag=="article") or main
    header=art.find(lambda x: x.tag=="header")
    eyebrow=header.find(lambda x: x.tag=="span" and "aion-eyebrow" in x.cls())
    h1=header.find(lambda x: x.tag=="h1")
    lead=header.find(lambda x: x.tag=="p" and "text-lg" in x.cls())
    upd=header.find(lambda x: x.tag=="p" and "Last updated" in x.text())
    meta={
        "eyebrow": clean(inline(eyebrow)) if eyebrow else "",
        "title": clean(inline(h1)) if h1 else "",
        "lead": clean(inline(lead)) if lead else "",
        "updated": clean(upd.text()).replace("Last updated:","").strip() if upd else "",
    }
    # breadcrumb
    nav=art.find(lambda x: x.tag=="nav")
    crumbs=[clean(inline(a)) for a in nav.findall(lambda x: x.tag=="a")] if nav else []
    meta["crumb"]=crumbs
    blocks=[]
    # pre-content callout (div.mt-6 before content root) + content root div.mt-10.space-y-10
    content=art.find(lambda x: x.tag=="div" and "space-y-10" in x.cls())
    pre=art.find(lambda x: x.tag=="div" and x.cls().strip()=="mt-6")
    if pre:
        conv_body(pre, blocks)
    if content:
        for sec in [c for c in content.children if isinstance(c,Node) and c.tag=="section"]:
            h2=sec.find(lambda x: x.tag=="h2")
            if h2: blocks.append("## "+clean(inline(h2)))
            body=sec.find(lambda x: x.tag=="div" and "space-y-3" in x.cls())
            if body: conv_body(body, blocks)
            else:
                # fallback: all children except h2
                tmp=Node("div"); tmp.children=[c for c in sec.children if c is not h2]
                conv_body(tmp, blocks)
    # Official sources panel (direct child of article, after content)
    src=art.find(lambda x: x.tag=="div" and "aion-panel" in x.cls() and x.find(lambda y: y.tag=="h2" and "Official sources" in y.text()))
    if src:
        blocks.extend(conv_panel(src))
    # FAQ
    faq=art.find(lambda x: x.tag=="div" and "mt-14" in x.cls() and x.find(lambda y: y.tag=="ul" and "space-y-6" in y.cls()))
    if faq:
        h=faq.find(lambda x: x.tag=="h2")
        blocks.append("## "+clean(inline(h)) if h else "## FAQ")
        ul=faq.find(lambda x: x.tag=="ul")
        blocks.append(":::faq")
        for li in [c for c in ul.children if isinstance(c,Node) and c.tag=="li"]:
            q=li.find(lambda x: x.tag=="h3"); a=li.find(lambda x: x.tag=="p")
            if q: blocks.append("### "+clean(inline(q)))
            if a: blocks.append(clean(inline(a)))
        blocks.append(":::")
    # keep exploring
    keep=art.find(lambda x: x.tag=="div" and "border-t" in x.cls() and x.find(lambda y: y.tag=="h2" and "Keep exploring" in y.text()))
    links=[]
    if keep:
        for a in keep.findall(lambda x: x.tag=="a"):
            links.append({"label": clean(inline(a)), "href": a.attrs.get("href","")})
    meta["keep"]=links
    blocks=[b for b in blocks if b.strip()]
    grouped=[]
    for b in blocks:
        if grouped:
            prev=grouped[-1]
            def kind(x):
                if x.startswith("| "): return "table"
                if x.startswith("- [Lv "): return "check"
                if x.startswith("- · "): return "dot"
                if x.startswith("- "): return "bullet"
                if re.match(r"^\d+\. ", x): return "ol"
                return None
            kp, kb = kind(prev), kind(b)
            if kp and kp==kb:
                grouped[-1]=prev+"\n"+b
                continue
        grouped.append(b)
    md="\n\n".join(grouped)+"\n"
    return meta, md

if __name__=="__main__":
    ref="/tmp/ref"
    out_en="/tmp/guides-build/en"
    os.makedirs(out_en, exist_ok=True)
    files=sorted(f for f in glob.glob(ref+"/*.html") if not os.path.basename(f).startswith("_") and os.path.basename(f) not in ("guides.html","leveling.html"))
    cat=[]
    for f in files:
        slug=os.path.basename(f)[:-5]
        meta, md=extract(f)
        open(f"{out_en}/{slug}.md","w",encoding="utf-8").write(md)
        meta["slug"]=slug
        cat.append(meta)
        print(f"{slug:32s} blocks={md.count(chr(10)+chr(10)):3d} chars={len(md):5d} eyebrow={meta['eyebrow']!r} updated={meta['updated']!r} keep={len(meta['keep'])}")
    json.dump(cat, open("/tmp/guides-build/catalog.en.json","w",encoding="utf-8"), ensure_ascii=False, indent=2)
