const ENTITY = { lt: "<", gt: ">", amp: "&", quot: '"', apos: "'" };
const decode = (s) => (s.includes("&") ? s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e) => { var _a; return (e[0] === "#" ? String.fromCodePoint(Math.min(e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10), 0x10ffff) || 32) : ((_a = ENTITY[e]) !== null && _a !== void 0 ? _a : m)); }) : s);
const ems = (text) => [...text].reduce((n, c) => n + (c > "\u2e7f" ? 1.05 : 0.6), 0);
const escapeHtml = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const SPACES = { "office:1.0": "office", "style:1.0": "style", "text:1.0": "text", "table:1.0": "table", "drawing:1.0": "draw", "xsl-fo-compatible:1.0": "fo", "svg-compatible:1.0": "svg", "presentation:1.0": "presentation", "chart:1.0": "chart", "datastyle:1.0": "number", "meta:1.0": "meta" };
function parseXml(source) {
    var _a;
    const root = { n: "", a: {}, c: [] }, stack = [root];
    let at = 0, here = root, other = null;
    const named = (name) => { if (!other)
        return name; const i = name.indexOf(":"); return i > 0 && other[name.slice(0, i)] ? other[name.slice(0, i)] + name.slice(i) : name; };
    while (at < source.length) {
        const open = source.indexOf("<", at);
        if (open < 0)
            break;
        if (open > at)
            here.c.push(decode(source.slice(at, open)));
        if (source.startsWith("<!--", open)) {
            at = source.indexOf("-->", open);
            at = at < 0 ? source.length : at + 3;
            continue;
        }
        if (source.startsWith("<![CDATA[", open)) {
            const end = source.indexOf("]]>", open);
            here.c.push(source.slice(open + 9, end < 0 ? undefined : end));
            at = end < 0 ? source.length : end + 3;
            continue;
        }
        let close = source.indexOf(">", open);
        if (close < 0)
            break;
        const first = source[open + 1];
        if (first === "?" || first === "!") {
            at = close + 1;
            continue;
        }
        if (first === "/") {
            if (stack.length > 1)
                stack.pop();
            here = stack[stack.length - 1];
            at = close + 1;
            continue;
        }
        while (((source.slice(open, close).split('"').length - 1) & 1) === 1) {
            const next = source.indexOf(">", close + 1);
            if (next < 0)
                break;
            close = next;
        }
        const empty = source[close - 1] === "/", tag = source.slice(open + 1, empty ? close - 1 : close), space = tag.search(/\s/);
        const node = { n: space < 0 ? tag : tag.slice(0, space), a: {}, c: [] };
        if (space > 0)
            for (const m of tag.slice(space).matchAll(/([^\s=]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g))
                node.a[m[1]] = decode((_a = m[2]) !== null && _a !== void 0 ? _a : m[3]);
        if (here === root)
            for (const [k, v] of Object.entries(node.a))
                if (k.startsWith("xmlns:")) {
                    const kind = v.replace("urn:oasis:names:tc:opendocument:xmlns:", ""), ours = SPACES[kind];
                    if (ours && ours !== k.slice(6))
                        (other !== null && other !== void 0 ? other : (other = {}))[k.slice(6)] = ours;
                }
        if (other) {
            node.n = named(node.n);
            node.a = Object.fromEntries(Object.entries(node.a).map(([k, v]) => [named(k), v]));
        }
        here.c.push(node);
        if (!empty) {
            stack.push(node);
            here = node;
        }
        at = close + 1;
    }
    return root;
}
const kids = (node, name) => (node ? node.c.filter((x) => x.n && (!name || x.n === name)) : []);
const kid = (node, name) => node === null || node === void 0 ? void 0 : node.c.find((x) => x.n === name);
const walk = (node, name, out = []) => { var _a; for (const x of (_a = node === null || node === void 0 ? void 0 : node.c) !== null && _a !== void 0 ? _a : [])
    if (x.n) {
        if (x.n === name)
            out.push(x);
        walk(x, name, out);
    } return out; };
const words = (node) => { var _a; return ((_a = node === null || node === void 0 ? void 0 : node.c) !== null && _a !== void 0 ? _a : []).map((x) => { var _a; return (typeof x === "string" ? x : x.n === "text:s" ? " ".repeat(+((_a = x.a["text:c"]) !== null && _a !== void 0 ? _a : 1) || 1) : x.n === "text:tab" ? "\t" : x.n === "text:line-break" ? "\n" : words(x)); }).join(""); };
const UNIT = { pt: 1, cm: 28.3465, mm: 2.83465, in: 72, inch: 72, px: 0.75, pc: 12, Q: 0.708661 };
const points = (v) => { var _a; const m = /^\s*(-?[\d.]+(?:e-?\d+)?)\s*(pt|cm|mm|in|inch|px|pc|Q)\s*$/i.exec(v !== null && v !== void 0 ? v : ""); return m ? +m[1] * ((_a = UNIT[m[2]]) !== null && _a !== void 0 ? _a : UNIT[m[2].toLowerCase()]) : /^\s*0+(\.0+)?\s*$/.test(v !== null && v !== void 0 ? v : "") ? 0 : null; };
const share = (v) => { const m = /^\s*(-?[\d.]+)%\s*$/.exec(v !== null && v !== void 0 ? v : ""); return m ? +m[1] / 100 : null; };
const color = (v) => (/^#[0-9a-f]{3,8}$/i.test(v !== null && v !== void 0 ? v : "") ? v : v === "transparent" ? "transparent" : null);
const dark = (c) => { const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i.exec(c !== null && c !== void 0 ? c : ""); return !!m && parseInt(m[1], 16) * 0.3 + parseInt(m[2], 16) * 0.59 + parseInt(m[3], 16) * 0.11 < 125; };
const round = (n) => Math.round(n * 1000) / 1000;
const link = (v) => (/^(https?:|mailto:|tel:)/i.test((v !== null && v !== void 0 ? v : "").trim()) ? v.trim() : /^#./.test(v !== null && v !== void 0 ? v : "") ? v : null);
const FAMILY = { roman: "serif", swiss: "sans-serif", modern: "monospace", script: "cursive", decorative: "fantasy", system: "system-ui" };
const LIKE = [[/^(liberation|nimbus|tex gyre)?\s*(serif|roman|termes)|times|georgia|cambria|caladea|garamond|book antiqua|palatino|linux libertine/i, "'Times New Roman',serif"], [/mono|courier|consolas|menlo/i, "Courier,monospace"], [/liberation sans|arial|helvetica|calibri|carlito|segoe|open sans|noto sans|dejavu sans|verdana|tahoma|roboto|lato/i, "Arial,Helvetica,sans-serif"]];
function odfPage(parts, options = {}) {
    var _a, _b, _c;
    const contentRoot = parseXml(parts.content), content = contentRoot.c.find((x) => x.n), styles = parts.styles ? parseXml(parts.styles).c.find((x) => x.n) : content;
    const body = kid(content, "office:body"), kindNode = kids(body)[0];
    if (!kindNode)
        throw new Error("no OpenDocument");
    const kind = kindNode.n === "office:spreadsheet" ? "sheet" : kindNode.n === "office:presentation" || kindNode.n === "office:drawing" ? "slides" : "text";
    const paper = !!options.paper;
    const own = new Map(), common = new Map(), forHeads = new Map(), defaults = new Map(), lists = new Map(), headLists = new Map(), fonts = new Map(), named = new Map(), layouts = new Map(), masters = new Map();
    const take = (box, into, intoLists) => {
        var _a, _b;
        for (const s of kids(box)) {
            if (s.n === "style:style")
                into.set(`${s.a["style:family"]}/${s.a["style:name"]}`, s);
            else if (s.n === "style:default-style")
                defaults.set(s.a["style:family"], s);
            else if (s.n === "text:list-style")
                intoLists.set(s.a["style:name"], s);
            else if (s.n === "text:outline-style")
                lists.set("", s);
            else if (s.n === "style:page-layout")
                layouts.set(s.a["style:name"], s);
            else if (((_a = s.n) === null || _a === void 0 ? void 0 : _a.startsWith("draw:")) && s.a["draw:name"])
                named.set(`${s.n}/${s.a["draw:name"]}`, s);
            else if (s.n === "table:table-template")
                named.set(`${s.n}/${(_b = s.a["table:name"]) !== null && _b !== void 0 ? _b : s.a["text:style-name"]}`, s);
        }
    };
    for (const doc of styles === content ? [content] : [styles, content]) {
        for (const f of kids(kid(doc, "office:font-face-decls"), "style:font-face"))
            fonts.set(f.a["style:name"], f);
        take(kid(doc, "office:styles"), common, lists);
        take(kid(doc, "office:automatic-styles"), doc === content ? own : forHeads, doc === content ? lists : headLists);
        for (const m of kids(kid(doc, "office:master-styles")))
            if (m.n === "style:master-page")
                masters.set(m.a["style:name"], m);
    }
    let inHead = false;
    const styleOf = (family, name) => { var _a, _b; return (name == null ? undefined : ((_b = (_a = (inHead ? forHeads : own).get(`${family}/${name}`)) !== null && _a !== void 0 ? _a : common.get(`${family}/${name}`)) !== null && _b !== void 0 ? _b : own.get(`${family}/${name}`))); };
    const chains = new Map();
    const chain = (family, name) => {
        const key = `${inHead ? "h" : ""}${family}/${name}`;
        let out = chains.get(key);
        if (out)
            return out;
        out = [];
        const seen = new Set();
        for (let s = styleOf(family, name); s && !seen.has(s); s = styleOf(family, s.a["style:parent-style-name"])) {
            seen.add(s);
            out.unshift(s);
        }
        const base = defaults.get(family === "presentation" ? "graphic" : family);
        if (base)
            out.unshift(base);
        chains.set(key, out);
        return out;
    };
    const props = (family, name, which, from = chain(family, name)) => {
        const out = {};
        let size = null;
        for (const s of from)
            for (const p of kids(s, `style:${which}-properties`)) {
                if (p.a["fo:color"] && !p.a["style:use-window-font-color"])
                    delete out["style:use-window-font-color"];
                for (const [k, v] of Object.entries(p.a)) {
                    if (k === "fo:font-size" && share(v) != null) {
                        size = (size !== null && size !== void 0 ? size : 12) * share(v);
                        out[k] = `${size}pt`;
                    }
                    else {
                        if (k === "fo:font-size")
                            size = points(v);
                        out[k] = v;
                    }
                }
            }
        return out;
    };
    const layoutOf = (master) => {
        var _a, _b;
        const l = kid(layouts.get(master === null || master === void 0 ? void 0 : master.a["style:page-layout-name"]), "style:page-layout-properties"), a = (_a = l === null || l === void 0 ? void 0 : l.a) !== null && _a !== void 0 ? _a : {}, all = (_b = points(a["fo:margin"])) !== null && _b !== void 0 ? _b : 56;
        const m = (s) => { var _a; return Math.min((_a = points(a[`fo:margin-${s}`])) !== null && _a !== void 0 ? _a : all, 170); };
        return { width: points(a["fo:page-width"]) || (kind === "slides" ? 793.7 : 595.3), height: points(a["fo:page-height"]) || (kind === "slides" ? 595.3 : 841.9), top: m("top"), right: m("right"), bottom: m("bottom"), left: m("left") };
    };
    const firstMaster = () => {
        var _a;
        for (const p of walk(kindNode, "text:p").concat(walk(kindNode, "text:h"), walk(kindNode, "table:table")).slice(0, 400)) {
            const s = styleOf(p.n === "table:table" ? "table" : "paragraph", p.a[p.n === "table:table" ? "table:style-name" : "text:style-name"]);
            if (s === null || s === void 0 ? void 0 : s.a["style:master-page-name"])
                return masters.get(s.a["style:master-page-name"]);
            if (p.n !== "table:table")
                break;
        }
        return (_a = masters.get("Standard")) !== null && _a !== void 0 ? _a : masters.values().next().value;
    };
    const master = kind === "slides" ? masters.get((_a = walk(kindNode, "draw:page")[0]) === null || _a === void 0 ? void 0 : _a.a["draw:master-page-name"]) : firstMaster();
    const page = layoutOf(master);
    let across = page.width;
    const size = kind === "slides" ? (n) => `${round((n / across) * 100)}cqw` : (n) => `${round(n)}pt`;
    const pictures = new Set();
    const picture = (href) => { const name = decodeURI(String(href).replace(/^\.\//, "").replace(/%(?![0-9a-f]{2})/gi, "%25")); if (/^[a-z]+:|^\/|\.\./i.test(name))
        return null; pictures.add(name); return `odf-file:${encodeURIComponent(name).replace(/[()']/g, (c) => "%" + c.charCodeAt(0).toString(16))}`; };
    const font = (p) => {
        var _a, _b, _c, _d, _e, _f, _g;
        const face = fonts.get(p["style:font-name"]), name = ((_c = (_b = (_a = face === null || face === void 0 ? void 0 : face.a["svg:font-family"]) !== null && _a !== void 0 ? _a : p["fo:font-family"]) !== null && _b !== void 0 ? _b : p["style:font-name"]) !== null && _c !== void 0 ? _c : "").split(";")[0].replace(/['"]/g, "").trim();
        if (!name)
            return null;
        const safe = name.replace(/[^\p{L}\p{N} _-]/gu, ""), like = (_g = (_e = (_d = LIKE.find(([r]) => r.test(name))) === null || _d === void 0 ? void 0 : _d[1]) !== null && _e !== void 0 ? _e : FAMILY[(_f = face === null || face === void 0 ? void 0 : face.a["style:font-family-generic"]) !== null && _f !== void 0 ? _f : p["style:font-family-generic"]]) !== null && _g !== void 0 ? _g : "sans-serif";
        return `'${safe}',${like}`;
    };
    const border = (v) => { var _a, _b, _c; if (!v)
        return null; if (/^(none|hidden)|^0\w*\s/.test(v))
        return "none"; const m = /(-?[\d.]+\w+)\s+(\w+)(?:\s+(#\w+))?/.exec(v); if (!m)
        return null; const kinds = { solid: "solid", double: "double", dotted: "dotted", dashed: "dashed", "fine-dashed": "dashed", groove: "groove", ridge: "ridge", inset: "inset", outset: "outset" }; const w = (_a = points(m[1])) !== null && _a !== void 0 ? _a : 0.75; return `${kind === "slides" ? size(w) : `${Math.max(round(w), 0.75)}pt`} ${(_b = kinds[m[2]]) !== null && _b !== void 0 ? _b : "solid"} ${(_c = color(m[3])) !== null && _c !== void 0 ? _c : "#000"}`; };
    const boxCss = (p) => {
        let out = "";
        const bg = color(p["fo:background-color"]);
        if (bg)
            out += `background-color:${bg};${dark(bg) ? "color:#fff;" : ""}`;
        const all = border(p["fo:border"]);
        if (all)
            out += `border:${all};`;
        for (const s of ["top", "right", "bottom", "left"]) {
            const b = border(p[`fo:border-${s}`]);
            if (b)
                out += `border-${s}:${b};`;
        }
        const pad = points(p["fo:padding"]);
        if (pad != null)
            out += `padding:${size(pad)};`;
        for (const s of ["top", "right", "bottom", "left"]) {
            const v = points(p[`fo:padding-${s}`]);
            if (v != null)
                out += `padding-${s}:${size(v)};`;
        }
        return out;
    };
    const textCss = (p) => {
        var _a, _b, _c;
        let out = "";
        const f = font(p);
        if (f)
            out += `font-family:${f};`;
        const s = points(p["fo:font-size"]);
        if (s)
            out += `font-size:${size(s)};`;
        const c = color(p["fo:color"]);
        if (c && p["style:use-window-font-color"] !== "true")
            out += `color:${c};`;
        if (p["fo:font-weight"])
            out += `font-weight:${/^(bold|[6-9]00)$/.test(p["fo:font-weight"]) ? "bold" : "normal"};`;
        if (p["fo:font-style"])
            out += `font-style:${/italic|oblique/.test(p["fo:font-style"]) ? "italic" : "normal"};`;
        const line = p["style:text-underline-style"], through = (_a = p["style:text-line-through-style"]) !== null && _a !== void 0 ? _a : (p["style:text-line-through-type"] && p["style:text-line-through-type"] !== "none" ? "solid" : undefined);
        if (line || through) {
            const on = [line && line !== "none" ? "underline" : "", through && through !== "none" ? "line-through" : ""].filter(Boolean).join(" ");
            out += `text-decoration:${on || "none"}${on && line && line !== "none" ? (p["style:text-underline-type"] === "double" ? " double" : (_b = { dotted: " dotted", dash: " dashed", wave: " wavy" }[line]) !== null && _b !== void 0 ? _b : "") : ""};`;
        }
        const place = p["style:text-position"];
        if (place && !/^0%/.test(place)) {
            const up = /^super/.test(place) || parseFloat(place) > 0;
            if (/^(super|sub)/.test(place) || parseFloat(place))
                out += `vertical-align:${up ? "super" : "sub"};font-size:.62em;line-height:0;`;
        }
        const bg = color(p["fo:background-color"]);
        if (bg)
            out += `background-color:${bg};`;
        if (/^(uppercase|lowercase|capitalize)$/.test((_c = p["fo:text-transform"]) !== null && _c !== void 0 ? _c : ""))
            out += `text-transform:${p["fo:text-transform"]};`;
        if (p["fo:font-variant"] === "small-caps")
            out += "font-variant:small-caps;";
        const gap = points(p["fo:letter-spacing"]);
        if (gap)
            out += `letter-spacing:${size(gap)};`;
        if (p["text:display"] === "none")
            out += "display:none;";
        return out;
    };
    const paraCss = (p) => {
        var _a, _b;
        let out = "";
        const align = { start: "start", end: "end", left: "left", right: "right", center: "center", justify: "justify" }[p["fo:text-align"]];
        if (align)
            out += `text-align:${align};`;
        for (const s of ["top", "bottom", "left", "right"]) {
            const v = points((_a = p[`fo:margin-${s}`]) !== null && _a !== void 0 ? _a : p["fo:margin"]);
            if (v != null)
                out += `margin-${s}:${size(kind === "text" && (s === "left" || s === "right") && !paper ? Math.min(v, 90) : v)};`;
        }
        const indent = points(p["fo:text-indent"]);
        if (indent)
            out += `text-indent:${size(indent)};`;
        const high = share(p["fo:line-height"]), fixed = points(p["fo:line-height"]);
        if (high)
            out += `line-height:${round(high * 1.17)};`;
        else if (fixed)
            out += `line-height:${size(fixed)};`;
        if (p["fo:break-before"] === "page")
            out += "break-before:page;";
        if (p["fo:break-after"] === "page")
            out += "break-after:page;";
        if (p["fo:keep-with-next"] === "always")
            out += "break-after:avoid;";
        if (p["fo:keep-together"] === "always")
            out += "break-inside:avoid;";
        if (/^rl/.test((_b = p["style:writing-mode"]) !== null && _b !== void 0 ? _b : ""))
            out += "direction:rtl;";
        return out + boxCss(p);
    };
    const rules = new Map();
    let css = "";
    const cls = (declared) => { if (!declared)
        return ""; let c = rules.get(declared); if (!c) {
        c = `s${rules.size.toString(36)}`;
        rules.set(declared, c);
        css += `.${c}{${declared}}\n`;
    } return c; };
    const attr = (...names) => { const c = names.filter(Boolean).join(" "); return c ? ` class="${c}"` : ""; };
    const paraClasses = new Map();
    const paraClass = (name) => { const key = `${inHead ? "h" : ""}${name}`; if (!paraClasses.has(key))
        paraClasses.set(key, cls(paraCss(props("paragraph", name, "paragraph")) + textCss(props("paragraph", name, "text")))); return paraClasses.get(key); };
    const spanClass = (name) => cls(textCss(props("text", name, "text", chain("text", name).filter((s) => s.n === "style:style"))));
    const notes = [];
    const heads = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0], plain = [];
    const numeral = (n, how) => {
        if (how === "a" || how === "A") {
            let s = "";
            for (let i = n; i > 0; i = Math.floor((i - 1) / 26))
                s = String.fromCharCode(97 + ((i - 1) % 26)) + s;
            return how === "A" ? s.toUpperCase() : s;
        }
        if (how === "i" || how === "I") {
            let s = "", i = Math.min(n, 3999);
            for (const [v, r] of [[1000, "m"], [900, "cm"], [500, "d"], [400, "cd"], [100, "c"], [90, "xc"], [50, "l"], [40, "xl"], [10, "x"], [9, "ix"], [5, "v"], [4, "iv"], [1, "i"]])
                while (i >= v) {
                    s += r;
                    i -= v;
                }
            return how === "I" ? s.toUpperCase() : s;
        }
        return how === "1" ? String(n) : how ? String(n) : "";
    };
    const levelOf = (style, depth) => kids(style).find((l) => +l.a["text:level"] === depth);
    const label = (style, depth, counts) => {
        var _a, _b, _c, _d, _e, _f, _g, _h, _j;
        const l = levelOf(style, depth);
        if (!l)
            return "";
        if (l.n === "text:list-level-style-bullet") {
            const c = (_a = l.a["text:bullet-char"]) !== null && _a !== void 0 ? _a : "•", code = (_b = c.codePointAt(0)) !== null && _b !== void 0 ? _b : 0;
            return code >= 0xe000 && code <= 0xf8ff ? ((_c = { 0xf0a7: "▪", 0xf0d8: "➢", 0xf0fc: "✓", 0xf076: "❖", 0xf0e0: "→", 0xf06f: "o", 0xf0a8: "◻", 0xf02d: "–" }[code]) !== null && _c !== void 0 ? _c : "•") : c;
        }
        if (l.n === "text:list-level-style-image")
            return "•";
        const show = Math.max(1, Math.min(depth, +((_d = l.a["text:display-levels"]) !== null && _d !== void 0 ? _d : 1) || 1));
        if (!l.a["style:num-format"])
            return ((_e = l.a["style:num-prefix"]) !== null && _e !== void 0 ? _e : "") + ((_f = l.a["style:num-suffix"]) !== null && _f !== void 0 ? _f : "");
        const said = [];
        for (let d = depth - show + 1; d <= depth; d++) {
            const f = (_g = levelOf(style, d)) === null || _g === void 0 ? void 0 : _g.a["style:num-format"];
            if (f)
                said.push(numeral(counts[d] || 1, f));
        }
        return ((_h = l.a["style:num-prefix"]) !== null && _h !== void 0 ? _h : "") + said.join(".") + ((_j = l.a["style:num-suffix"]) !== null && _j !== void 0 ? _j : "");
    };
    const seenLists = new Map(), lastOf = new Map();
    const inline = (node) => {
        var _a, _b, _c, _d, _e, _f;
        let out = "";
        for (const x of node.c) {
            if (typeof x === "string") {
                out += escapeHtml(x.replace(/[\t\r\n ]+/g, " "));
                continue;
            }
            switch (x.n) {
                case "text:span": {
                    const c = spanClass(x.a["text:style-name"]);
                    out += c ? `<span class="${c}">${inline(x)}</span>` : inline(x);
                    break;
                }
                case "text:s":
                    out += "&nbsp;".repeat(Math.min(+((_a = x.a["text:c"]) !== null && _a !== void 0 ? _a : 1) || 1, 400)).replace(/&nbsp;$/, " ");
                    break;
                case "text:tab":
                    out += '<span class="tab">\t</span>';
                    break;
                case "text:line-break":
                    out += "<br>";
                    break;
                case "text:a":
                case "draw:a": {
                    const to = link(x.a["xlink:href"]);
                    out += to ? `<a href="${escapeHtml(to[0] === "#" ? "#" + encodeURIComponent(to.slice(1).replace(/\|.*$/, "")) : to)}">${inline(x)}</a>` : inline(x);
                    break;
                }
                case "text:bookmark":
                case "text:bookmark-start":
                case "text:reference-mark":
                case "text:reference-mark-start":
                    out += `<a id="${escapeHtml(encodeURIComponent((_b = x.a["text:name"]) !== null && _b !== void 0 ? _b : ""))}"></a>`;
                    break;
                case "text:note": {
                    const mark = words(kid(x, "text:note-citation")) || String(notes.length + 1), n = notes.push(null);
                    notes[n - 1] = `<div class="note"><a id="n${n}" href="#c${n}">${escapeHtml(mark)}</a><div>${blocks((_c = kid(x, "text:note-body")) !== null && _c !== void 0 ? _c : { c: [] })}</div></div>`;
                    out += `<sup class="cite"><a id="c${n}" href="#n${n}">${escapeHtml(mark)}</a></sup>`;
                    break;
                }
                case "text:ruby":
                    out += `<ruby>${inline((_d = kid(x, "text:ruby-base")) !== null && _d !== void 0 ? _d : { c: [] })}<rt>${inline((_e = kid(x, "text:ruby-text")) !== null && _e !== void 0 ? _e : { c: [] })}</rt></ruby>`;
                    break;
                case "text:page-number":
                    out += slide ? String(slide) : `<span class="pn">${escapeHtml(words(x))}</span>`;
                    break;
                case "text:page-count":
                    out += slide ? escapeHtml(words(x)) : `<span class="pc">${escapeHtml(words(x))}</span>`;
                    break;
                case "presentation:footer":
                case "presentation:header":
                case "presentation:date-time":
                    out += escapeHtml((_f = said[x.n]) !== null && _f !== void 0 ? _f : "");
                    break;
                case "text:number":
                case "office:annotation":
                case "office:annotation-end":
                case "text:soft-page-break":
                case "text:change":
                case "text:change-start":
                case "text:change-end":
                case "text:tracked-changes":
                case "office:event-listeners":
                case "text:alphabetical-index-mark":
                case "text:toc-mark":
                case "text:user-index-mark": break;
                case "text:hidden-text":
                case "text:hidden-paragraph": break;
                default: out += x.n.startsWith("draw:") || x.n === "dr3d:scene" ? shape(x, true) : inline(x);
            }
        }
        return out;
    };
    const paragraph = (x, extra = "") => {
        var _a, _b, _c;
        const c = paraClass((_a = x.a["text:style-name"]) !== null && _a !== void 0 ? _a : x.a["text:cond-style-name"]), inside = inline(x);
        if (!inHead)
            plain.push(words(x));
        if (x.n === "text:h") {
            const level = Math.max(1, Math.min(10, +((_b = x.a["text:outline-level"]) !== null && _b !== void 0 ? _b : 1) || 1)), outline = lists.get("");
            let mark = "";
            if (!extra && outline && x.a["text:is-list-header"] !== "true" && inside.trim()) {
                heads[level]++;
                heads.fill(0, level + 1);
                if ((_c = levelOf(outline, level)) === null || _c === void 0 ? void 0 : _c.a["style:num-format"])
                    mark = `${escapeHtml(label(outline, level, heads))} `;
            }
            return `<h${Math.min(level, 6)}${attr(c)} dir="auto">${mark}${inside || "<br>"}</h${Math.min(level, 6)}>`;
        }
        return `<div${attr("p", c)}${kind === "text" && inside.includes('class="tab"') ? stopsOf(x.a["text:style-name"]) : ""} dir="auto">${inside || "<br>"}</div>`;
    };
    const stopsOf = (name) => { var _a; let stops = null; for (const s of chain("paragraph", name)) {
        const t = kid(kid(s, "style:paragraph-properties"), "style:tab-stops");
        if (t)
            stops = kids(t, "style:tab-stop");
    } const from = (_a = points(props("paragraph", name, "paragraph")["fo:margin-left"])) !== null && _a !== void 0 ? _a : 0, all = (stops !== null && stops !== void 0 ? stops : []).map((t) => { var _a; return [points(t.a["style:position"]), (_a = { right: "r", center: "c", char: "r" }[t.a["style:type"]]) !== null && _a !== void 0 ? _a : "l"]; }).filter(([n]) => n != null).sort((a, b) => a[0] - b[0]); return all.length ? ` data-tabs="${all.map(([n, k]) => `${k}${round(n + from)}`).join(" ")}"` : ""; };
    const list = (x, depth, styleName, counts) => {
        var _a, _b, _c, _d, _e, _f, _g, _h, _j, _k, _l, _m, _o, _p, _q, _r, _s, _t;
        const name = (_a = x.a["text:style-name"]) !== null && _a !== void 0 ? _a : styleName, style = (_c = (_b = (inHead ? headLists.get(name) : null)) !== null && _b !== void 0 ? _b : lists.get(name)) !== null && _c !== void 0 ? _c : boxList;
        if (!counts) {
            const before = (_d = seenLists.get(x.a["text:continue-list"])) !== null && _d !== void 0 ? _d : (x.a["text:continue-numbering"] === "true" ? lastOf.get(name) : null);
            counts = before ? [...before] : new Array(12).fill(0);
            if (x.a["xml:id"])
                seenLists.set(x.a["xml:id"], counts);
            lastOf.set(name, counts);
        }
        const l = levelOf(style, Math.min(depth, 10)), place = kid(l, "style:list-level-properties"), a = (_e = place === null || place === void 0 ? void 0 : place.a) !== null && _e !== void 0 ? _e : {}, mode = (_f = kid(place, "style:list-level-label-alignment")) === null || _f === void 0 ? void 0 : _f.a;
        let left, gap;
        if (mode) {
            const m = (_g = points(mode["fo:margin-left"])) !== null && _g !== void 0 ? _g : 18 * depth, i = (_h = points(mode["fo:text-indent"])) !== null && _h !== void 0 ? _h : -18;
            gap = Math.max(-i, 0);
            left = m + Math.min(i, 0);
        }
        else {
            left = (_j = points(a["text:space-before"])) !== null && _j !== void 0 ? _j : (l ? 0 : 18 * (depth - 1));
            gap = ((_k = points(a["text:min-label-width"])) !== null && _k !== void 0 ? _k : 18) + ((_l = points(a["text:min-label-distance"])) !== null && _l !== void 0 ? _l : 0);
        }
        if (!(mode === null || mode === void 0 ? void 0 : mode["fo:margin-left"]) && kind !== "slides")
            left = Math.max(left, 0);
        const start = +((_m = l === null || l === void 0 ? void 0 : l.a["text:start-value"]) !== null && _m !== void 0 ? _m : 1);
        let out = "", fresh = counts[depth] === 0;
        for (const item of kids(x)) {
            if (item.n !== "text:list-item" && item.n !== "text:list-header")
                continue;
            const inside = kids(item), first = inside.find((k) => k.n !== "text:number" && k.n !== "text:soft-page-break"), counted = item.n === "text:list-item" && first && first.n !== "text:list";
            if (counted) {
                counts[depth] = item.a["text:start-value"] ? +item.a["text:start-value"] : fresh ? start : counts[depth] + 1;
                fresh = false;
                counts.fill(0, depth + 1);
            }
            const mark = counted ? label(style, Math.min(depth, 10), counts) : "";
            let row = "", began = false;
            for (const k of inside) {
                if (k.n === "text:list") {
                    if (row) {
                        out += row;
                        row = "";
                    }
                    out += list(k, depth + 1, name, counts);
                }
                else if (k.n === "text:p" || k.n === "text:h") {
                    const look = first && !began && mark ? props("text", l === null || l === void 0 ? void 0 : l.a["text:style-name"], "text", (l === null || l === void 0 ? void 0 : l.a["text:style-name"]) ? chain("text", l.a["text:style-name"]) : []) : null, bullet = (l === null || l === void 0 ? void 0 : l.n) === "text:list-level-style-bullet";
                    const lead = props("paragraph", k.a["text:style-name"], "text"), size1 = (_o = points(lead["fo:font-size"])) !== null && _o !== void 0 ? _o : points(props("text", (_p = kid(k, "text:span")) === null || _p === void 0 ? void 0 : _p.a["text:style-name"], "text")["fo:font-size"]);
                    const base = Object.fromEntries(Object.entries(lead).filter(([key]) => key === "fo:color" || (!bullet && /^(style:font-name|fo:font-(family|weight|style))$/.test(key))));
                    const own1 = look ? textCss({ ...base, ...(size1 ? { "fo:font-size": `${size1 * ((_r = share((_q = kid(l, "style:text-properties")) === null || _q === void 0 ? void 0 : _q.a["fo:font-size"])) !== null && _r !== void 0 ? _r : 1)}pt` } : {}), ...Object.fromEntries(Object.entries({ ...look, ...((_t = (_s = kid(l, "style:text-properties")) === null || _s === void 0 ? void 0 : _s.a) !== null && _t !== void 0 ? _t : {}) }).filter(([key]) => !(bullet && /font-(name|family)/.test(key)) && key !== "fo:font-size")) }) : "";
                    out += `<div class="li ${cls(`margin-left:${size(Math.max(left, 0))};`)}"><span${attr("m", cls(`min-width:${size(gap)};`), cls(own1))}>${escapeHtml(began ? "" : mark)}</span>${paragraph(k, "li")}</div>`;
                    began = true;
                }
                else
                    out += block(k);
            }
            out += row;
        }
        return out;
    };
    let boxList = null;
    const block = (x) => {
        var _a, _b, _c, _d;
        switch (x.n) {
            case "text:p":
            case "text:h": return paragraph(x);
            case "text:list": return list(x, 1, null, null);
            case "table:table": return table(x);
            case "text:section": {
                if (x.a["text:display"] === "none")
                    return "";
                const c = +((_b = (_a = kid(kid(styleOf("section", x.a["text:style-name"]), "style:section-properties"), "style:columns")) === null || _a === void 0 ? void 0 : _a.a["fo:column-count"]) !== null && _b !== void 0 ? _b : 1);
                return `<div${attr(c > 1 ? cls(`column-count:${Math.min(c, 4)};${paper ? "" : "column-width:210pt;"}column-gap:18pt;`) : "")}>${blocks(x)}</div>`;
            }
            case "text:table-of-content":
            case "text:illustration-index":
            case "text:table-index":
            case "text:object-index":
            case "text:user-index":
            case "text:alphabetical-index":
            case "text:bibliography": return `<div class="toc">${blocks((_c = kid(x, "text:index-body")) !== null && _c !== void 0 ? _c : { c: [] })}</div>`;
            case "text:index-title":
            case "text:numbered-paragraph":
            case "text:deletion": return x.n === "text:deletion" ? "" : blocks(x);
            case "text:tracked-changes":
            case "text:sequence-decls":
            case "text:variable-decls":
            case "text:user-field-decls":
            case "office:forms":
            case "table:calculation-settings":
            case "text:soft-page-break":
            case "table:shapes": return "";
            default: return ((_d = x.n) === null || _d === void 0 ? void 0 : _d.startsWith("draw:")) ? shape(x, false) : "";
        }
    };
    const blocks = (node) => kids(node).map(block).join("");
    const columnsOf = (t) => { const out = []; const go = (n) => { var _a, _b; for (const c of kids(n)) {
        if (c.n === "table:table-column") {
            const w = props("table-column", c.a["table:style-name"], "table-column"), many = Math.min(+((_a = c.a["table:number-columns-repeated"]) !== null && _a !== void 0 ? _a : 1) || 1, 1024 - out.length);
            for (let i = 0; i < many; i++)
                out.push({ width: points(w["style:column-width"]), rel: parseFloat(w["style:rel-column-width"]) || 0, cell: c.a["table:default-cell-style-name"], hidden: /collapse|filter/.test((_b = c.a["table:visibility"]) !== null && _b !== void 0 ? _b : "") });
        }
        else if (/^table:table-(header-)?columns$|column-group$/.test(c.n))
            go(c);
    } }; go(t); return out; };
    const rowsOf = (t, head = false, out = []) => { for (const r of kids(t)) {
        if (r.n === "table:table-row")
            out.push([r, head]);
        else if (/^table:(table-rows|table-row-group)$/.test(r.n))
            rowsOf(r, head, out);
        else if (r.n === "table:table-header-rows")
            rowsOf(r, true, out);
    } return out; };
    const cellClass = (name, more = "") => { const p = props("table-cell", name, "table-cell"), v = { middle: "middle", bottom: "bottom", top: "top" }[p["style:vertical-align"]]; return cls(boxCss(p) + (v ? `vertical-align:${v};` : "") + more); };
    const design = (t, r, c, rows, cols) => {
        const d = named.get(`table:table-template/${t.a["table:template-name"]}`), on = (k) => t.a[`table:use-${k}-styles`] === "true", from = (k) => { var _a; return (_a = kid(d, `table:${k}`)) === null || _a === void 0 ? void 0 : _a.a["table:style-name"]; };
        if (!d)
            return null;
        return (on("first-row") && r === 0 && from("first-row")) || (on("last-row") && r === rows - 1 && from("last-row")) || (on("first-column") && c === 0 && from("first-column")) || (on("last-column") && c === cols - 1 && from("last-column")) || (on("banding-rows") && from(r % 2 === (on("first-row") ? 1 : 0) ? "odd-rows" : "even-rows")) || (on("banding-columns") && from(c % 2 ? "even-columns" : "odd-columns")) || from("body") || null;
    };
    const slideCell = (names) => {
        var _a;
        const all = {}, texts = {}, para = {};
        for (const n of names)
            for (const f of ["table-cell", "graphic"])
                if (n && styleOf(f, n)) {
                    Object.assign(all, props(f, n, "graphic", chain(f, n)), props(f, n, "table-cell", chain(f, n)));
                    Object.assign(texts, props(f, n, "text", chain(f, n)));
                    Object.assign(para, props(f, n, "paragraph", chain(f, n)));
                    break;
                }
        const v = { middle: "middle", bottom: "bottom", top: "top" }[(_a = all["draw:textarea-vertical-align"]) !== null && _a !== void 0 ? _a : all["style:vertical-align"]], fill = fillCss(all), edges = { ...all, ...Object.fromEntries(Object.entries(para).filter(([k]) => /^fo:border/.test(k))) };
        if (all["draw:fill"])
            delete edges["fo:background-color"];
        return cls(boxCss(edges) + fill + (all["draw:fill"] === "solid" && dark(all["draw:fill-color"]) ? "color:#fff;" : "") + textCss(texts) + (para["fo:text-align"] ? paraCss({ "fo:text-align": para["fo:text-align"] }) : "") + (v ? `vertical-align:${v};` : ""));
    };
    const table = (t) => {
        var _a, _b, _c, _d, _e, _f, _g, _h, _j;
        const cols = columnsOf(t).filter((c) => !c.hidden), sum = cols.reduce((n, c) => { var _a; return n + ((_a = c.width) !== null && _a !== void 0 ? _a : 0); }, 0), p = props("table", t.a["table:style-name"], "table"), wide = (_a = points(p["style:width"])) !== null && _a !== void 0 ? _a : sum;
        const align = (_b = { center: "margin-left:auto;margin-right:auto;", right: "margin-left:auto;" }[p["table:align"]]) !== null && _b !== void 0 ? _b : "", bg = color(p["fo:background-color"]);
        let rows = "", y = -1;
        const lines = rowsOf(t);
        for (const [r, head] of lines) {
            let cells = "", x = -1;
            y++;
            for (const c of kids(r))
                if (++x >= 0 && c.n === "table:table-cell") {
                    const n = +((_c = c.a["table:number-columns-spanned"]) !== null && _c !== void 0 ? _c : 1), m = +((_d = c.a["table:number-rows-spanned"]) !== null && _d !== void 0 ? _d : 1);
                    for (let i = 0; i < Math.min(+((_e = c.a["table:number-columns-repeated"]) !== null && _e !== void 0 ? _e : 1) || 1, 64); i++)
                        cells += `<${head ? "th" : "td"}${n > 1 ? ` colspan="${n}"` : ""}${m > 1 ? ` rowspan="${m}"` : ""}${attr(kind === "slides" ? slideCell([design(t, y, x, lines.length, cols.length), (_f = r.a["table:default-cell-style-name"]) !== null && _f !== void 0 ? _f : (_g = cols[x]) === null || _g === void 0 ? void 0 : _g.cell, c.a["table:style-name"]]) : cellClass(c.a["table:style-name"]))}>${blocks(c)}</${head ? "th" : "td"}>`;
                }
            const row = props("table-row", r.a["table:style-name"], "table-row"), high = points((_h = row["style:min-row-height"]) !== null && _h !== void 0 ? _h : row["style:row-height"]), back = color(row["fo:background-color"]);
            const one = `<tr${attr(cls((high && high > 14 ? `height:${size(high)};` : "") + (back ? `background-color:${back};` : "")))}>${cells}</tr>`;
            rows += one.repeat(Math.min(+((_j = r.a["table:number-rows-repeated"]) !== null && _j !== void 0 ? _j : 1) || 1, 200));
        }
        const rel = cols.reduce((n, c) => n + c.rel, 0), group = cols.length ? `<colgroup>${cols.map((c) => { var _a; return `<col style="width:${round(sum ? (((_a = c.width) !== null && _a !== void 0 ? _a : 0) / sum) * 100 : rel ? (c.rel / rel) * 100 : 100 / cols.length)}%">`; }).join("")}</colgroup>` : "";
        const full = kind === "slides" ? "width:100%;height:100%;" : `width:${wide && wide < page.width * 0.7 ? size(wide) : "100%"};max-width:100%;${!paper && cols.length > 4 ? `min-width:${cols.length * 62}pt;` : ""}`;
        const before = points(p["fo:margin-top"]), after = points(p["fo:margin-bottom"]);
        return `<div class="tw"><table class="t ${cls(full + align + (bg ? `background-color:${bg};` : "") + (before ? `margin-top:${size(before)};` : "") + (after ? `margin-bottom:${size(after)};` : ""))}">${group}<tbody>${rows}</tbody></table></div>`;
    };
    const MOST_ROWS = paper ? 3000 : 4000, MOST_COLUMNS = 256;
    const letters = (n) => { let s = ""; for (n++; n > 0; n = Math.floor((n - 1) / 26))
        s = String.fromCharCode(65 + ((n - 1) % 26)) + s; return s; };
    const sheet = (t) => {
        var _a, _b, _c, _d, _e, _f, _g, _h, _j, _k, _l, _m, _o, _p, _q, _r;
        const cols = columnsOf(t), rows = [];
        let last = 0, cut = false, number = 0;
        const pics = [];
        for (const [r] of rowsOf(t)) {
            const many = +((_a = r.a["table:number-rows-repeated"]) !== null && _a !== void 0 ? _a : 1) || 1, cells = [];
            let at = 0, filled = false;
            for (const c of kids(r)) {
                if (c.n !== "table:table-cell" && c.n !== "table:covered-table-cell")
                    continue;
                const n = +((_b = c.a["table:number-columns-repeated"]) !== null && _b !== void 0 ? _b : 1) || 1, full = c.c.some((x) => x.n && x.n !== "office:annotation");
                if (full) {
                    filled = true;
                    last = Math.max(last, Math.min(at + n, MOST_COLUMNS));
                }
                for (const f of walk(c, "draw:frame"))
                    pics.push(f);
                cells.push([c, at, n, full]);
                at += n;
            }
            if (!filled && many > 60) {
                number += many;
                rows.push([number - many + 1, null, null, 0]);
                continue;
            }
            const hidden = /collapse|filter/.test((_c = r.a["table:visibility"]) !== null && _c !== void 0 ? _c : "");
            if (!hidden)
                for (let i = 0; i < Math.min(many, filled ? MOST_ROWS : 60); i++) {
                    if (rows.length >= MOST_ROWS) {
                        cut = true;
                        break;
                    }
                    rows.push([number + i + 1, r, cells, filled ? 1 : 0]);
                }
            number += many;
            if (cut)
                break;
        }
        while (rows.length && !rows[rows.length - 1][3])
            rows.pop();
        const shown = [];
        for (let i = 0; i < last; i++)
            if (!((_d = cols[i]) === null || _d === void 0 ? void 0 : _d.hidden))
                shown.push(i);
        const widths = shown.map((i) => { var _a, _b; return Math.min(Math.max((_b = (_a = cols[i]) === null || _a === void 0 ? void 0 : _a.width) !== null && _b !== void 0 ? _b : 64, 18), 420); }), index = new Map(shown.map((i, k) => [i, k]));
        const lookOf = new Map(), sizeOf = (style) => { var _a; if (!lookOf.has(style))
            lookOf.set(style, (_a = points(props("table-cell", style, "text")["fo:font-size"])) !== null && _a !== void 0 ? _a : 10); return lookOf.get(style); };
        for (const [, r, cells] of rows)
            for (const [c, at, many, full] of cells !== null && cells !== void 0 ? cells : [])
                if (full && /^(float|percentage|currency|date|time)$/.test((_e = c.a["office:value-type"]) !== null && _e !== void 0 ? _e : "") && !c.a["table:number-columns-spanned"]) {
                    const need = Math.max(...kids(c, "text:p").map((x) => words(x).length)) * sizeOf((_g = (_f = c.a["table:style-name"]) !== null && _f !== void 0 ? _f : r.a["table:default-cell-style-name"]) !== null && _g !== void 0 ? _g : (_h = cols[at]) === null || _h === void 0 ? void 0 : _h.cell) * 0.57 + 8;
                    for (let i = at; i < Math.min(at + many, last); i++) {
                        const k = index.get(i);
                        if (k != null && widths[k] < need)
                            widths[k] = Math.min(need, 420);
                    }
                }
        if (options.csv) {
            const out = [];
            let before = 0;
            const quoted = (v) => (/["\n\r]/.test(v) || v.includes(options.csv) ? `"${v.replace(/"/g, '""')}"` : v);
            for (const [n, r, cells] of rows) {
                if (!r)
                    continue;
                for (let i = before + 1; i < Math.min(n, before + 2000); i++)
                    out.push("");
                before = n;
                const line = new Array(last).fill("");
                for (const [c, at, many, full] of cells)
                    if (full) {
                        const v = kids(c, "text:p").map(words).join("\n");
                        for (let i = at; i < Math.min(at + many, last); i++)
                            line[i] = v;
                    }
                out.push(line.map(quoted).join(options.csv));
            }
            tables.push({ name: (_j = t.a["table:name"]) !== null && _j !== void 0 ? _j : "", csv: out.join("\r\n") });
        }
        let html = "";
        for (const [n, r, cells] of rows) {
            if (!r) {
                html += `<tr class="gap"><th></th><td colspan="${shown.length}"></td></tr>`;
                continue;
            }
            const got = new Array(shown.length).fill(""), said = [];
            for (const [j, [c, at, many, full]] of cells.entries()) {
                if (at >= last)
                    break;
                for (let i = at; i < Math.min(at + many, last); i++) {
                    const k = index.get(i);
                    if (k == null)
                        continue;
                    if (c.n === "table:covered-table-cell") {
                        got[k] = c.covered ? null : "";
                        if (covered.has(`${n}:${i}`))
                            got[k] = null;
                        else
                            got[k] = "<td></td>";
                        continue;
                    }
                    const w = +((_k = c.a["table:number-columns-spanned"]) !== null && _k !== void 0 ? _k : 1) || 1, h = +((_l = c.a["table:number-rows-spanned"]) !== null && _l !== void 0 ? _l : 1) || 1;
                    if (w > 1 || h > 1)
                        for (let y = 0; y < Math.min(h, 2000); y++)
                            for (let x = 0; x < Math.min(w, MOST_COLUMNS); x++)
                                covered.add(`${n + y}:${i + x}`);
                    const type = (_m = c.a["office:value-type"]) !== null && _m !== void 0 ? _m : c.a["calcext:value-type"], style = (_p = (_o = c.a["table:style-name"]) !== null && _o !== void 0 ? _o : r.a["table:default-cell-style-name"]) !== null && _p !== void 0 ? _p : (_q = cols[i]) === null || _q === void 0 ? void 0 : _q.cell, para = props("table-cell", style, "paragraph"), wrap = props("table-cell", style, "table-cell")["fo:wrap-option"] === "wrap";
                    const right = /^(float|percentage|currency|date|time)$/.test(type !== null && type !== void 0 ? type : ""), fixed = props("table-cell", style, "table-cell")["style:text-align-source"] !== "value-type" && para["fo:text-align"];
                    const look = cellClass(style, textCss(props("table-cell", style, "text")) + `text-align:${(_r = { start: "left", end: "right", left: "left", right: "right", center: "center", justify: "justify" }[fixed || ""]) !== null && _r !== void 0 ? _r : (right ? "right" : "left")};` + (wrap ? "white-space:pre-wrap;" : ""));
                    let text = full ? kids(c).filter((x) => x.n === "text:p" || x.n === "text:list").map((x) => (x.n === "text:p" ? inline({ c: x.c.filter((y) => y.n !== "draw:frame") }) : blocks({ c: [x] }))).join("<br>") : "";
                    if (full && !right && !wrap && w === 1 && h === 1 && i === at + many - 1 && /^(start|left)?$/.test(fixed || "")) {
                        const long = Math.max(...kids(c, "text:p").map((x) => ems(words(x))), 0) * sizeOf(style) + 6;
                        if (long > widths[k]) {
                            let free = 0;
                            for (let z = j + 1; z < cells.length && !cells[z][3] && cells[z][0].n === "table:table-cell" && widths[k] + free < long; z++)
                                for (let q = cells[z][1]; q < Math.min(cells[z][1] + cells[z][2], last) && widths[k] + free < long; q++)
                                    free += index.has(q) ? widths[index.get(q)] : 0;
                            const open1 = !cells.slice(j + 1).some((z) => z[3]);
                            if (free || open1)
                                text = `<div class="on" style="width:${open1 ? "max-content" : `${round(widths[k] + free - 6)}pt`}">${text}</div>`;
                        }
                    }
                    if (full && i === at)
                        said.push(kids(c, "text:p").map(words).join(" "));
                    const across1 = shown.filter((s) => s >= i && s < i + w).length;
                    got[k] = `<td${across1 > 1 ? ` colspan="${across1}"` : ""}${h > 1 ? ` rowspan="${h}"` : ""}${attr(look)}>${text}</td>`;
                }
            }
            if (said.length)
                plain.push(said.join("\t"));
            html += `<tr><th>${n}</th>${got.filter((x) => x !== null).map((x) => x || "<td></td>").join("")}</tr>`;
        }
        covered.clear();
        const around = kid(t, "table:shapes"), drawn = [...kids(around), ...pics].map((f) => { const one = shape(f, false); return one ? `<div class="pic">${one}</div>` : ""; }).join("");
        if (!shown.length && !drawn)
            return "";
        const total = widths.reduce((a, b) => a + b, 0) + 30;
        widest = Math.max(widest, total);
        return `<div class="grid">${shown.length ? `<table style="width:${round(total)}pt"><colgroup><col style="width:30pt">${widths.map((w) => `<col style="width:${round(w)}pt">`).join("")}</colgroup><thead><tr><th></th>${shown.map((i) => `<th>${letters(i)}</th>`).join("")}</tr></thead><tbody>${html}</tbody></table>` : ""}</div>${cut ? `<div class="cut">… ${MOST_ROWS}</div>` : ""}${drawn}`;
    };
    const covered = new Set(), tables = [];
    let widest = 0;
    let slide = 0, said = {};
    const SHOWN = /\.(png|jpe?g|gif|svg|webp|bmp|tiff?|heic|avif)$/i;
    const imageOf = (frame) => {
        const all = kids(frame, "draw:image"), rank = (i) => { var _a; const h = (_a = i.a["xlink:href"]) !== null && _a !== void 0 ? _a : ""; return /\.svg$/i.test(h) ? 0 : SHOWN.test(h) ? 1 : kid(i, "office:binary-data") ? 2 : /ObjectReplacements/.test(h) ? 4 : 3; };
        for (const i of all.sort((a, b) => rank(a) - rank(b))) {
            const data = kid(i, "office:binary-data");
            if (data) {
                const b = words(data).replace(/\s/g, "");
                if (/^[A-Za-z0-9+/=]+$/.test(b))
                    return `data:${/^iVBOR/.test(b) ? "image/png" : /^\/9j/.test(b) ? "image/jpeg" : /^R0lG/.test(b) ? "image/gif" : "image/svg+xml"};base64,${b}`;
            }
            const href = i.a["xlink:href"];
            if (href && !/\.(svm|wmf|emf|pdf)$/i.test(href) && (SHOWN.test(href) || rank(i) >= 3))
                return picture(href);
        }
        return null;
    };
    const turned = (raw = "0") => (/deg/.test(raw) ? parseFloat(raw) : /rad/.test(raw) ? (parseFloat(raw) * 180) / Math.PI : parseFloat(raw) / 10) || 0;
    const shading = (g, id, w, h, [bx, by, bw, bh]) => {
        var _a, _b, _c;
        const a = (_a = color(g["draw:start-color"])) !== null && _a !== void 0 ? _a : "#fff", b = (_b = color(g["draw:end-color"])) !== null && _b !== void 0 ? _b : "#000", stops = (...c) => c.map((x, i) => `<stop offset="${round(i / (c.length - 1))}" stop-color="${x}"/>`).join("");
        if (!/linear|axial/.test((_c = g["draw:style"]) !== null && _c !== void 0 ? _c : "linear"))
            return `<radialGradient id="${id}" r=".7071">${stops(b, a)}</radialGradient>`;
        const way = ((180 - turned(g["draw:angle"])) * Math.PI) / 180, dx = Math.sin(way), dy = -Math.cos(way), half = (Math.abs(w * dx) + Math.abs(h * dy)) / 2;
        return `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${round(w / 2 - dx * half)}" y1="${round(h / 2 - dy * half)}" x2="${round(w / 2 + dx * half)}" y2="${round(h / 2 + dy * half)}" gradientTransform="matrix(${(bw || 1) / w} 0 0 ${(bh || 1) / h} ${bx} ${by})">${g["draw:style"] === "axial" ? stops(b, a, b) : stops(a, b)}</linearGradient>`;
    };
    const gradient = (name) => { var _a, _b, _c; const g = (_a = named.get(`draw:gradient/${name}`)) === null || _a === void 0 ? void 0 : _a.a; if (!g)
        return null; const a = (_b = color(g["draw:start-color"])) !== null && _b !== void 0 ? _b : "#fff", b = (_c = color(g["draw:end-color"])) !== null && _c !== void 0 ? _c : "#000", deg = turned(g["draw:angle"]); return /linear/.test(g["draw:style"]) ? `linear-gradient(${round(180 - deg)}deg,${a},${b})` : g["draw:style"] === "axial" ? `linear-gradient(${round(180 - deg)}deg,${b},${a},${b})` : `radial-gradient(${b},${a})`; };
    const fillCss = (p) => {
        var _a, _b;
        const see = (_a = share(p["draw:opacity"])) !== null && _a !== void 0 ? _a : 1;
        if (p["draw:fill"] === "solid") {
            const c = color(p["draw:fill-color"]);
            return c ? `background-color:${c.length === 7 && see < 1 ? c + Math.round(see * 255).toString(16).padStart(2, "0") : c};` : "";
        }
        if (p["draw:fill"] === "gradient") {
            const g = gradient(p["draw:fill-gradient-name"]);
            return g ? `background-image:${g};` : "";
        }
        if (p["draw:fill"] === "bitmap") {
            const f = (_b = named.get(`draw:fill-image/${p["draw:fill-image-name"]}`)) === null || _b === void 0 ? void 0 : _b.a["xlink:href"], u = f && !/\.(svm|wmf|emf)$/i.test(f) ? picture(f) : null;
            return u ? `background-image:url("${u}");background-size:${p["style:repeat"] === "repeat" ? "auto" : p["style:repeat"] === "no-repeat" ? "auto" : "100% 100%"};background-position:center;${p["style:repeat"] === "repeat" ? "" : "background-repeat:no-repeat;"}` : "";
        }
        return "";
    };
    const own2 = (x, which) => (x.a["draw:text-style-name"] ? props("paragraph", x.a["draw:text-style-name"], which, chain("paragraph", x.a["draw:text-style-name"]).filter((s) => s.n === "style:style")) : {});
    const looks = (x) => { var _a; const f = x.a["presentation:style-name"] ? "presentation" : "graphic", n = (_a = x.a["presentation:style-name"]) !== null && _a !== void 0 ? _a : x.a["draw:style-name"]; return { p: props(f, n, "graphic"), text: { ...props(f, n, "text"), ...own2(x, "text") }, para: { ...props(f, n, "paragraph"), ...own2(x, "paragraph") }, list: chain(f, n).map((s) => kid(kid(s, "style:graphic-properties"), "text:list-style")).filter(Boolean).pop() }; };
    const numbers = (s) => (s !== null && s !== void 0 ? s : "").trim().split(/[\s,]+/).map(Number);
    const outline = (x, wide, high) => {
        var _a, _b;
        const w = round(wide), h = round(high);
        if (x.n === "draw:rect") {
            const r = (_a = points(x.a["draw:corner-radius"])) !== null && _a !== void 0 ? _a : 0;
            return { box: [0, 0, w, h], d: r ? round2(w, h, r) : `M0 0H${w}V${h}H0Z` };
        }
        if (x.n === "draw:ellipse" || x.n === "draw:circle")
            return { box: [0, 0, w, h], d: `M0 ${h / 2}A${w / 2} ${h / 2} 0 1 1 ${w} ${h / 2}A${w / 2} ${h / 2} 0 1 1 0 ${h / 2}Z` };
        if (x.n === "draw:polygon" || x.n === "draw:polyline") {
            const p = numbers(x.a["draw:points"]);
            let d = "";
            for (let i = 0; i + 1 < p.length; i += 2)
                d += `${i ? "L" : "M"}${p[i]} ${p[i + 1]}`;
            return { box: numbers(x.a["svg:viewBox"]), d: d + (x.n === "draw:polygon" ? "Z" : "") };
        }
        if (x.n === "draw:connector" && x.a["svg:d"]) {
            const M = 35.27778, [x1, y1, x2, y2] = ["svg:x1", "svg:y1", "svg:x2", "svg:y2"].map((k) => { var _a; return ((_a = points(x.a[k])) !== null && _a !== void 0 ? _a : 0) * M; }), at = /^\s*M\s*(-?[\d.]+)[\s,]*(-?[\d.]+)/i.exec(x.a["svg:d"]);
            return at && /^[\sMmLlHhVvCcSsQqTtAaZz\d.,eE+-]*$/.test(x.a["svg:d"]) ? { box: [Math.min(x1, x2) - x1 + +at[1], Math.min(y1, y2) - y1 + +at[2], w * M, h * M].map(Math.round), d: x.a["svg:d"] } : null;
        }
        if (x.n === "draw:path")
            return /^[\sMmLlHhVvCcSsQqTtAaZz\d.,eE+-]*$/.test((_b = x.a["svg:d"]) !== null && _b !== void 0 ? _b : "") ? { box: numbers(x.a["svg:viewBox"]), d: x.a["svg:d"] } : null;
        const g = kid(x, "draw:enhanced-geometry");
        if (g)
            return enhanced(g, w, h);
        return null;
    };
    const round2 = (w, h, r) => { r = Math.min(r, w / 2, h / 2); return `M${r} 0H${w - r}A${r} ${r} 0 0 1 ${w} ${r}V${h - r}A${r} ${r} 0 0 1 ${w - r} ${h}H${r}A${r} ${r} 0 0 1 0 ${h - r}V${r}A${r} ${r} 0 0 1 ${r} 0Z`; };
    const enhanced = (g, w, h) => {
        var _a, _b, _c, _d, _e;
        const view = numbers(g.a["svg:viewBox"]), box = view.length === 4 && view[2] > 0 && view[3] > 0 ? view : [0, 0, 21600, 21600], type = (_a = g.a["draw:type"]) !== null && _a !== void 0 ? _a : "";
        if (type === "rectangle" || type === "ooxml-rect")
            return { box: [0, 0, w, h], d: `M0 0H${w}V${h}H0Z` };
        if (type === "ellipse")
            return { box: [0, 0, w, h], d: `M0 ${h / 2}A${w / 2} ${h / 2} 0 1 1 ${w} ${h / 2}A${w / 2} ${h / 2} 0 1 1 0 ${h / 2}Z` };
        const mods = numbers(g.a["draw:modifiers"]);
        if (type === "round-rectangle")
            return { box: [0, 0, w, h], d: round2(w, h, (Math.min(w, h) * (mods[0] || 3600)) / 21600) };
        const eq = Object.fromEntries(kids(g, "draw:equation").map((e) => [e.a["draw:name"], e.a["draw:formula"]])), known = {}, sx = +((_b = g.a["draw:path-stretchpoint-x"]) !== null && _b !== void 0 ? _b : 0), sy = +((_c = g.a["draw:path-stretchpoint-y"]) !== null && _c !== void 0 ? _c : 0);
        const fixed = { left: box[0], top: box[1], right: box[0] + box[2], bottom: box[1] + box[3], width: box[2], height: box[3], xstretch: sx, ystretch: sy, hasstroke: 1, hasfill: 1, logwidth: w * 35.2778, logheight: h * 35.2778, pi: Math.PI };
        const value = (name) => { var _a; if (name in known)
            return known[name]; known[name] = 0; return (known[name] = work((_a = eq[name]) !== null && _a !== void 0 ? _a : "0")); };
        const work = (text) => {
            var _a;
            const t = (_a = text.match(/\?[\w-]+|\$\d+|[a-z]\w*|\d*\.?\d+(?:e[+-]?\d+)?|[-+*/(),]/gi)) !== null && _a !== void 0 ? _a : [];
            let i = 0;
            const sum = () => { let v = product(); while (t[i] === "+" || t[i] === "-")
                v = t[i++] === "+" ? v + product() : v - product(); return v; };
            const product = () => { let v = one(); while (t[i] === "*" || t[i] === "/") {
                if (t[i++] === "*")
                    v *= one();
                else {
                    const d = one();
                    v = d ? v / d : 0;
                }
            } return v; };
            const one = () => {
                var _a, _b, _c;
                const x1 = t[i++];
                if (x1 === "-")
                    return -one();
                if (x1 === "+")
                    return one();
                if (x1 === "(") {
                    const v = sum();
                    i++;
                    return v;
                }
                if (x1 == null)
                    return 0;
                if (x1[0] === "?")
                    return value(x1.slice(1));
                if (x1[0] === "$")
                    return (_a = mods[+x1.slice(1)]) !== null && _a !== void 0 ? _a : 0;
                if (/^[\d.]/.test(x1))
                    return +x1;
                if (t[i] === "(") {
                    i++;
                    const args = [sum()];
                    while (t[i] === ",") {
                        i++;
                        args.push(sum());
                    }
                    i++;
                    const [a, b, c] = args;
                    return (_b = { abs: Math.abs(a), sqrt: Math.sqrt(Math.max(a, 0)), sin: Math.sin(a), cos: Math.cos(a), tan: Math.tan(a), atan: Math.atan(a), atan2: Math.atan2(a, b), min: Math.min(a, b), max: Math.max(a, b), if: a > 0 ? b : c }[x1]) !== null && _b !== void 0 ? _b : 0;
                }
                return (_c = fixed[x1]) !== null && _c !== void 0 ? _c : 0;
            };
            const v = sum();
            return Number.isFinite(v) ? v : 0;
        };
        const t = (_e = ((_d = g.a["draw:enhanced-path"]) !== null && _d !== void 0 ? _d : "").match(/\?[\w-]+|\$\d+|-?\d*\.?\d+|[A-Za-z]/g)) !== null && _e !== void 0 ? _e : [];
        if (!t.length)
            return null;
        let i = 0, d = "", x = 0, y = 0, bare = false, quiet = false;
        const parts1 = [];
        const isNumber = () => i < t.length && !/^[A-Za-z]$/.test(t[i]), num = () => { var _a, _b; const s = (_a = t[i++]) !== null && _a !== void 0 ? _a : "0"; return s[0] === "?" ? value(s.slice(1)) : s[0] === "$" ? ((_b = mods[+s.slice(1)]) !== null && _b !== void 0 ? _b : 0) : +s; }, f = round;
        const arc = (cx, cy, rx, ry, from, to, clockwise, move) => { const P = (a) => [cx + rx * Math.cos((a * Math.PI) / 180), cy + ry * Math.sin((a * Math.PI) / 180)]; let sweep = clockwise ? ((to - from) % 360 + 360) % 360 : -(((from - to) % 360 + 360) % 360); if (!sweep)
            sweep = clockwise ? 360 : -360; const [ax, ay] = P(from); d += `${move || !d ? "M" : "L"}${f(ax)} ${f(ay)}`; for (const s of Math.abs(sweep) > 180 ? [sweep / 2, sweep] : [sweep]) {
            const [bx, by] = P(from + s);
            d += `A${f(Math.abs(rx))} ${f(Math.abs(ry))} 0 0 ${clockwise ? 1 : 0} ${f(bx)} ${f(by)}`;
            x = bx;
            y = by;
        } };
        const angle = (px, py, cx, cy, rx, ry) => (Math.atan2((py - cy) / (ry || 1), (px - cx) / (rx || 1)) * 180) / Math.PI;
        while (i < t.length) {
            const c = t[i++];
            if (!/^[A-Za-z]$/.test(c))
                continue;
            if (c === "Z")
                d += "Z";
            if (c === "F")
                bare = true;
            if (c === "S")
                quiet = true;
            if (c === "N") {
                if (d)
                    parts1.push({ d, bare, quiet });
                d = "";
                bare = quiet = false;
                continue;
            }
            if (c === "M" && isNumber()) {
                x = num();
                y = num();
                d += `M${f(x)} ${f(y)}`;
                while (isNumber()) {
                    x = num();
                    y = num();
                    d += `L${f(x)} ${f(y)}`;
                }
            }
            while (isNumber() && i < t.length) {
                if (c === "L") {
                    x = num();
                    y = num();
                    d += `L${f(x)} ${f(y)}`;
                }
                else if (c === "C") {
                    const v = [num(), num(), num(), num(), num(), num()];
                    x = v[4];
                    y = v[5];
                    d += `C${v.map(f).join(" ")}`;
                }
                else if (c === "Q") {
                    const v = [num(), num(), num(), num()];
                    x = v[2];
                    y = v[3];
                    d += `Q${v.map(f).join(" ")}`;
                }
                else if (c === "T" || c === "U") {
                    const v = [num(), num(), num(), num(), num(), num()];
                    arc(v[0], v[1], v[2], v[3], v[4], v[5], true, c === "U");
                }
                else if (c === "A" || c === "B" || c === "W" || c === "V") {
                    const v = [num(), num(), num(), num(), num(), num(), num(), num()], cx = (v[0] + v[2]) / 2, cy = (v[1] + v[3]) / 2, rx = Math.abs(v[2] - v[0]) / 2, ry = Math.abs(v[3] - v[1]) / 2;
                    arc(cx, cy, rx, ry, angle(v[4], v[5], cx, cy, rx, ry), angle(v[6], v[7], cx, cy, rx, ry), c === "W" || c === "V", c === "B" || c === "V");
                }
                else if (c === "X" || c === "Y") {
                    let flat = c === "X";
                    while (isNumber()) {
                        const nx = num(), ny = num();
                        d += `A${f(Math.abs(nx - x))} ${f(Math.abs(ny - y))} 0 0 ${(nx > x) === (ny > y) === flat ? 1 : 0} ${f(nx)} ${f(ny)}`;
                        x = nx;
                        y = ny;
                        flat = !flat;
                    }
                }
                else if (c === "G") {
                    const v = [num(), num(), num(), num()];
                    arc(x - v[0] * Math.cos((v[2] * Math.PI) / 180), y - v[1] * Math.sin((v[2] * Math.PI) / 180), v[0], v[1], v[2], v[2] + v[3], v[3] >= 0, false);
                }
                else
                    num();
            }
        }
        if (d)
            parts1.push({ d, bare, quiet });
        return parts1.length && !parts1.some((q) => /NaN|Infinity/.test(q.d)) ? { box, d: parts1, mirror: (g.a["draw:mirror-horizontal"] === "true" ? "-1" : "1") + "," + (g.a["draw:mirror-vertical"] === "true" ? "-1" : "1") } : null;
    };
    let marks = 0;
    const drawing = (p, line, w, h, open) => {
        var _a, _b, _c, _d, _e, _f, _g, _h, _j;
        const strokeOn = p["draw:stroke"] ? p["draw:stroke"] !== "none" : true, sw = Math.max((_a = points(p["svg:stroke-width"])) !== null && _a !== void 0 ? _a : 0, 0.75), stroke = strokeOn ? ((_b = color(p["svg:stroke-color"])) !== null && _b !== void 0 ? _b : "#3465a4") : "none", see = (_c = share(p["draw:opacity"])) !== null && _c !== void 0 ? _c : 1, id = `g${++marks}`, scale = w && line.box[2] > 1 ? w / line.box[2] : 1;
        let defs = "", fill = "none";
        if (!open) {
            if (p["draw:fill"] === "gradient") {
                const g = (_d = named.get(`draw:gradient/${p["draw:fill-gradient-name"]}`)) === null || _d === void 0 ? void 0 : _d.a;
                if (g) {
                    defs += shading(g, id, w || 1, h || 1, line.box);
                    fill = `url(#${id})`;
                }
            }
            else if (p["draw:fill"] === "bitmap") {
                const at = (_e = named.get(`draw:fill-image/${p["draw:fill-image-name"]}`)) === null || _e === void 0 ? void 0 : _e.a["xlink:href"], u = at && !/\.(svm|wmf|emf)$/i.test(at) ? picture(at) : null;
                if (u) {
                    defs += `<pattern id="${id}" width="1" height="1" patternContentUnits="objectBoundingBox"><image href="${u}" width="1" height="1" preserveAspectRatio="none"/></pattern>`;
                    fill = `url(#${id})`;
                }
            }
            else if (p["draw:fill"] !== "none")
                fill = (_f = color(p["draw:fill-color"])) !== null && _f !== void 0 ? _f : "#729fcf";
        }
        let ends = "";
        if (strokeOn)
            for (const [which, side] of [["draw:marker-start", "start"], ["draw:marker-end", "end"]]) {
                if (!p[which])
                    continue;
                const m = (_g = named.get(`draw:marker/${p[which]}`)) === null || _g === void 0 ? void 0 : _g.a, [mx, my, mw, mh] = m && numbers(m["svg:viewBox"]).length === 4 ? numbers(m["svg:viewBox"]) : [0, 0, 20, 30], shape1 = /^[\sMmLlHhVvCcSsQqTtAaZz\d.,eE+-]+$/.test((_h = m === null || m === void 0 ? void 0 : m["svg:d"]) !== null && _h !== void 0 ? _h : "") ? m["svg:d"] : "M10 0l-10 30h20z";
                if (!(mw > 0 && mh > 0))
                    continue;
                const wide = Math.max(((_j = points(p[`${which}-width`])) !== null && _j !== void 0 ? _j : 6) / (sw * scale), 2.4 / scale), middle = p[`${which}-center`] === "true";
                defs += `<marker id="${id}${side}" viewBox="0 0 ${mh} ${mw}" refX="${middle ? mh / 2 : mh}" refY="${mw / 2}" markerWidth="${round((wide * mh) / mw)}" markerHeight="${round(wide)}" orient="${side === "start" ? "auto-start-reverse" : "auto"}" overflow="visible"><path transform="translate(${mh} 0) rotate(90) translate(${-mx} ${-my})" d="${shape1}" fill="${stroke}"/></marker>`;
                ends += ` marker-${side}="url(#${id}${side})"`;
            }
        const dash = p["draw:stroke"] === "dash" ? ` stroke-dasharray="${round(sw * 4)} ${round(sw * 3)}"` : "", [bx, by, bw, bh] = line.box, turn = line.mirror && line.mirror !== "1,1" ? ` style="transform:scale(${line.mirror});transform-origin:center"` : "";
        if (!(bw > 0) && !(bh > 0))
            return "";
        return `<svg class="g" viewBox="${bx} ${by} ${bw || 1} ${bh || 1}" preserveAspectRatio="none"${turn}><defs>${defs}</defs>${(Array.isArray(line.d) ? line.d : [{ d: line.d }]).map((q) => `<path d="${escapeHtml(q.d)}" fill="${q.bare ? "none" : fill}" fill-rule="evenodd"${see < 1 ? ` fill-opacity="${see}"` : ""} stroke="${q.quiet ? "none" : stroke}" stroke-width="${kind === "slides" ? `${round((sw / across) * 100)}cqw` : `${round(sw)}pt`}" vector-effect="non-scaling-stroke"${dash}${ends}/>`).join("")}</svg>`;
    };
    const shape = (x, among) => {
        var _a, _b, _c, _d, _e, _f, _g, _h, _j, _k, _l, _m, _o, _p, _q;
        if (x.n === "draw:a")
            return shape((_a = kids(x)[0]) !== null && _a !== void 0 ? _a : { c: [], a: {} }, among);
        if (x.n === "draw:g") {
            const inside = kids(x).map((k) => shape(k, among)).join("");
            return kind === "slides" || !inside ? inside : `<span class="group">${inside}</span>`;
        }
        if (!/^draw:(frame|rect|ellipse|circle|line|polyline|polygon|path|connector|custom-shape|measure|caption|control)$/.test((_b = x.n) !== null && _b !== void 0 ? _b : "") || x.n === "draw:control")
            return "";
        if (x.a["presentation:placeholder"] === "true")
            return "";
        const { p, text, para, list: boxed } = looks(x);
        let w = points(x.a["svg:width"]), h = points(x.a["svg:height"]), left = (_c = points(x.a["svg:x"])) !== null && _c !== void 0 ? _c : 0, top = (_d = points(x.a["svg:y"])) !== null && _d !== void 0 ? _d : 0, open = false, line = null;
        const level = x.a["svg:x1"] === x.a["svg:x2"] || x.a["svg:y1"] === x.a["svg:y2"];
        if (x.n === "draw:line" || x.n === "draw:measure" || (x.n === "draw:connector" && (!x.a["svg:d"] || x.a["draw:type"] === "line" || (x.a["draw:type"] === "lines" && level)))) {
            const [a, b, c, d] = ["svg:x1", "svg:y1", "svg:x2", "svg:y2"].map((k) => { var _a; return (_a = points(x.a[k])) !== null && _a !== void 0 ? _a : 0; });
            left = Math.min(a, c);
            top = Math.min(b, d);
            w = Math.max(Math.abs(c - a), 0.75);
            h = Math.max(Math.abs(d - b), 0.75);
            line = { box: [0, 0, round(w), round(h)], d: `M${round(a - left)} ${round(b - top)}L${round(c - left)} ${round(d - top)}` };
            open = true;
        }
        else if (x.n === "draw:connector") {
            const [a, b, c, d] = ["svg:x1", "svg:y1", "svg:x2", "svg:y2"].map((k) => { var _a; return (_a = points(x.a[k])) !== null && _a !== void 0 ? _a : 0; });
            left = Math.min(a, c);
            top = Math.min(b, d);
            w = Math.max(Math.abs(c - a), 0.75);
            h = Math.max(Math.abs(d - b), 0.75);
            open = true;
        }
        if (x.n === "draw:circle" && w == null) {
            const r = (_e = points(x.a["svg:r"])) !== null && _e !== void 0 ? _e : 0;
            w = h = r * 2;
        }
        const min = points((_f = kid(x, "draw:text-box")) === null || _f === void 0 ? void 0 : _f.a["fo:min-height"]);
        h !== null && h !== void 0 ? h : (h = min);
        if (x.n !== "draw:frame")
            line !== null && line !== void 0 ? line : (line = outline(x, w || 1, h || 1));
        if (x.n === "draw:polyline")
            open = true;
        let inside = "", flow = "", object = null;
        if (x.n === "draw:frame") {
            const ob = kid(x, "draw:object");
            object = ob ? embedded(ob, w !== null && w !== void 0 ? w : 300, h !== null && h !== void 0 ? h : 200) : null;
            const box = kid(x, "draw:text-box"), t = kid(x, "table:table");
            if (object)
                inside = object;
            else if (t)
                inside = table(t);
            else if (box) {
                const before = boxList;
                boxList = boxed !== null && boxed !== void 0 ? boxed : boxList;
                flow = blocks(box);
                boxList = before;
            }
            else {
                const src = imageOf(x);
                if (src) {
                    const said1 = words(kid(x, "svg:desc")) || words(kid(x, "svg:title"));
                    inside = `<img decoding="sync" alt="${escapeHtml(said1)}" src="${src}">`;
                }
                else if (kid(x, "draw:image") || kid(x, "draw:object-ole") || kid(x, "draw:plugin"))
                    inside = `<span class="none">${escapeHtml(words(kid(x, "svg:title")) || x.a["draw:name"] || "")}</span>`;
                else
                    return "";
            }
        }
        else {
            const before = boxList;
            boxList = boxed !== null && boxed !== void 0 ? boxed : boxList;
            const texts = kids(x).filter((k) => /^(text:|table:table)/.test(k.n));
            flow = texts.some((k) => words(k).trim() || walk(k, "draw:frame").length) ? texts.map(block).join("") : "";
            boxList = before;
        }
        const vector = line ? drawing(p, line, w, h, open) : "", valign = (_g = { middle: "center", bottom: "flex-end" }[p["draw:textarea-vertical-align"]]) !== null && _g !== void 0 ? _g : (x.n === "draw:frame" || p["draw:textarea-vertical-align"] ? "flex-start" : "center");
        const pad = ["top", "right", "bottom", "left"].map((s) => { var _a, _b; return size((_b = points((_a = p[`fo:padding-${s}`]) !== null && _a !== void 0 ? _a : p["fo:padding"])) !== null && _b !== void 0 ? _b : (kind === "slides" ? (s === "left" || s === "right" ? 7.09 : 3.54) : 0)); }).join(" ");
        const look = line || (x.n === "draw:frame" && kid(x, "table:table")) ? "" : fillCss(p) + (p["draw:stroke"] === "solid" ? `border:${size(Math.max((_h = points(p["svg:stroke-width"])) !== null && _h !== void 0 ? _h : 0.75, 0.75))} solid ${(_j = color(p["svg:stroke-color"])) !== null && _j !== void 0 ? _j : "#000"};` : "") + (kind === "slides" ? "" : boxCss(Object.fromEntries(Object.entries(p).filter(([k]) => !/padding/.test(k) && (k !== "fo:background-color" || !p["draw:fill"])))));
        const ink = ((_k = p["draw:fill"]) !== null && _k !== void 0 ? _k : (line ? "solid" : "none")) === "solid" && dark((_l = p["draw:fill-color"]) !== null && _l !== void 0 ? _l : (line ? "#729fcf" : "")) && ((_m = share(p["draw:opacity"])) !== null && _m !== void 0 ? _m : 1) > 0.5 ? "color:#fff;" : "";
        const across1 = (_o = { center: "align-items:center;", left: "align-items:flex-start;", right: "align-items:flex-end;" }[p["draw:textarea-horizontal-align"]]) !== null && _o !== void 0 ? _o : "";
        const inner = flow ? `<div class="in ${cls(`${ink}${across1}justify-content:${valign};padding:${pad};${paraCss(Object.fromEntries(Object.entries(para).filter(([k]) => /text-align|writing/.test(k))))}${textCss(text)}`)}${p["draw:fit-to-size"] === "shrink-to-fit" ? " fit" : ""}"><div>${flow}</div></div>` : "";
        if (kind === "slides") {
            let turn = "";
            const t = x.a["draw:transform"];
            if (t) {
                const r = /rotate\s*\(\s*(-?[\d.e-]+)/.exec(t), m = /translate\s*\(\s*(\S+?)[\s,]+(\S+?)\s*\)/.exec(t);
                if (m) {
                    left = (_p = points(m[1])) !== null && _p !== void 0 ? _p : 0;
                    top = (_q = points(m[2])) !== null && _q !== void 0 ? _q : 0;
                }
                if (r)
                    turn = `transform-origin:0 0;transform:rotate(${round((-+r[1] * 180) / Math.PI)}deg);`;
            }
            return `<div class="o ${cls(`left:${size(left)};top:${size(top)};width:${size(w !== null && w !== void 0 ? w : 100)};${h != null ? `${p["draw:auto-grow-height"] === "true" && flow ? "min-height" : "height"}:${size(h)};` : ""}${turn}${look}`)}">${vector}${inside}${inner}</div>`;
        }
        if (!w && !inside && !flow)
            return "";
        const onSheet = x.a["text:anchor-type"] === "page", aside = paper && among && w && x.a["text:anchor-type"] !== "as-char" && p["style:horizontal-pos"] === "from-left" && (left - (onSheet ? page.left : 0) + w <= 0 || left - (onSheet ? page.left : 0) >= page.width - page.left - page.right);
        if (aside || (among && p["style:wrap"] === "run-through" && x.a["text:anchor-type"] !== "as-char" && !flow)) {
            if (paper)
                return `<span class="under ${cls(`left:${size(onSheet ? left - page.left : left)};top:${size(onSheet ? top - page.top : top)};width:${size(w !== null && w !== void 0 ? w : 100)};${h ? `${flow ? "min-height" : "height"}:${size(h)};` : ""}${p["style:run-through"] === "foreground" && !inHead ? "" : "z-index:-1;"}${look}`)}${onSheet ? " page" : ""}">${vector}${inside}${inner}</span>`;
            if (!inside.startsWith("<img") && !object)
                return "";
        }
        const rel = share(x.a["style:rel-width"]), anchor = x.a["text:anchor-type"], wrap = p["style:wrap"], side = p["style:horizontal-pos"];
        const small = (w !== null && w !== void 0 ? w : 0) < (paper ? page.width * 0.6 : 170);
        const float = among && anchor !== "as-char" && small && /^(left|right|parallel|dynamic|biggest)$/.test(wrap !== null && wrap !== void 0 ? wrap : "") ? (wrap === "left" || side === "right" || (side === "from-left" && left > page.width * 0.35) ? "float:right;margin:4pt 0 4pt 10pt;" : "float:left;margin:4pt 10pt 4pt 0;") : anchor === "as-char" || !among ? "" : `display:block;${side === "center" ? "margin-left:auto;margin-right:auto;" : side === "right" ? "margin-left:auto;" : ""}`;
        const ratio = inside.startsWith("<img") && w && h ? `aspect-ratio:${round(w)}/${round(h)};` : "", drawn = line && h ? `height:${size(h)};` : "";
        return `<span class="f ${cls(`width:${rel ? `${rel * 100}%` : w ? size(w) : "auto"};${ratio}${drawn}${float}${look}`)}">${vector}${inside}${inner}</span>`;
    };
    const embedded = (ob, w, h) => {
        var _a, _b;
        const at = ((_a = ob.a["xlink:href"]) !== null && _a !== void 0 ? _a : "").replace(/^\.\//, "").replace(/\/$/, ""), source = at && !at.includes("..") ? (_b = parts.part) === null || _b === void 0 ? void 0 : _b.call(parts, `${at}/content.xml`) : null, root = source ? parseXml(source).c.find((x) => x.n) : kids(ob).find((k) => k.n === "office:document" || /(^|:)math$/.test(k.n));
        if (!root)
            return null;
        if (/(^|:)math$/.test(root.n))
            return maths(root);
        const c = walk(root, "chart:chart")[0];
        return c ? chart(root, c, w, h) : null;
    };
    const maths = (root) => {
        const go = (x) => { if (typeof x === "string")
            return escapeHtml(x); const n = x.n.replace(/^.*:/, ""); if (n === "annotation" || n === "annotation-xml")
            return ""; const ok = /^(math|semantics|mrow|mi|mn|mo|mtext|mspace|msup|msub|msubsup|mfrac|msqrt|mroot|mover|munder|munderover|mtable|mtr|mtd|mstyle|mfenced|mphantom|mpadded|menclose)$/.test(n), a = Object.entries(x.a).filter(([k, v]) => /^(stretchy|fence|mathvariant|displaystyle|columnalign|accent|form|separator)$/.test(k) && /^[\w\s-]+$/.test(v)).map(([k, v]) => ` ${k}="${v}"`).join(""); return ok ? `<${n}${a}>${x.c.map(go).join("")}</${n}>` : x.c.map(go).join(""); };
        return `<span class="math">${go(root)}</span>`;
    };
    const TONES = ["#004586", "#ff420e", "#ffd320", "#579d1c", "#7e0021", "#83caff", "#314004", "#aecf00", "#4b1f6f", "#ff950e", "#c5000b", "#0084d1"];
    const chart = (root, c, w, h) => {
        var _a, _b, _c, _d, _e;
        const style = new Map();
        for (const s of walk(root, "style:style"))
            style.set(s.a["style:name"], s);
        const graphic = (n) => { var _a, _b; return (_b = (_a = kid(style.get(n), "style:graphic-properties")) === null || _a === void 0 ? void 0 : _a.a) !== null && _b !== void 0 ? _b : {}; }, setting = (n) => { var _a, _b; return (_b = (_a = kid(style.get(n), "style:chart-properties")) === null || _a === void 0 ? void 0 : _a.a) !== null && _b !== void 0 ? _b : {}; };
        const t = walk(c, "table:table")[0], rows = [];
        for (const [r] of rowsOf(t !== null && t !== void 0 ? t : { c: [] })) {
            const one = [];
            for (const cell of kids(r, "table:table-cell"))
                for (let i = 0; i < Math.min(+((_a = cell.a["table:number-columns-repeated"]) !== null && _a !== void 0 ? _a : 1), 60); i++)
                    one.push({ v: cell.a["office:value"] != null ? +cell.a["office:value"] : null, t: kids(cell, "text:p").map(words).join(" ").trim() });
            rows.push(one);
        }
        if (rows.length < 2)
            return null;
        const area = walk(c, "chart:plot-area")[0], type = ((_b = c.a["chart:class"]) !== null && _b !== void 0 ? _b : "").replace("chart:", ""), series = walk(area !== null && area !== void 0 ? area : c, "chart:series"), title = words(kid(c, "chart:title")).trim(), names = rows[0].slice(1), labels = rows.slice(1).map((r) => { var _a, _b; return (_b = (_a = r[0]) === null || _a === void 0 ? void 0 : _a.t) !== null && _b !== void 0 ? _b : ""; }), scatter = type === "scatter" || type === "bubble";
        let data = names.map((n, k) => { var _a, _b, _c, _d, _e; return ({ name: n.t, values: rows.slice(1).map((r) => { var _a, _b; return (_b = (_a = r[k + 1]) === null || _a === void 0 ? void 0 : _a.v) !== null && _b !== void 0 ? _b : null; }), kind: ((_c = (_b = (_a = series[k]) === null || _a === void 0 ? void 0 : _a.a["chart:class"]) !== null && _b !== void 0 ? _b : c.a["chart:class"]) !== null && _c !== void 0 ? _c : "").replace("chart:", ""), tone: (_e = color(graphic((_d = series[k]) === null || _d === void 0 ? void 0 : _d.a["chart:style-name"])[/line|scatter/.test(type) ? "svg:stroke-color" : "draw:fill-color"])) !== null && _e !== void 0 ? _e : TONES[k % TONES.length], points: kids(series[k], "chart:data-point") }); });
        const xs = scatter ? (_c = data.shift()) === null || _c === void 0 ? void 0 : _c.values : null;
        data = data.filter((d) => d.values.some((v) => v != null));
        if (!data.length)
            return null;
        const W = Math.max(w, 160), H = Math.max(h, 110), fs = 9, legend = !!walk(c, "chart:legend")[0], T = (x, y, s, how = "") => `<text x="${round(x)}" y="${round(y)}" font-size="${fs}" ${how}>${escapeHtml(s)}</text>`;
        let out = "", top = 8;
        if (title) {
            out += `<text x="${W / 2}" y="18" font-size="12" font-weight="600" text-anchor="middle">${escapeHtml(title)}</text>`;
            top = 30;
        }
        const pie = type === "circle" || type === "ring";
        let foot = H - 8;
        if (legend) {
            const items = pie ? labels.map((l, i) => [l, toneOf(data[0], i, graphic)]) : data.map((d) => [d.name, d.tone]);
            let x = 10, y = H - 8;
            const wide = items.map(([n]) => 18 + Math.min(ems(n) * 8.2, 137)), lines = [];
            let line = [], sum = 0;
            items.forEach((it, i) => { if (sum + wide[i] > W - 20 && line.length) {
                lines.push([line, sum]);
                line = [];
                sum = 0;
            } line.push([it, wide[i]]); sum += wide[i]; });
            if (line.length)
                lines.push([line, sum]);
            lines.slice(-4).reverse().forEach(([l, s]) => { x = (W - s) / 2; for (const [[n, tone], wd] of l) {
                out += `<rect x="${round(x)}" y="${y - 7}" width="8" height="8" fill="${tone}"/>${T(x + 12, y, n.slice(0, 28))}`;
                x += wd;
            } y -= 13; });
            foot = y - 4;
        }
        if (pie) {
            const v = data[0].values.map((n) => Math.max(n !== null && n !== void 0 ? n : 0, 0)), all = v.reduce((a, b) => a + b, 0) || 1, r = Math.max(Math.min(W / 2 - 14, (foot - top) / 2 - 4), 10), cx = W / 2, cy = (top + foot) / 2;
            const way = walk(area, "chart:axis").some((one) => setting(one.a["chart:style-name"])["chart:reverse-direction"] === "true") ? 1 : -1;
            let a = (-(+((_d = setting(area.a["chart:style-name"])["chart:angle-offset"]) !== null && _d !== void 0 ? _d : 90)) * Math.PI) / 180;
            v.forEach((n, i) => { const b = a + way * (n / all) * Math.PI * 2; if (n >= all)
                out += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${toneOf(data[0], i, graphic)}"/>`;
            else if (n)
                out += `<path d="M${round(cx)} ${round(cy)}L${round(cx + r * Math.cos(a))} ${round(cy + r * Math.sin(a))}A${r} ${r} 0 ${Math.abs(b - a) > Math.PI ? 1 : 0} ${way > 0 ? 1 : 0} ${round(cx + r * Math.cos(b))} ${round(cy + r * Math.sin(b))}Z" fill="${toneOf(data[0], i, graphic)}" stroke="#fff"/>`; a = b; });
            if (type === "ring")
                out += `<circle cx="${cx}" cy="${cy}" r="${r / 2}" fill="#fff"/>`;
            return svg(W, H, out);
        }
        const set = setting(area === null || area === void 0 ? void 0 : area.a["chart:style-name"]), lying = set["chart:vertical"] === "true", stacked = set["chart:stacked"] === "true" || set["chart:percentage"] === "true", n = labels.length;
        const tops = stacked ? labels.map((_, i) => data.reduce((s, d) => { var _a; return s + Math.max((_a = d.values[i]) !== null && _a !== void 0 ? _a : 0, 0); }, 0)) : data.flatMap((d) => d.values.filter((v) => v != null)), low0 = Math.min(0, ...(stacked ? [0] : tops)), high0 = Math.max(0, ...tops) || 1, step = nice((high0 - low0) / 5), low = Math.floor(low0 / step) * step, high = Math.ceil(high0 / step) * step || step;
        const show = (v) => { const d = step < 1 ? Math.min(Math.ceil(-Math.log10(step)), 6) : 0; return v.toLocaleString(undefined, { maximumFractionDigits: d }); }, long = Math.max(...labels.map(ems), 1) * 8.2, gapL = lying ? Math.min(long + 8, W * 0.35) : Math.max(show(high).length, show(low).length) * 5 + 8, L = 6 + gapL, R = W - 10, B = foot - 14;
        const val = (v) => (lying ? L + ((v - low) / (high - low)) * (R - L) : B - ((v - low) / (high - low)) * (B - top)), cat = (i, part = 0.5) => (lying ? top + ((i + part) / n) * (B - top) : L + ((i + part) / n) * (R - L));
        for (let v = low; v <= high + step / 1e6; v += step)
            out += lying ? `<path d="M${round(val(v))} ${top}V${B}" stroke="#ddd"/>${T(val(v), B + 11, show(v), 'text-anchor="middle"')}` : `<path d="M${L} ${round(val(v))}H${R}" stroke="#ddd"/>${T(L - 4, val(v) + 3, show(v), 'text-anchor="end"')}`;
        const lowX = scatter ? Math.min(...xs.filter((v) => v != null)) : 0, highX = scatter ? Math.max(...xs.filter((v) => v != null)) : 1, px = (i) => { var _a; return (scatter ? L + ((((_a = xs[i]) !== null && _a !== void 0 ? _a : lowX) - lowX) / (highX - lowX || 1)) * (R - L) : cat(i)); };
        const every = lying ? Math.ceil((n * 11) / (B - top)) : Math.ceil((n * Math.min(long + 6, 70)) / (R - L));
        if (scatter)
            out += T(L, B + 11, show(lowX)) + T(R, B + 11, show(highX), 'text-anchor="end"');
        else
            labels.forEach((l, i) => { if (i % Math.max(every, 1) === 0)
                out += lying ? T(L - 4, cat(i) + 3, l.slice(0, 26), 'text-anchor="end"') : T(cat(i), B + 11, l.slice(0, 13), 'text-anchor="middle"'); });
        const bars = data.filter((d) => /bar/.test(d.kind) || (!/line|area|scatter|circle|bubble|radar|stock/.test(d.kind) && /bar/.test(type))), base = labels.map(() => 0);
        bars.forEach((d, k) => d.values.forEach((v, i) => { if (v == null)
            return; const from = stacked ? base[i] : 0, to = from + v; if (stacked)
            base[i] = to; const wide = ((lying ? B - top : R - L) / n) * 0.72, one = stacked ? wide : wide / bars.length, at = cat(i) - wide / 2 + (stacked ? 0 : k * one), a = val(from), b = val(to); out += lying ? `<rect x="${round(Math.min(a, b))}" y="${round(at)}" width="${round(Math.abs(b - a))}" height="${round(one * 0.94)}" fill="${toneOf(d, i, graphic)}"/>` : `<rect x="${round(at)}" y="${round(Math.min(a, b))}" width="${round(one * 0.94)}" height="${round(Math.abs(b - a))}" fill="${toneOf(d, i, graphic)}"/>`; }));
        for (const d of data.filter((x) => !bars.includes(x))) {
            const pts = d.values.map((v, i) => (v == null ? null : [round(px(i)), round(val(stacked ? (base[i] += v) : v))])).filter(Boolean);
            if (d.kind === "area")
                out += `<path d="M${pts[0][0]} ${round(val(0))}L${pts.map((p) => p.join(" ")).join("L")}L${pts[pts.length - 1][0]} ${round(val(0))}Z" fill="${d.tone}" fill-opacity=".75"/>`;
            else {
                if (d.kind !== "scatter" || graphic((_e = series[0]) === null || _e === void 0 ? void 0 : _e.a["chart:style-name"])["draw:stroke"] !== "none")
                    out += `<path d="M${pts.map((p) => p.join(" ")).join("L")}" fill="none" stroke="${d.tone}" stroke-width="1.8"/>`;
                if (pts.length < 60)
                    out += pts.map((p) => `<circle cx="${p[0]}" cy="${p[1]}" r="2.2" fill="${d.tone}"/>`).join("");
            }
        }
        out += `<path d="M${L} ${top}V${B}H${R}" fill="none" stroke="#999"/>`;
        return svg(W, H, out);
    };
    const toneOf = (d, i, graphic) => { var _a, _b; let at = 0; for (const p of d.points) {
        at += +((_a = p.a["chart:repeated"]) !== null && _a !== void 0 ? _a : 1);
        if (i < at)
            return (_b = color(graphic(p.a["chart:style-name"])["draw:fill-color"])) !== null && _b !== void 0 ? _b : (d.points.length > 1 ? TONES[i % TONES.length] : d.tone);
    } return /circle|ring/.test(d.kind) ? TONES[i % TONES.length] : d.tone; };
    const nice = (raw) => { const p = 10 ** Math.floor(Math.log10(raw || 1)), n = raw / p; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p; };
    const svg = (w, h, inside) => `<svg class="chart" viewBox="0 0 ${round(w)} ${round(h)}" font-family="Arial,Helvetica,sans-serif" fill="#222">${inside}</svg>`;
    let html = "", sheets = [];
    if (kind === "sheet") {
        sheets = kids(kindNode, "table:table").filter((t) => props("table", t.a["table:style-name"], "table")["table:display"] !== "false").map((t) => { var _a, _b; plain.push((_a = t.a["table:name"]) !== null && _a !== void 0 ? _a : ""); return { name: (_b = t.a["table:name"]) !== null && _b !== void 0 ? _b : "", html: sheet(t) }; }).filter((s, i, all) => s.html || all.length === 1);
        html = paper ? sheets.map((s) => `<section class="sheet">${sheets.length > 1 ? `<h2>${escapeHtml(s.name)}</h2>` : ""}${s.html}</section>`).join("")
            : `${sheets.map((_, i) => `<input type="radio" name="sheet" id="sheet${i}"${i ? "" : " checked"}>`).join("")}${sheets.length > 1 ? `<div class="tabs">${sheets.map((s, i) => `<label for="sheet${i}" dir="auto">${escapeHtml(s.name)}</label>`).join("")}</div>` : ""}${sheets.map((s) => `<section class="sheet">${s.html}</section>`).join("")}`;
        css += sheets.map((_, i) => `#sheet${i}:checked~section:nth-of-type(${i + 1}){display:block}#sheet${i}:checked~.tabs label:nth-child(${i + 1}){background:#fff;color:#111;font-weight:600}`).join("\n");
    }
    else if (kind === "slides") {
        const declared = (n, name) => words(kids(kindNode, `presentation:${n}-decl`).find((d) => d.a["presentation:name"] === name));
        for (const s of kids(kindNode, "draw:page")) {
            const m = masters.get(s.a["draw:master-page-name"]), l = layoutOf(m), look = props("drawing-page", s.a["draw:style-name"], "drawing-page");
            if (look["presentation:visibility"] === "hidden")
                continue;
            slide++;
            across = l.width;
            inHead = true;
            const below = props("drawing-page", m === null || m === void 0 ? void 0 : m.a["draw:style-name"], "drawing-page");
            const back = kind === "slides" && look["draw:fill"] && look["draw:fill"] !== "none" ? null : fillCss(below);
            const shows = (x) => { const c = x.a["presentation:class"]; return !c || /^(graphic|object)$/.test(c) ? true : c === "page-number" ? look["presentation:display-page-number"] === "true" : c === "footer" ? look["presentation:display-footer"] === "true" : c === "date-time" ? look["presentation:display-date-time"] === "true" : false; };
            said = { "presentation:footer": declared("footer", s.a["presentation:use-footer-name"]), "presentation:header": declared("header", s.a["presentation:use-header-name"]), "presentation:date-time": declared("date-time", s.a["presentation:use-date-time-name"]) };
            const under = look["presentation:background-objects-visible"] === "false" ? "" : kids(m).filter((x) => /^draw:/.test(x.n) && shows(x)).map((x) => shape(x, false)).join("");
            inHead = false;
            const fill = back !== null && back !== void 0 ? back : fillCss(look), over = kids(s).filter((x) => /^(draw:|dr3d:)/.test(x.n)).map((x) => shape(x, false)).join("");
            html += `<section class="slide ${cls(`aspect-ratio:${round(l.width)}/${round(l.height)};${fill}`)}">${under}${over}</section>`;
            plain.push("");
        }
    }
    else {
        const head = (which) => { const x = kid(master, which); if (!x || x.a["style:display"] === "false")
            return ""; inHead = true; const out = blocks(x); inHead = false; return out.replace(/<[^>]+>|\s|&nbsp;/g, "") || /<img|<svg/.test(out) ? out : ""; };
        const above = head("style:header-first") || head("style:header"), text = blocks(kindNode), below = head("style:footer-first") || head("style:footer");
        const many = Math.min(+((_c = (_b = kid(kid(layouts.get(master === null || master === void 0 ? void 0 : master.a["style:page-layout-name"]), "style:page-layout-properties"), "style:columns")) === null || _b === void 0 ? void 0 : _b.a["fo:column-count"]) !== null && _c !== void 0 ? _c : 1) || 1, 4);
        html = `${above ? `<div class="head">${above}</div>` : ""}${many > 1 ? `<div${attr(cls(`column-count:${many};${paper ? "" : "column-width:210pt;"}column-gap:18pt;`))}>${text}</div>` : text}${notes.length ? `<div class="notes">${notes.join("")}</div>` : ""}${below ? `<div class="foot">${below}</div>` : ""}`;
        const first = props("paragraph", "Standard", "text");
        css = `.doc{${textCss(first)}}\n${css}`;
    }
    const meta = parts.meta ? parseXml(parts.meta) : contentRoot, title = (words(walk(meta, "dc:title")[0]) || "").trim();
    return { kind, title, body: `<div class="doc ${kind}">${html}</div>`, css: BASE + css, pictures: [...pictures], text: plain.join("\n").replace(/\n{3,}/g, "\n\n").trim(), page, sheets: sheets.length, slides: slide, tables, wide: widest };
}
const BASE = `
:where(.doc){color:#000;background:#fff;font-family:'Times New Roman',serif;font-size:12pt;line-height:1.17;overflow-wrap:break-word;-webkit-text-size-adjust:100%}
:where(.doc *){box-sizing:border-box}
:where(.doc .p,.doc h1,.doc h2,.doc h3,.doc h4,.doc h5,.doc h6){margin:0;font-weight:inherit;font-size:inherit;white-space:normal;min-height:1em}
:where(.doc a){color:inherit}:where(.doc a[href]){color:#0b57d0}:where(.doc .toc a[href]){color:inherit;text-decoration:none}
:where(.doc .tab){white-space:pre;tab-size:4;display:inline-block;min-width:1.6em}
:where(.doc sup.cite){font-size:.62em;line-height:0}:where(.doc .notes){margin-top:18pt;padding-top:6pt;border-top:.75pt solid #999;font-size:10pt}:where(.doc .note){display:flex;gap:6pt}:where(.doc .note>div){flex:1;min-width:0}
:where(.doc .li){display:flex;align-items:baseline}:where(.doc .li>.m){flex:none;padding-right:.35em;white-space:pre}:where(.doc .li>.p,.doc .li>h1,.doc .li>h2,.doc .li>h3,.doc .li>h4,.doc .li>h5,.doc .li>h6){flex:1;min-width:0}.doc .li>.p,.doc .li>h1,.doc .li>h2,.doc .li>h3,.doc .li>h4,.doc .li>h5,.doc .li>h6{margin-left:0;text-indent:0}
:where(.doc .tw){overflow-x:auto;max-width:100%}:where(.doc table.t){border-collapse:collapse;table-layout:fixed}:where(.doc table.t td,.doc table.t th){vertical-align:top;text-align:start;font-weight:inherit;padding:2pt 4pt;overflow-wrap:break-word}
:where(.doc .f){display:inline-block;position:relative;max-width:100%;vertical-align:bottom}:where(.doc .f img){display:block;width:100%;height:100%;object-fit:fill}:where(.doc .f .in,.doc .under .in){display:flex;flex-direction:column;position:relative}:where(.doc .f svg.g){position:absolute;inset:0;width:100%;height:100%;overflow:visible}
:where(.doc .group){display:block}:where(.doc.text){position:relative;z-index:0}:where(.doc.text .p,.doc.text h1,.doc.text h2,.doc.text h3){position:relative}:where(.doc.text .p:has(>.under.page)){position:static}:where(.doc .under){position:absolute}:where(.doc .under img,.doc .under svg.g){position:absolute;inset:0;width:100%;height:100%}:where(.doc .none){display:flex;align-items:center;justify-content:center;width:100%;height:100%;min-height:40px;background:#f1f3f4;color:#777;font:12px Arial,sans-serif;text-align:center}
:where(.doc svg.chart){display:block;width:100%;height:auto;background:#fff}:where(.doc .math){font-size:1.1em}
:where(.doc .head){margin-bottom:14pt}:where(.doc .foot){margin-top:18pt}
:where(.doc.slides){background:none;line-height:1.2}
:where(.doc .slide){position:relative;overflow:hidden;container-type:inline-size;background-color:#fff;width:100%}
:where(.doc .slide .o){position:absolute}:where(.doc .slide .o>img){width:100%;height:100%;display:block}:where(.doc .slide svg.g){position:absolute;inset:0;width:100%;height:100%;overflow:visible}:where(.doc .slide svg.chart){width:100%;height:100%}
:where(.doc .slide .in){position:relative;display:flex;flex-direction:column;width:100%;height:100%;min-height:inherit}:where(.doc .slide .tw){overflow:visible;height:100%}
:where(.doc.sheet){font-family:Arial,Helvetica,sans-serif;font-size:10pt}
:where(.doc.sheet>input){position:absolute;opacity:0;pointer-events:none}:where(.doc.sheet>input~section){display:none}:where(.doc.sheet>section){overflow:auto}
:where(.doc .tabs){display:flex;gap:4px;overflow-x:auto;padding:8px;background:#e8eaed;position:sticky;left:0;top:0;z-index:4}:where(.doc .tabs label){flex:none;padding:6px 12px;border-radius:9px;font:14px -apple-system,Arial,sans-serif;color:#444;white-space:nowrap;cursor:pointer}
:where(.doc .grid table){border-collapse:separate;border-spacing:0;table-layout:fixed;color:#000}
:where(.doc .grid th){background:#f1f3f4;color:#555;font:9pt -apple-system,Arial,sans-serif;border-right:1px solid #dadce0;border-bottom:1px solid #dadce0;padding:2pt;text-align:center}:where(.doc .grid tbody th){position:sticky;left:0;z-index:2}:where(.doc .grid thead th){position:sticky;top:0;z-index:3}
:where(.doc .grid td){border-right:1px solid #e4e6e8;border-bottom:1px solid #e4e6e8;padding:1.5pt 3pt;vertical-align:bottom;white-space:nowrap;overflow:hidden}:where(.doc .grid td:has(>.on)){overflow:visible}:where(.doc .on){overflow:hidden}:where(.doc.sheet h2){font-size:14pt;margin:12pt 0 6pt}:where(.doc .grid tr.gap td,.doc .grid tr.gap th){height:10px;padding:0}
:where(.doc .pic){padding:10pt;max-width:420pt}:where(.doc .cut){padding:8pt;color:#666}
`;
function fitText(root) {
    var _a;
    for (const box of root.querySelectorAll(".slide .in.fit")) {
        const inside = box.firstElementChild, room = box.parentElement.clientHeight;
        for (let z = 1; z > 0.3 && inside.scrollHeight * z > room + 1; z -= 0.05)
            inside.style.zoom = z - 0.05;
    }
    for (const p of root.querySelectorAll("[data-tabs]")) {
        const all = [...p.querySelectorAll(".tab")], look = getComputedStyle(p), lines = p.getBoundingClientRect(), from = lines.left - parseFloat(look.marginLeft), scale = p.offsetWidth ? lines.width / p.offsetWidth : 1, px = (4 / 3) * scale, end = lines.right + 1;
        if (look.direction === "rtl")
            continue;
        const stops = p.dataset.tabs.split(" ").map((t) => [t[0], from + parseFloat(t.slice(1)) * px]), every = parseFloat(((_a = p.closest("[data-every]")) === null || _a === void 0 ? void 0 : _a.dataset.every) || "36") * px, range = document.createRange();
        all.forEach((tab, i) => {
            var _a;
            const at = tab.getBoundingClientRect(), stop = (_a = stops.find(([, x]) => x > at.left + 1)) !== null && _a !== void 0 ? _a : ["l", from + (Math.floor((at.left - from + 1) / every) + 1) * every];
            let wide = stop[1] - at.left;
            if (stop[0] !== "l") {
                range.setStartAfter(tab);
                if (all[i + 1])
                    range.setEndBefore(all[i + 1]);
                else
                    range.setEndAfter(p.lastChild);
                const words = range.getBoundingClientRect().width;
                wide -= stop[0] === "r" ? words : words / 2;
            }
            if (stop[1] <= end || stop[0] === "r") {
                tab.style.display = "inline-block";
                tab.style.width = `${Math.max(Math.min(wide, end - at.left - 2), 3 * scale) / scale}px`;
            }
        });
    }
}
const CHARSET = { 77: 10000, 78: 932, 128: 932, 129: 949, 130: 949, 134: 936, 136: 950, 161: 1253, 162: 1254, 163: 1258, 177: 1255, 178: 1256, 186: 1257, 204: 1251, 222: 874, 238: 1250, 254: 437, 255: 850 };
const DECODER = { 874: "windows-874", 932: "shift_jis", 936: "gbk", 949: "euc-kr", 950: "big5", 866: "ibm866", 10000: "macintosh", 10007: "x-mac-cyrillic", 20866: "koi8-r", 21866: "koi8-u", 28592: "iso-8859-2", 28605: "iso-8859-15", 54936: "gb18030", 65001: "utf-8" };
const DOS = "ÇüéâäàåçêëèïîìÄÅÉæÆôöòûùÿÖÜ¢£¥₧ƒáíóúñÑªº¿⌐¬½¼¡«»░▒▓│┤╡╢╖╕╣║╗╝╜╛┐└┴┬├─┼╞╟╚╔╩╦╠═╬╧╨╤╥╙╘╒╓╫╪┘┌█▄▌▐▀αßΓπΣσµτΦΘΩδ∞φε∩≡±≥≤⌠⌡÷≈°∙·√ⁿ²■\u00a0", DOS850 = "ÇüéâäàåçêëèïîìÄÅÉæÆôöòûùÿÖÜø£Ø×ƒáíóúñÑªº¿®¬½¼¡«»░▒▓│┤ÁÂÀ©╣║╗╝¢¥┐└┴┬├─┼ãÃ╚╔╩╦╠═╬¤ðÐÊËÈıÍÎÏ┘┌█▄¦Ì▀ÓßÔÒõÕµþÞÚÛÙýÝ¯´\u00ad±‗¾¶§÷¸°¨·¹³²■\u00a0";
const decoders = new Map();
const decodeBytes = (page, bytes) => {
    var _a;
    if (page === 437 || page === 850)
        return bytes.replace(/[\x80-\xff]/g, (c) => (page === 437 ? DOS : DOS850)[c.charCodeAt(0) - 128]);
    if (!decoders.has(page)) {
        let d = null;
        for (const name of [(_a = DECODER[page]) !== null && _a !== void 0 ? _a : `windows-${page}`, "windows-1252"])
            if (!d)
                try {
                    d = new TextDecoder(name);
                }
                catch (_b) { }
        decoders.set(page, d);
    }
    return decoders.get(page).decode(Uint8Array.from(bytes, (c) => c.charCodeAt(0) & 255));
};
const GREEK = "ΑΒΧΔΕΦΓΗΙϑΚΛΜΝΟΠΘΡΣΤΥςΩΞΨΖ", greek = "αβχδεφγηιϕκλμνοπθρστυϖωξψζ";
const SYMBOL = { 0x22: "∀", 0x24: "∃", 0x27: "∍", 0x2a: "∗", 0x2d: "−", 0x40: "≅", 0x5c: "∴", 0x5e: "⊥", 0xa0: "€", 0xa2: "′", 0xa3: "≤", 0xa4: "⁄", 0xa5: "∞", 0xa6: "ƒ", 0xa7: "♣", 0xa8: "♦", 0xa9: "♥", 0xaa: "♠", 0xab: "↔", 0xac: "←", 0xad: "↑", 0xae: "→", 0xaf: "↓", 0xb0: "°", 0xb1: "±", 0xb2: "″", 0xb3: "≥", 0xb4: "×", 0xb5: "∝", 0xb6: "∂", 0xb7: "•", 0xb8: "÷", 0xb9: "≠", 0xba: "≡", 0xbb: "≈", 0xbc: "…", 0xc5: "⊕", 0xc6: "∅", 0xc7: "∩", 0xc8: "∪", 0xcc: "⊂", 0xce: "∈", 0xcf: "∉", 0xd0: "∠", 0xd1: "∇", 0xd2: "®", 0xd3: "©", 0xd4: "™", 0xd5: "∏", 0xd6: "√", 0xd7: "⋅", 0xd8: "¬", 0xd9: "∧", 0xda: "∨", 0xdb: "⇔", 0xdc: "⇐", 0xde: "⇒", 0xe5: "∑", 0xf2: "∫" };
const WINGDINGS = { 0x22: "✂", 0x28: "☎", 0x29: "✆", 0x2a: "✉", 0x3f: "✍", 0x46: "☞", 0x4a: "☺", 0x4c: "☹", 0x6c: "●", 0x6d: "○", 0x6e: "■", 0x6f: "□", 0x70: "□", 0x71: "❑", 0x72: "❒", 0x73: "◆", 0x74: "◆", 0x75: "◆", 0x76: "❖", 0x77: "◆", 0x9f: "•", 0xa7: "▪", 0xa8: "◻", 0xd8: "➢", 0xdf: "←", 0xe0: "→", 0xe8: "➔", 0xf0: "⇨", 0xfb: "✗", 0xfc: "✓", 0xfd: "☒", 0xfe: "☑" };
const sign = (code, font) => { var _a, _b; return (/wingdings|webdings|dingbats/i.test(font) ? ((_a = WINGDINGS[code]) !== null && _a !== void 0 ? _a : "•") : code >= 0x41 && code <= 0x5a ? GREEK[code - 0x41] : code >= 0x61 && code <= 0x7a ? greek[code - 0x61] : ((_b = SYMBOL[code]) !== null && _b !== void 0 ? _b : String.fromCharCode(code))); };
const HEADING = /^(?:heading|überschrift|titre|título|titolo|kop|rubrik|nagłówek|заголовок|見出し|제목|标题|標題)\s*([1-9])/i;
const SAID = { emdash: "—", endash: "–", bullet: "•", lquote: "‘", rquote: "’", ldblquote: "“", rdblquote: "”", emspace: "\u2003", enspace: "\u2002", qmspace: "\u2005", zwj: "\u200d", zwnj: "\u200c", zwbo: "\u200b", ltrmark: "\u200e", rtlmark: "\u200f" };
const LEFT_OUT = new Set("filetbl revtbl rsidtbl listtable listoverridetable generator themedata colorschememapping datastore latentstyles nonshppict objdata objclass objname objalias objsect objtime comment annotation atnid atnauthor atntime atnicn atnref atndate atnparent atrfstart atrfend xe tc tcn private passwordhash shprslt userprops docvar mmathPr defchp defpap htmltag mhtmltag pgdsctbl fontemb fontfile panose falt sp sn blipuid blipprop picprop bkmkend ftnsep ftnsepc ftncn aftnsep aftnsepc aftncn background pntxta pntxtb pn template author operator company subject keywords doccomm category manager hlinkbase creatim revtim printim buptim nonesttables ffdata formfield ffname ffdeftext do factoidname wgrffmtfilter mailmerge xmlnstbl protusertbl oldcprops oldpprops oldtprops oldsprops".split(" "));
const KNOWN_STARRED = new Set("shppict fldinst bkmkstart ud nesttableprops shpinst shptxt moMath moMathPara listtext pntext footnote".split(" "));
const HEADS = { header: "head", headerl: "headLeft", headerr: "head", headerf: "headFirst", footer: "foot", footerl: "footLeft", footerr: "foot", footerf: "footFirst" };
const LINES = { brdrs: "solid", brdrth: "solid", brdrsh: "solid", brdrdb: "double", brdrtriple: "double", brdrdot: "dotted", brdrdash: "dashed", brdrdashsm: "dashed", brdrdashd: "dashed", brdrdashdd: "dashed", brdrhair: "solid", brdrthtnsg: "double", brdrtnthsg: "double", brdrthtnmg: "double", brdrtnthmg: "double", brdremboss: "ridge", brdrengrave: "groove", brdroutset: "outset", brdrinset: "inset", brdrwavy: "solid", brdrnone: "none", brdrnil: "none" };
const UNDER = { ul: "", uld: " dotted", uldash: " dashed", uldashd: " dashed", uldashdd: " dashed", ulldash: " dashed", ulthdash: " dashed", ulthd: " dotted", uldb: " double", ulth: "", ulw: "", ulwave: " wavy", ulhwave: " wavy", ululdbwave: " wavy" };
const MARK = [null, "#000000", "#0000ff", "#00ffff", "#00ff00", "#ff00ff", "#ff0000", "#ffff00", "#ffffff", "#000080", "#008080", "#008000", "#800080", "#800000", "#808000", "#808080", "#c0c0c0"];
const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
const base64 = (b) => { var _a, _b; const out = []; let line = ""; for (let i = 0; i < b.length; i += 3) {
    const n = (b[i] << 16) | (((_a = b[i + 1]) !== null && _a !== void 0 ? _a : 0) << 8) | ((_b = b[i + 2]) !== null && _b !== void 0 ? _b : 0);
    line += B64[n >> 18] + B64[(n >> 12) & 63] + (i + 1 < b.length ? B64[(n >> 6) & 63] : "=") + (i + 2 < b.length ? B64[n & 63] : "=");
    if (line.length > 8000) {
        out.push(line);
        line = "";
    }
} return out.join("") + line; };
const pt = (twips) => round(twips / 20);
const isRtf = (start) => /^(\xef\xbb\xbf)?\s*\{\\rtf/.test(start);
function drawable(kind, b) {
    const u16 = (i) => b[i] | (b[i + 1] << 8), u32 = (i) => (u16(i) | (u16(i + 2) << 16)) >>> 0;
    const bitmap = (at, end) => {
        const head = u32(at);
        if (head < 12 || head > 200 || at + head > end)
            return null;
        const bits = head === 12 ? u16(at + 10) : u16(at + 14), used = head === 12 ? 0 : u32(at + 32), colors = bits <= 8 ? used || 1 << bits : used, masks = head === 40 && u32(at + 16) === 3 ? 12 : 0;
        const from = 14 + head + masks + colors * (head === 12 ? 3 : 4), size = end - at + 14;
        if (![1, 4, 8, 16, 24, 32].includes(bits) || from >= size)
            return null;
        const out = new Uint8Array(size);
        out.set([0x42, 0x4d, size & 255, (size >> 8) & 255, (size >> 16) & 255, size >>> 24, 0, 0, 0, 0, from & 255, (from >> 8) & 255, (from >> 16) & 255, from >>> 24]);
        out.set(b.subarray(at, end), 14);
        return ["image/bmp", out];
    };
    if (b[0] === 0x89 && b[1] === 0x50)
        return ["image/png", b];
    if (b[0] === 0xff && b[1] === 0xd8)
        return ["image/jpeg", b];
    if (b[0] === 0x47 && b[1] === 0x49)
        return ["image/gif", b];
    if (kind === "dib")
        return bitmap(0, b.length);
    for (let i = 0; i + 8 < b.length; i++)
        if (b[i] === 0x89 && b[i + 1] === 0x50 && b[i + 2] === 0x4e && b[i + 3] === 0x47 && b[i + 4] === 13) {
            for (let j = i + 8; j + 12 <= b.length;) {
                const n = ((b[j] << 24) | (b[j + 1] << 16) | (b[j + 2] << 8) | b[j + 3]) >>> 0, end = String.fromCharCode(b[j + 4], b[j + 5], b[j + 6], b[j + 7]) === "IEND";
                j += n + 12;
                if (end)
                    return ["image/png", b.subarray(i, j)];
            }
            break;
        }
    let best = null;
    const keep = (one) => { var _a; if (one && one[1].length > ((_a = best === null || best === void 0 ? void 0 : best[1].length) !== null && _a !== void 0 ? _a : 0))
        best = one; };
    if (kind === "emf")
        for (let i = 0; i + 8 <= b.length;) {
            const what = u32(i), size = u32(i + 4);
            if (size < 8)
                break;
            if (what === 81 || what === 76 || what === 77 || what === 114) {
                const o = what === 81 ? 48 : what === 114 ? 84 : 84, head = u32(i + o), bits = u32(i + o + 8), many = u32(i + o + 12);
                if (head && many && head + u32(i + o + 4) === bits)
                    keep(bitmap(i + head, Math.min(i + bits + many, b.length)));
            }
            i += size;
        }
    else
        for (let i = u32(0) === 0x9ac6cdd7 ? 40 : 18; i + 6 <= b.length;) {
            const words = u32(i), what = u16(i + 4);
            if (words < 3)
                break;
            if (what === 0x0b41)
                keep(bitmap(i + 26, Math.min(i + words * 2, b.length)));
            else if (what === 0x0f43)
                keep(bitmap(i + 28, Math.min(i + words * 2, b.length)));
            else if (what === 0x0940)
                keep(bitmap(i + 22, Math.min(i + words * 2, b.length)));
            i += words * 2;
        }
    return best;
}
function rtfPage(source, options = {}) {
    var _a, _b, _c, _d, _e;
    const paper = !!options.paper, decode = (_a = options.decode) !== null && _a !== void 0 ? _a : decodeBytes, at = Math.max(source.indexOf("{\\rtf"), 0);
    let page = 1252, first = 0;
    const fonts = new Map(), colors = [], levels = new Map();
    const rules = new Map();
    let css = "";
    const cls = (declared) => { if (!declared)
        return ""; let c = rules.get(declared); if (!c) {
        c = `s${rules.size.toString(36)}`;
        rules.set(declared, c);
        css += `.${c}{${declared}}\n`;
    } return c; };
    const attr = (...names) => { const c = names.filter(Boolean).join(" "); return c ? ` class="${c}"` : ""; };
    const family = (n) => { var _a, _b, _c; const f = fonts.get(n); if (!(f === null || f === void 0 ? void 0 : f.name) || f.symbol)
        return null; const safe = f.name.replace(/[^\p{L}\p{N} _-]/gu, "").trim(), like = (_c = (_b = (_a = LIKE.find(([r]) => r.test(f.name))) === null || _a === void 0 ? void 0 : _a[1]) !== null && _b !== void 0 ? _b : f.like) !== null && _c !== void 0 ? _c : "sans-serif"; return safe ? `'${safe}',${like}` : like; };
    const tone = (n) => { var _a; return (n > 0 ? (_a = colors[n]) !== null && _a !== void 0 ? _a : null : null); };
    const looks = (c) => { var _a, _b, _c; return ({ "font-family": family((_a = c.f) !== null && _a !== void 0 ? _a : first), "font-size": `${round(Math.max(Math.min((_b = c.fs) !== null && _b !== void 0 ? _b : 24, 800), 2) / 2)}pt`, "font-weight": c.b ? "bold" : "normal", "font-style": c.i ? "italic" : "normal", color: (_c = tone(c.cf)) !== null && _c !== void 0 ? _c : "#000", "text-transform": c.caps ? "uppercase" : "none", "font-variant": c.scaps ? "small-caps" : "normal", "letter-spacing": c.gap ? `${pt(c.gap)}pt` : "normal" }); };
    const PLAIN = { "font-weight": "normal", "font-style": "normal", color: "#000", "text-transform": "none", "font-variant": "normal", "letter-spacing": "normal", "font-family": null };
    const own = (c) => {
        var _a, _b;
        let out = "";
        const on = [c.ul != null ? "underline" : "", c.strike ? "line-through" : ""].filter(Boolean).join(" ");
        if (on)
            out += `text-decoration:${on}${(_a = c.ul) !== null && _a !== void 0 ? _a : ""};`;
        const ground = (_b = MARK[c.mark]) !== null && _b !== void 0 ? _b : tone(c.cb);
        if (ground) {
            out += `background-color:${ground};`;
            if (!tone(c.cf) && dark(ground))
                out += "color:#fff;";
        }
        if (c.up === "super" || c.up === "sub")
            out += `vertical-align:${c.up};font-size:.62em;line-height:0;`;
        else if (c.up)
            out += `vertical-align:${round(c.up / 2)}pt;line-height:0;`;
        return out;
    };
    const said = (all) => Object.entries(all).map(([k, v]) => (v == null ? "" : `${k}:${v};`)).join("");
    const line = (b) => { var _a, _b; return (!b || b.kind == null ? null : b.kind === "none" ? "none" : `${Math.max(round(((_a = b.w) !== null && _a !== void 0 ? _a : 10) / 20), b.kind === "double" ? 2.25 : 0.75)}pt ${b.kind} ${(_b = tone(b.c)) !== null && _b !== void 0 ? _b : "#000"}`); };
    const flow = () => ({ out: [], tables: [], runs: [], from: 0, after: 0, mark: null, pageBreak: false, boxes: [] });
    const body = flow(), parts = {}, notes = [], plain = [];
    let title = "";
    let s = { to: "body", uc: 1, c: { fs: 24 }, p: {}, flow: body };
    const stack = [];
    const set = (more) => { s.c = { ...s.c, ...more }; }, par = (more) => { s.p = { ...s.p, ...more }; };
    let bytes = "", skip = 0, high = "", row = null, cell = {}, edge = null, table = {}, list = null, entry = null, style = null, shape = null, pict = null, field = null, book = "", margins = { w: 12240, h: 15840, l: 1800, r: 1800, t: 1440, b: 1440 }, sheet = null, columns = 1, titled = false, breaking = true, sections = 0, every = 720;
    const section = {};
    const codepage = () => { var _a, _b, _c, _d; const f = fonts.get(s.slot === "db" ? ((_b = (_a = s.c.db) !== null && _a !== void 0 ? _a : s.c.f) !== null && _b !== void 0 ? _b : first) : ((_c = s.c.f) !== null && _c !== void 0 ? _c : first)); return (_d = f === null || f === void 0 ? void 0 : f.page) !== null && _d !== void 0 ? _d : page; };
    const flush = () => {
        var _a, _b;
        if (!bytes)
            return;
        const b = bytes;
        bytes = "";
        const f = fonts.get((_a = s.c.f) !== null && _a !== void 0 ? _a : first);
        if ((f === null || f === void 0 ? void 0 : f.symbol) && /^(body|mark)$/.test(s.to))
            text([...b].map((c) => (c.charCodeAt(0) > 32 ? sign(c.charCodeAt(0), f.name) : c)).join(""));
        else
            text(/[\x80-\xff]/.test(b) ? decode(s.to === "fonts" ? ((_b = entry === null || entry === void 0 ? void 0 : entry.page) !== null && _b !== void 0 ? _b : page) : codepage(), b) : b);
    };
    const text = (t) => {
        var _a, _b, _c;
        var _d;
        if (!t)
            return;
        switch (s.to) {
            case "body":
                if (s.c.hidden || s.c.gone)
                    return;
                {
                    const runs = s.flow.runs, last = runs[runs.length - 1];
                    if ((last === null || last === void 0 ? void 0 : last.t) != null && last.c === s.c && last.link === s.link)
                        last.t += t;
                    else
                        runs.push({ t, c: s.c, link: s.link });
                }
                break;
            case "mark":
                (_a = (_d = s.flow).mark) !== null && _a !== void 0 ? _a : (_d.mark = { t: "", c: s.c });
                if (t.trim())
                    s.flow.mark.c = s.c;
                s.flow.mark.t += t;
                break;
            case "fonts":
                if (entry) {
                    entry.name += t;
                    if (t.includes(";")) {
                        entry.name = entry.name.replace(/;.*$/, "").trim();
                        entry.symbol || (entry.symbol = /^(symbol|wingdings|webdings|zapf ?dingbats)/i.test(entry.name));
                        entry = null;
                    }
                }
                break;
            case "colors":
                for (const c of t)
                    if (c === ";") {
                        colors.push(list ? `#${list.map((n) => Math.max(0, Math.min(n !== null && n !== void 0 ? n : 0, 255)).toString(16).padStart(2, "0")).join("")}` : null);
                        list = null;
                    }
                break;
            case "styles":
                if (style) {
                    style.name += t;
                    if (t.includes(";")) {
                        const n = +((_c = (_b = HEADING.exec(style.name.trim())) === null || _b === void 0 ? void 0 : _b[1]) !== null && _c !== void 0 ? _c : 0) || (style.level != null && style.level < 9 ? style.level + 1 : 0);
                        if (n)
                            levels.set(style.n, n);
                        style = null;
                    }
                }
                break;
            case "title":
                title += t;
                break;
            case "field":
                if (field)
                    field.words += t;
                break;
            case "book":
                book += t;
                break;
            case "pict":
                if (pict)
                    pict.hex.push(t);
                break;
        }
    };
    const put = (html) => { if (s.to === "body" && !s.c.hidden && !s.c.gone)
        s.flow.runs.push({ html, c: s.c, link: s.link }); };
    const paragraph = (f, p, end) => {
        var _a, _b, _c, _d, _e, _f, _g, _h, _j, _k, _l;
        const runs = f.runs;
        f.runs = [];
        const mark = f.mark && f.mark.t.trim() ? f.mark : null;
        f.mark = null;
        const share = new Map();
        let most = null;
        for (const r of runs)
            if ((_a = r.t) === null || _a === void 0 ? void 0 : _a.trim()) {
                const key = said(looks(r.c)), n = ((_c = (_b = share.get(key)) === null || _b === void 0 ? void 0 : _b.n) !== null && _c !== void 0 ? _c : 0) + r.t.length, one = { n, c: r.c };
                share.set(key, one);
                if (!most || n > most.n)
                    most = one;
            }
        const base = looks((_d = most === null || most === void 0 ? void 0 : most.c) !== null && _d !== void 0 ? _d : end);
        let html = "", words = "", open = null;
        const tabs = [...((_e = p.tabs) !== null && _e !== void 0 ? _e : [])].sort((a, b) => a.at - b.at), count = runs.reduce((n, r) => n + (r.html === TAB ? 1 : 0), 0);
        const fill = count === 1 && !mark && tabs.length && tabs[tabs.length - 1].kind === "right" ? tabs[tabs.length - 1] : null;
        let side = "";
        const shut = () => { if (open) {
            html += "</a>";
            open = null;
        } };
        for (const r of runs) {
            if (r.link !== (open !== null && open !== void 0 ? open : undefined)) {
                shut();
                const to = r.link && link(r.link);
                if (to) {
                    open = r.link;
                    html += `<a href="${escapeHtml(to[0] === "#" ? "#" + encodeURIComponent(to.slice(1)) : to)}">`;
                }
            }
            if (r.t != null)
                words += r.t;
            else if (r.html === TAB)
                words += "\t";
            else if (r.html === "<br>")
                words += "\n";
            if (r.html === TAB && fill) {
                const was = open;
                shut();
                side = html;
                html = "";
                if (was) {
                    open = was;
                    html += `<a href="${escapeHtml(link(was)[0] === "#" ? "#" + encodeURIComponent(link(was).slice(1)) : link(was))}">`;
                }
                continue;
            }
            if (r.html != null && r.t == null) {
                html += r.html;
                continue;
            }
            const mine = looks(r.c), look = said(Object.fromEntries(Object.entries(mine).filter(([k, v]) => v !== base[k]).map(([k, v]) => [k, v !== null && v !== void 0 ? v : PLAIN[k]]))) + own(r.c), inside = escapeHtml(r.t).replace(/ (?= )/g, "\u00a0").replace(/^ | $/g, (c) => (html || r !== runs[0] ? c : "\u00a0"));
            html += look ? `<span class="${cls(look)}">${inside}</span>` : inside;
        }
        shut();
        if (fill)
            html = `<span>${side || "&nbsp;"}</span><span class="fill${fill.dots ? " dots" : ""}">\t</span><span>${html || "&nbsp;"}</span>`;
        if (!f.quiet)
            plain.push((mark ? `${mark.t.trim()} ` : "") + words);
        const left = (_f = p.li) !== null && _f !== void 0 ? _f : 0, indent = (_g = p.fi) !== null && _g !== void 0 ? _g : 0, screen = (n) => (paper ? pt(n) : Math.max(Math.min(pt(n), 90), 0)), ground = tone(p.shade), shown = Object.fromEntries(Object.entries(base).filter(([k, v]) => v != null && v !== PLAIN[k]));
        let look = "", box = "";
        if (p.align && p.align !== "left")
            look += `text-align:${p.align};`;
        const above = ((_h = p.sb) !== null && _h !== void 0 ? _h : 0) + f.after;
        f.after = (_j = p.sa) !== null && _j !== void 0 ? _j : 0;
        if (above)
            look += `margin-top:${pt(above)}pt;`;
        if (left > 0 || (left < 0 && paper))
            box += `margin-left:${screen(mark && indent < 0 ? Math.max(left + indent, 0) : left)}pt;`;
        if (p.ri > 0)
            box += `margin-right:${screen(p.ri)}pt;`;
        if (indent && !mark)
            look += `text-indent:${paper ? pt(indent) : Math.max(pt(indent), -screen(Math.max(left, 0)))}pt;`;
        if (p.sl)
            look += p.slmult ? `line-height:${round((Math.max(p.sl, 60) / 240) * 1.17)};` : p.sl < 0 ? `line-height:${pt(-p.sl)}pt;` : p.sl / 20 > parseFloat(base["font-size"]) * 1.17 ? `line-height:${pt(p.sl)}pt;` : "";
        if (p.pagebb || f.pageBreak)
            look += "break-before:page;";
        f.pageBreak = false;
        if (p.keepn)
            look += "break-after:avoid;";
        if (p.keep)
            look += "break-inside:avoid;";
        if (p.rtl)
            look += "direction:rtl;";
        if (ground)
            look += `background-color:${ground};${dark(ground) && base.color === "#000" ? "color:#fff;" : ""}`;
        for (const [k, b] of Object.entries((_k = p.lines) !== null && _k !== void 0 ? _k : {})) {
            const l = line(b);
            if (l && l !== "none")
                look += `border-${k}:${l};padding-${k}:${pt(b.space || 20)}pt;`;
        }
        const level = p.level != null && p.level < 9 ? p.level + 1 : (_l = levels.get(p.s)) !== null && _l !== void 0 ? _l : 0, stops = tabs.length && count && !fill ? ` data-tabs="${tabs.map((t) => `${t.kind[0]}${pt(t.at)}`).join(" ")}"` : "";
        const wrap = (more, extra = "") => (level && words.trim() ? `<h${Math.min(level, 6)}${attr(cls(more + look + said(shown)), extra)}${stops} dir="auto">${html || "<br>"}</h${Math.min(level, 6)}>` : `<div${attr("p", cls(more + look + said(shown)), extra)}${stops} dir="auto">${html || "<br>"}</div>`);
        let made;
        if (mark) {
            const sign1 = mark.t.replace(/\t/g, " ").trim(), m = Object.fromEntries(Object.entries(looks(mark.c)).filter(([k, v]) => v != null && v !== PLAIN[k]));
            made = `<div class="li ${cls(box + (above ? `margin-top:${pt(above)}pt;` : ""))}"><span${attr("m", cls(`min-width:${pt(Math.max(-indent, 300))}pt;`), cls(said(m)))}>${escapeHtml(sign1)}</span>${wrap("").replace(`margin-top:${pt(above)}pt;`, "")}</div>`;
        }
        else
            made = wrap(box, fill ? "line" : "");
        const boxes = f.boxes.join("");
        f.boxes = [];
        return made + boxes;
    };
    const TAB = '<span class="tab">\t</span>';
    const shutTables = (f, depth) => { while (f.tables.length > depth) {
        const t = f.tables.pop(), html = drawTable(t);
        (f.tables.length ? f.tables[f.tables.length - 1].cur : f.out).push(html);
    } };
    const depthOf = (p) => (p.deep != null ? p.deep : p.intbl ? 1 : 0);
    const place = (f, html, depth) => { shutTables(f, depth); while (f.tables.length < depth)
        f.tables.push({ rows: [], cells: [], cur: [] }); (depth ? f.tables[depth - 1].cur : f.out).push(html); };
    const endParagraph = (depth = depthOf(s.p)) => { flush(); place(s.flow, paragraph(s.flow, s.p, s.c), depth); };
    const endCell = (depth) => {
        flush();
        const f = s.flow;
        shutTables(f, depth);
        while (f.tables.length < depth)
            f.tables.push({ rows: [], cells: [], cur: [] });
        const t = f.tables[depth - 1];
        if (f.runs.length || f.mark || !t.cur.length) {
            f.after = t.cur.length ? f.after : 0;
            t.cur.push(paragraph(f, s.p, s.c));
        }
        t.cells.push(t.cur.join(""));
        t.cur = [];
        f.after = 0;
    };
    const endRow = (depth) => { flush(); const f = s.flow; shutTables(f, depth); const t = f.tables[depth - 1]; if (!t || !t.cells.length)
        return; t.rows.push({ cells: t.cells, def: row !== null && row !== void 0 ? row : { cells: [] } }); t.cells = []; t.cur = []; };
    const drawTable = (t) => {
        var _a, _b, _c, _d, _e, _f, _g, _h, _j, _k, _l, _m, _o, _p, _q, _r, _s, _t;
        if (t.cells.length || t.cur.length)
            t.rows.push({ cells: [...t.cells, ...(t.cur.length ? [t.cur.join("")] : [])], def: row !== null && row !== void 0 ? row : { cells: [] } });
        if (!t.rows.length)
            return "";
        const rows = t.rows.map(({ cells, def }) => {
            var _a;
            let before = (_a = def.left) !== null && _a !== void 0 ? _a : 0;
            const made = [];
            cells.forEach((html, i) => { var _a; const d = (_a = def.cells[i]) !== null && _a !== void 0 ? _a : {}, right = d.right > before ? d.right : before + (def.cells.length ? 60 : 1500); const last = made[made.length - 1]; if (d.merged && last) {
                last.right = right;
                if (html.replace(/<[^>]*>/g, "").trim())
                    last.html += html;
            }
            else
                made.push({ html, d, left: before, right }); before = right; });
            return { made, def };
        });
        const edges = [...new Set(rows.flatMap((r) => r.made.flatMap((c) => [c.left, c.right])))].sort((a, b) => a - b), grid = [];
        for (const e of edges)
            if (!grid.length || e - grid[grid.length - 1] > 30)
                grid.push(e);
        const near = (e) => { let k = 0; for (let i = 1; i < grid.length; i++)
            if (Math.abs(grid[i] - e) < Math.abs(grid[k] - e))
                k = i; return k; };
        for (const r of rows)
            for (const c of r.made) {
                c.a = near(c.left);
                c.z = Math.max(near(c.right), c.a + 1);
            }
        const wide = pt(grid[grid.length - 1] - grid[0]), room = pt(margins.w - margins.l - margins.r), many = grid.length - 1;
        let html = "", y = -1;
        for (const r of rows) {
            y++;
            let cells = "", at1 = 0;
            const def = r.def, gap = (_a = def.gap) !== null && _a !== void 0 ? _a : 0;
            for (const c of r.made) {
                if (c.d.under) {
                    at1 = c.z;
                    continue;
                }
                if (c.a > at1)
                    cells += rows.slice(0, y).some((q) => q.made.some((o) => o.span > 1 && o.y + o.span > y && o.a < c.a && o.z > at1)) ? "" : `<td${c.a - at1 > 1 ? ` colspan="${c.a - at1}"` : ""}></td>`;
                let down = 1;
                if (c.d.over)
                    while ((_b = rows[y + down]) === null || _b === void 0 ? void 0 : _b.made.some((o) => o.d.under && o.a === c.a))
                        down++;
                c.span = down;
                c.y = y;
                let look = "";
                for (const k of ["top", "right", "bottom", "left"]) {
                    const edge1 = (_c = (k === "right" ? c.d.end : c.d[k])) !== null && _c !== void 0 ? _c : (k === "top" ? (y ? (_d = def.across) !== null && _d !== void 0 ? _d : def.top : def.top) : k === "bottom" ? (y + down < rows.length ? (_e = def.across) !== null && _e !== void 0 ? _e : def.bottom : def.bottom) : k === "left" ? (c.a ? (_f = def.down) !== null && _f !== void 0 ? _f : def.left1 : def.left1) : c.z < many ? (_g = def.down) !== null && _g !== void 0 ? _g : def.right1 : def.right1), l = line(edge1);
                    if (l)
                        look += `border-${k}:${l};`;
                }
                const ground = (_h = tone(c.d.shade)) !== null && _h !== void 0 ? _h : (c.d.percent ? shaded(c.d.percent) : null);
                if (ground)
                    look += `background-color:${ground};${dark(ground) ? "color:#fff;" : ""}`;
                look += `padding:${pt((_k = (_j = c.d.padTop) !== null && _j !== void 0 ? _j : def.padTop) !== null && _k !== void 0 ? _k : 0)}pt ${pt((_m = (_l = c.d.padRight) !== null && _l !== void 0 ? _l : def.padRight) !== null && _m !== void 0 ? _m : gap)}pt ${pt((_p = (_o = c.d.padBottom) !== null && _o !== void 0 ? _o : def.padBottom) !== null && _p !== void 0 ? _p : 0)}pt ${pt((_r = (_q = c.d.padLeft) !== null && _q !== void 0 ? _q : def.padLeft) !== null && _r !== void 0 ? _r : gap)}pt;`;
                if (c.d.stand)
                    look += `vertical-align:${c.d.stand};`;
                cells += `<td${c.z - c.a > 1 ? ` colspan="${c.z - c.a}"` : ""}${down > 1 ? ` rowspan="${down}"` : ""}${attr(cls(look))}>${c.html || '<div class="p"><br></div>'}</td>`;
                at1 = c.z;
            }
            const high1 = Math.abs((_s = def.high) !== null && _s !== void 0 ? _s : 0);
            html += `<tr${attr(cls(high1 > 280 ? `height:${pt(high1)}pt;` : ""))}>${cells}</tr>`;
        }
        const group = `<colgroup>${grid.slice(1).map((e, i) => `<col style="width:${round(((e - grid[i]) / (grid[grid.length - 1] - grid[0] || 1)) * 100)}%">`).join("")}</colgroup>`, stand = (_t = { center: "margin-left:auto;margin-right:auto;", right: "margin-left:auto;" }[t.rows[0].def.stand]) !== null && _t !== void 0 ? _t : "";
        return `<div class="tw"><table class="t ${cls(`width:${wide < room * 0.7 ? `${wide}pt` : "100%"};max-width:100%;${!paper && many > 4 ? `min-width:${Math.min(many, 24) * 62}pt;` : ""}${stand}`)}">${group}<tbody>${html}</tbody></table></div>`;
    };
    const shaded = (n) => { const v = Math.round(255 - (Math.min(n, 10000) / 10000) * 255).toString(16).padStart(2, "0"); return `#${v}${v}${v}`; };
    const drawPict = (q, f, link1) => {
        var _a, _b, _c, _d, _e;
        const hex = q.hex.join("").replace(/[^0-9a-fA-F]/g, ""), b = (_a = q.bin) !== null && _a !== void 0 ? _a : new Uint8Array(hex.length >> 1);
        if (!q.bin)
            for (let i = 0; i < b.length; i++)
                b[i] = parseInt(hex.substr(i * 2, 2), 16);
        if (b.length < 8)
            return;
        let w = ((q.goalW || (q.w && q.kind !== "wmf" && q.kind !== "emf" ? q.w * 15 : ((_b = q.w) !== null && _b !== void 0 ? _b : 0) * 0.567)) * ((_c = q.scaleX) !== null && _c !== void 0 ? _c : 100)) / 100, h = ((q.goalH || (q.h && q.kind !== "wmf" && q.kind !== "emf" ? q.h * 15 : ((_d = q.h) !== null && _d !== void 0 ? _d : 0) * 0.567)) * ((_e = q.scaleY) !== null && _e !== void 0 ? _e : 100)) / 100;
        if (q.box)
            [w, h] = q.box;
        const most = margins.w - margins.l - margins.r;
        if (w > most && w) {
            h = (h * most) / w;
            w = most;
        }
        const one = drawable(q.kind, b), look = `width:${w > 0 ? `${pt(w)}pt` : "auto"};${w > 0 && h > 0 ? `aspect-ratio:${round(pt(w))}/${round(pt(h))};` : ""}`;
        f.runs.push({ html: `<span class="f ${cls(look)}">${one ? `<img decoding="sync" alt="" src="data:${one[0]};base64,${base64(one[1])}">` : '<span class="none"></span>'}</span>`, c: {}, link: link1 });
    };
    const word = (w, n) => {
        var _a, _b, _c, _d, _e, _f, _g;
        const on = n !== 0;
        switch (w) {
            case "par":
            case "nestpar":
                if (s.to === "body") {
                    if (shape === null || shape === void 0 ? void 0 : shape.fallback)
                        return;
                    endParagraph();
                }
                return;
            case "sect":
                if (s.to === "body") {
                    if (s.flow.runs.length)
                        endParagraph(0);
                    shutTables(s.flow, 0);
                    endSection();
                }
                return;
            case "line":
                flush();
                return put("<br>");
            case "softline":
            case "softpage":
            case "lastrenderedpagebreak": return;
            case "page":
                flush();
                if (s.to === "body") {
                    if (s.flow.runs.some((r) => r.html || r.t.trim()))
                        endParagraph();
                    s.flow.pageBreak = true;
                }
                return;
            case "column": return;
            case "tab":
                flush();
                return s.to === "body" ? put(TAB) : s.to === "mark" ? text("\t") : undefined;
            case "cell":
                if (s.to === "body")
                    endCell(1);
                return;
            case "nestcell":
                if (s.to === "body")
                    endCell(Math.max((_a = s.p.deep) !== null && _a !== void 0 ? _a : 2, 2));
                return;
            case "row":
                if (s.to === "body" || s.to === "row")
                    endRow(1);
                return;
            case "nestrow":
                endRow(Math.max(s.flow.tables.length, 2));
                return;
            case "u": {
                flush();
                let code = n < 0 ? n + 65536 : n;
                if (code >= 0xf000 && code <= 0xf0ff)
                    text(sign(code & 255, (_d = (_c = fonts.get((_b = s.c.f) !== null && _b !== void 0 ? _b : first)) === null || _c === void 0 ? void 0 : _c.name) !== null && _d !== void 0 ? _d : ""));
                else if (code >= 0 && code < 65536) {
                    const c = String.fromCharCode(code);
                    if (code >= 0xd800 && code < 0xdc00)
                        high = c;
                    else {
                        text(high && code >= 0xdc00 && code < 0xe000 ? high + c : code >= 0xd800 && code < 0xe000 ? "" : c);
                        high = "";
                    }
                }
                else if (code > 65535 && code < 0x110000)
                    text(String.fromCodePoint(code));
                skip = s.uc;
                return;
            }
            case "uc":
                s = { ...s, uc: Math.max(n !== null && n !== void 0 ? n : 1, 0) };
                return;
            case "chpgn":
                flush();
                return put('<span class="pn">1</span>');
            case "chdate":
            case "chdpl":
            case "chdpa":
                flush();
                return text(new Date().toLocaleDateString());
            case "chtime":
                flush();
                return text(new Date().toLocaleTimeString());
            case "chftn":
            case "sectnum": return;
            case "plain":
                flush();
                s.c = { fs: 24 };
                return;
            case "f":
                flush();
                if (s.to === "fonts") {
                    entry = { name: "" };
                    fonts.set(n !== null && n !== void 0 ? n : 0, entry);
                }
                else
                    set(s.slot === "db" ? { db: n } : { f: n });
                return;
            case "af":
                flush();
                if (s.slot === "db")
                    set({ db: n });
                else if (s.slot)
                    set({ f: n });
                return;
            case "loch":
            case "hich":
                flush();
                s = { ...s, slot: "lo" };
                return;
            case "dbch":
                flush();
                s = { ...s, slot: "db" };
                return;
            case "ltrch":
            case "rtlch":
                flush();
                s = { ...s, slot: undefined };
                return;
            case "fs":
                flush();
                return set({ fs: n !== null && n !== void 0 ? n : 24 });
            case "b":
                flush();
                return set({ b: on });
            case "i":
                flush();
                return set({ i: on });
            case "strike":
            case "striked":
                flush();
                return set({ strike: on });
            case "ulnone":
                flush();
                return set({ ul: undefined });
            case "super":
            case "sub":
                flush();
                return set({ up: on ? w : undefined });
            case "nosupersub":
                flush();
                return set({ up: undefined });
            case "up":
            case "dn":
                flush();
                return set({ up: (n !== null && n !== void 0 ? n : 6) ? (n !== null && n !== void 0 ? n : 6) * (w === "dn" ? -1 : 1) : undefined });
            case "cf":
                flush();
                return set({ cf: n !== null && n !== void 0 ? n : 0 });
            case "cb":
            case "chcbpat":
                flush();
                return set({ cb: n !== null && n !== void 0 ? n : 0 });
            case "highlight":
                flush();
                return set({ mark: n !== null && n !== void 0 ? n : 0 });
            case "caps":
                flush();
                return set({ caps: on });
            case "scaps":
                flush();
                return set({ scaps: on });
            case "v":
            case "webhidden":
                flush();
                return w === "v" ? set({ hidden: on }) : undefined;
            case "deleted":
                flush();
                return set({ gone: on });
            case "expndtw":
                flush();
                return set({ gap: n !== null && n !== void 0 ? n : 0 });
            case "expnd":
                flush();
                return set({ gap: (n !== null && n !== void 0 ? n : 0) * 5 });
            case "pard":
                if (s.to === "styles")
                    return;
                flush();
                s.p = {};
                edge = null;
                return;
            case "ql": return par({ align: "left" });
            case "qr": return par({ align: "right" });
            case "qc": return par({ align: "center" });
            case "qj":
            case "qd": return par({ align: "justify" });
            case "li":
            case "lin": return par({ li: n !== null && n !== void 0 ? n : 0 });
            case "ri":
            case "rin": return par({ ri: n !== null && n !== void 0 ? n : 0 });
            case "fi": return par({ fi: n !== null && n !== void 0 ? n : 0 });
            case "sb": return par({ sb: n !== null && n !== void 0 ? n : 0 });
            case "sa": return par({ sa: n !== null && n !== void 0 ? n : 0 });
            case "sl": return par({ sl: n !== null && n !== void 0 ? n : 0 });
            case "slmult": return par({ slmult: n });
            case "s":
                if (s.to === "styles")
                    style = { n: n !== null && n !== void 0 ? n : 0, name: "" };
                else
                    par({ s: n });
                return;
            case "outlinelevel":
                if (s.to === "styles") {
                    if (style)
                        style.level = n;
                }
                else
                    par({ level: n });
                return;
            case "keepn": return par({ keepn: on });
            case "keep": return par({ keep: on });
            case "pagebb": return par({ pagebb: on });
            case "rtlpar": return par({ rtl: true });
            case "ltrpar": return par({ rtl: false });
            case "intbl": return par({ intbl: true });
            case "itap": return par({ deep: n !== null && n !== void 0 ? n : 0 });
            case "cbpat": return par({ shade: n });
            case "tx":
                par({ tabs: [...((_e = s.p.tabs) !== null && _e !== void 0 ? _e : []), { at: n !== null && n !== void 0 ? n : 0, kind: (_f = s.p.next) !== null && _f !== void 0 ? _f : "left", dots: s.p.dots }], next: undefined, dots: undefined });
                return;
            case "tqr": return par({ next: "right" });
            case "tqc": return par({ next: "center" });
            case "tqdec": return par({ next: "right" });
            case "tldot":
            case "tlmdot":
            case "tlhyph":
            case "tlul":
            case "tlth": return par({ dots: true });
            case "deftab":
                every = n || 720;
                return;
            case "brdrt":
            case "brdrb":
            case "brdrl":
            case "brdrr":
            case "box": {
                const lines = { ...((_g = s.p.lines) !== null && _g !== void 0 ? _g : {}) };
                edge = {};
                if (w === "box")
                    for (const k of ["top", "right", "bottom", "left"])
                        lines[k] = edge;
                else
                    lines[{ t: "top", b: "bottom", l: "left", r: "right" }[w[4]]] = edge;
                return par({ lines });
            }
            case "clbrdrt":
                cell.top = edge = {};
                return;
            case "clbrdrb":
                cell.bottom = edge = {};
                return;
            case "clbrdrl":
                cell.left = edge = {};
                return;
            case "clbrdrr":
                cell.rightLine = edge = {};
                return;
            case "trbrdrt":
                if (row)
                    row.top = edge = {};
                return;
            case "trbrdrb":
                if (row)
                    row.bottom = edge = {};
                return;
            case "trbrdrl":
                if (row)
                    row.left1 = edge = {};
                return;
            case "trbrdrr":
                if (row)
                    row.right1 = edge = {};
                return;
            case "trbrdrh":
                if (row)
                    row.across = edge = {};
                return;
            case "trbrdrv":
                if (row)
                    row.down = edge = {};
                return;
            case "brdrw":
                if (edge)
                    edge.w = n;
                return;
            case "brdrcf":
                if (edge)
                    edge.c = n;
                return;
            case "brsp":
                if (edge)
                    edge.space = n;
                return;
            case "trowd":
                flush();
                row = { cells: [], left: 0 };
                cell = {};
                edge = null;
                return;
            case "trleft":
                if (row)
                    row.left = n !== null && n !== void 0 ? n : 0;
                return;
            case "trgaph":
                if (row)
                    row.gap = Math.max(n !== null && n !== void 0 ? n : 0, 0);
                return;
            case "trrh":
                if (row)
                    row.high = n;
                return;
            case "trqc":
                if (row)
                    row.stand = "center";
                return;
            case "trqr":
                if (row)
                    row.stand = "right";
                return;
            case "trpaddl":
                if (row)
                    row.padLeft = n;
                return;
            case "trpaddr":
                if (row)
                    row.padRight = n;
                return;
            case "trpaddt":
                if (row)
                    row.padTop = n;
                return;
            case "trpaddb":
                if (row)
                    row.padBottom = n;
                return;
            case "clpadl":
                cell.padTop = n;
                return;
            case "clpadt":
                cell.padLeft = n;
                return;
            case "clpadr":
                cell.padRight = n;
                return;
            case "clpadb":
                cell.padBottom = n;
                return;
            case "clvmgf":
                cell.over = true;
                return;
            case "clvmrg":
                cell.under = true;
                return;
            case "clmrg":
                cell.merged = true;
                return;
            case "clcbpat":
                cell.shade = n;
                return;
            case "clshdng":
                cell.percent = n;
                return;
            case "clvertalc":
                cell.stand = "middle";
                return;
            case "clvertalb":
                cell.stand = "bottom";
                return;
            case "cellx":
                if (!row)
                    row = { cells: [], left: 0 };
                {
                    const { rightLine, ...rest } = cell;
                    row.cells.push({ ...rest, end: rightLine, right: n !== null && n !== void 0 ? n : 0 });
                }
                cell = {};
                edge = null;
                return;
            case "ansicpg":
                if (n)
                    page = n;
                return;
            case "mac":
                page = 10000;
                return;
            case "pc":
                page = 437;
                return;
            case "pca":
                page = 850;
                return;
            case "deff":
                first = n !== null && n !== void 0 ? n : 0;
                return;
            case "paperw":
                if (n > 1000)
                    margins.w = n;
                return;
            case "paperh":
                if (n > 1000)
                    margins.h = n;
                return;
            case "margl":
                margins.l = n !== null && n !== void 0 ? n : 0;
                return;
            case "margr":
                margins.r = n !== null && n !== void 0 ? n : 0;
                return;
            case "margt":
                margins.t = Math.abs(n !== null && n !== void 0 ? n : 0);
                return;
            case "margb":
                margins.b = Math.abs(n !== null && n !== void 0 ? n : 0);
                return;
            case "sectd":
                columns = 1;
                breaking = true;
                titled = false;
                return;
            case "cols":
                columns = n !== null && n !== void 0 ? n : 1;
                return;
            case "sbknone":
                breaking = false;
                return;
            case "sbkpage":
            case "sbkodd":
            case "sbkeven":
                breaking = true;
                return;
            case "titlepg":
                titled = true;
                if (!sections)
                    section.titled = true;
                return;
            case "pgwsxn":
                if (!sections && n > 1000)
                    margins.w = n;
                return;
            case "pghsxn":
                if (!sections && n > 1000)
                    margins.h = n;
                return;
            case "marglsxn":
                if (!sections)
                    margins.l = n !== null && n !== void 0 ? n : 0;
                return;
            case "margrsxn":
                if (!sections)
                    margins.r = n !== null && n !== void 0 ? n : 0;
                return;
            case "margtsxn":
                if (!sections)
                    margins.t = Math.abs(n !== null && n !== void 0 ? n : 0);
                return;
            case "margbsxn":
                if (!sections)
                    margins.b = Math.abs(n !== null && n !== void 0 ? n : 0);
                return;
            case "fcharset":
                if (entry) {
                    entry.symbol = n === 2;
                    if (CHARSET[n])
                        entry.page = CHARSET[n];
                }
                return;
            case "cpg":
                if (entry && n)
                    entry.page = n;
                return;
            case "froman":
                if (entry)
                    entry.like = "'Times New Roman',serif";
                return;
            case "fswiss":
                if (entry)
                    entry.like = "Arial,Helvetica,sans-serif";
                return;
            case "fmodern":
                if (entry)
                    entry.like = "Courier,monospace";
                return;
            case "fscript":
                if (entry)
                    entry.like = "cursive";
                return;
            case "red":
            case "green":
            case "blue":
                if (s.to === "colors") {
                    flush();
                    list !== null && list !== void 0 ? list : (list = [0, 0, 0]);
                    list[{ red: 0, green: 1, blue: 2 }[w]] = n !== null && n !== void 0 ? n : 0;
                }
                return;
            case "pngblip":
                if (pict)
                    pict.kind = "png";
                return;
            case "jpegblip":
                if (pict)
                    pict.kind = "jpeg";
                return;
            case "emfblip":
                if (pict)
                    pict.kind = "emf";
                return;
            case "wmetafile":
                if (pict)
                    pict.kind = "wmf";
                return;
            case "dibitmap":
                if (pict)
                    pict.kind = "dib";
                return;
            case "picw":
                if (pict)
                    pict.w = n;
                return;
            case "pich":
                if (pict)
                    pict.h = n;
                return;
            case "picwgoal":
                if (pict)
                    pict.goalW = n;
                return;
            case "pichgoal":
                if (pict)
                    pict.goalH = n;
                return;
            case "picscalex":
                if (pict)
                    pict.scaleX = n;
                return;
            case "picscaley":
                if (pict)
                    pict.scaleY = n;
                return;
            case "shpleft":
                if (shape)
                    shape.l = n;
                return;
            case "shpright":
                if (shape)
                    shape.r = n;
                return;
            case "shptop":
                if (shape)
                    shape.t = n;
                return;
            case "shpbottom":
                if (shape)
                    shape.b = n;
                return;
        }
        if (UNDER[w] != null) {
            flush();
            return set({ ul: on ? UNDER[w] : undefined });
        }
        if (LINES[w]) {
            if (edge)
                edge.kind = LINES[w];
            return;
        }
        if (SAID[w]) {
            if (skip) {
                skip--;
                return;
            }
            flush();
            return text(SAID[w]);
        }
    };
    const endSection = () => {
        const f = s.flow;
        if (f !== body)
            return;
        sections++;
        const from = f.from;
        f.from = f.out.length;
        if (columns > 1 && f.out.length > from) {
            const inside = f.out.splice(from).join("");
            f.out.push(`<div class="${cls(`column-count:${Math.min(columns, 4)};${paper ? "" : "column-width:210pt;"}column-gap:18pt;`)}">${inside}</div>`);
            f.from = f.out.length;
        }
        if (breaking)
            f.pageBreak = true;
    };
    const destination = (w, starred) => {
        var _a, _b, _c, _d, _e, _f;
        if (s.to === "skip" && w !== "ud")
            return true;
        const go = (to, more = {}) => { flush(); s = { ...s, to, ...more }; return true; };
        if (w === "fonttbl")
            return go("fonts");
        if (w === "colortbl")
            return go("colors");
        if (w === "stylesheet")
            return go("styles");
        if (w === "info")
            return go("info");
        if (w === "title")
            return s.to === "info" ? go("title") : true;
        if (w === "listtext" || w === "pntext")
            return s.to === "body" ? go("mark") : go("skip");
        if (w === "pict") {
            const inside = s.to === "body" || s.to === "shape";
            if (!inside)
                return go("skip");
            pict = { hex: [], flow: s.flow, link: s.link, box: s.to === "shape" && (shape === null || shape === void 0 ? void 0 : shape.r) > (shape === null || shape === void 0 ? void 0 : shape.l) ? [shape.r - shape.l, shape.b - shape.t] : null };
            return go("pict", { ends: "pict" });
        }
        if (w === "field") {
            return go(s.to, { ends: "field", field: { words: "" } });
        }
        if (w === "fldinst") {
            field = (_a = s.field) !== null && _a !== void 0 ? _a : { words: "" };
            return go("field");
        }
        if (w === "fldrslt") {
            const say = (_c = (_b = s.field) === null || _b === void 0 ? void 0 : _b.words) !== null && _c !== void 0 ? _c : "", m = /\bHYPERLINK\s+(?:(\\l)\s+)?(?:"([^"]*)"|([^\s"\\]+))?(?:\s+\\l\s+"([^"]*)")?/i.exec(say.replace(/\\(?=[a-z] )/g, "\\"));
            if (/^\s*(PAGE|NUMPAGES)\b/i.test(say) && s.to === "body")
                return go("skip", { ends: "number", numbered: /NUM/i.test(say) ? "" : "pn" });
            return go(s.to === "field" ? "body" : s.to, m && (m[2] || m[3] || m[4]) ? { link: m[1] ? `#${(_d = m[2]) !== null && _d !== void 0 ? _d : m[3]}` : ((_e = m[2]) !== null && _e !== void 0 ? _e : m[3]) ? ((_f = m[2]) !== null && _f !== void 0 ? _f : m[3]) : `#${m[4]}` } : {});
        }
        if (w === "bkmkstart") {
            book = "";
            return go("book", { ends: "book" });
        }
        if (w === "footnote") {
            if (s.to !== "body")
                return go("skip");
            flush();
            const inside = flow(), n = notes.push(null);
            s.flow.runs.push({ html: `<sup class="cite"><a id="c${n}" href="#n${n}">${n}</a></sup>`, c: {} });
            return go("body", { ends: "note", note: n, outer: s.flow, flow: inside, p: {}, c: { fs: 20 }, link: undefined });
        }
        if (HEADS[w]) {
            const inside = flow();
            inside.quiet = true;
            return go("body", { ends: "head", which: HEADS[w], flow: inside, p: {}, c: { fs: 24 }, link: undefined });
        }
        if (w === "shp") {
            return go("shape", { ends: "shape", around: shape }) && ((shape = {}), true);
        }
        if (w === "shpinst")
            return true;
        if (w === "shppict")
            return true;
        if (w === "shptxt") {
            const inside = flow();
            return go("body", { ends: "box", outer: s.flow, flow: inside, p: {}, link: undefined });
        }
        if (w === "sp" && s.to === "shape")
            return true;
        if (w === "sv" && s.to === "shape")
            return true;
        if (w === "sn" && s.to === "shape")
            return go("skip");
        if (w === "object")
            return true;
        if (w === "result")
            return true;
        if (w === "upr") {
            return go("skip", { upr: s.to });
        }
        if (w === "ud") {
            const back = s.upr;
            return back ? go(back, { upr: undefined }) : true;
        }
        if (w === "nesttableprops")
            return go("row", { ends: "row", outside: row });
        if (w === "moMath" || w === "moMathPara" || w === "mmath")
            return true;
        if (LEFT_OUT.has(w) || /^m[A-Za-z]+Pr$/.test(w) || (starred && !KNOWN_STARRED.has(w)))
            return go("skip");
        return false;
    };
    const close = () => {
        var _a;
        flush();
        const was = s;
        s = (_a = stack.pop()) !== null && _a !== void 0 ? _a : { ...s };
        if (was.ends)
            finish(was);
    };
    const finish = (was) => {
        var _a, _b;
        var _c;
        if (was.ends === "pict" && pict) {
            const q = pict;
            pict = null;
            const gone = was.c.hidden || was.c.gone;
            if (!gone)
                drawPict(q, q.flow, q.link);
        }
        else if (was.ends === "number")
            put(`<span class="${was.numbered || "pc"}">1</span>`);
        else if (was.ends === "book") {
            if (book.trim() && s.flow)
                s.flow.runs.push({ html: `<a id="${escapeHtml(encodeURIComponent(book.trim()))}"></a>`, c: s.c, link: s.link });
            book = "";
        }
        else if (was.ends === "note") {
            const f = was.flow;
            if (f.runs.length || !f.out.length)
                f.out.push(paragraph(f, was.p, was.c));
            shutTables(f, 0);
            notes[was.note - 1] = `<div class="note"><a id="n${was.note}" href="#c${was.note}">${was.note}</a><div>${f.out.join("")}</div></div>`;
        }
        else if (was.ends === "head") {
            const f = was.flow;
            if (f.runs.length)
                f.out.push(paragraph(f, was.p, was.c));
            shutTables(f, 0);
            (_a = parts[_c = was.which]) !== null && _a !== void 0 ? _a : (parts[_c] = f.out.join(""));
        }
        else if (was.ends === "box") {
            const f = was.flow;
            if (f.runs.length)
                f.out.push(paragraph(f, was.p, was.c));
            shutTables(f, 0);
            const inside = f.out.join("");
            if (inside.replace(/<[^>]*>/g, "").trim() || /<img/.test(inside))
                was.outer.boxes.push(`<div class="box">${inside}</div>`);
        }
        else if (was.ends === "row")
            row = was.outside;
        else if (was.ends === "shape")
            shape = (_b = was.around) !== null && _b !== void 0 ? _b : null;
    };
    let i = at, fresh = false;
    const size = source.length;
    while (i < size) {
        const c = source.charCodeAt(i);
        if (c === 123) {
            flush();
            skip = 0;
            stack.push(s);
            s = { ...s, ends: undefined };
            fresh = true;
            i++;
            continue;
        }
        if (c === 125) {
            skip = 0;
            if (!stack.length)
                break;
            close();
            i++;
            fresh = false;
            if (!stack.length)
                break;
            continue;
        }
        if (c === 13 || c === 10) {
            i++;
            continue;
        }
        if (c !== 92) {
            if (s.to === "skip" || s.to === "shape" || s.to === "info" || s.to === "row") {
                while (i < size) {
                    const d = source.charCodeAt(i);
                    if (d === 92 || d === 123 || d === 125)
                        break;
                    i++;
                }
                fresh = false;
                continue;
            }
            let j = i;
            while (j < size) {
                const d = source.charCodeAt(j);
                if (d === 92 || d === 123 || d === 125 || d === 13 || d === 10)
                    break;
                j++;
            }
            let t = source.slice(i, j);
            i = j;
            fresh = false;
            if (skip) {
                const n = Math.min(skip, t.length);
                t = t.slice(n);
                skip -= n;
            }
            if (s.to === "pict") {
                if (pict)
                    pict.hex.push(t);
            }
            else
                bytes += s.to === "body" || s.to === "mark" ? t.replace(/\t/g, " ") : t;
            continue;
        }
        const d = source[i + 1];
        if (d === undefined)
            break;
        if (!/[a-zA-Z]/.test(d)) {
            i += 2;
            if (d === "'") {
                const v = parseInt(source.slice(i, i + 2), 16);
                i += 2;
                if (skip)
                    skip--;
                else if (!Number.isNaN(v) && s.to !== "skip" && s.to !== "shape" && s.to !== "pict")
                    bytes += String.fromCharCode(v);
                fresh = false;
                continue;
            }
            if (d === "*") {
                if (!fresh)
                    continue;
                const m = /^\s*\\([a-zA-Z]+)(-?\d*) ?/.exec(source.slice(i, i + 60));
                if (m) {
                    if (destination(m[1], true))
                        i += m[0].length;
                }
                else
                    s = { ...s, to: "skip" };
                fresh = false;
                continue;
            }
            fresh = false;
            if (skip) {
                skip--;
                continue;
            }
            if (d === "\\" || d === "{" || d === "}")
                bytes += d;
            else if (d === "~") {
                flush();
                text("\u00a0");
            }
            else if (d === "_") {
                flush();
                text("\u2011");
            }
            else if (d === "-") {
                flush();
                text("\u00ad");
            }
            else if (d === "\n" || d === "\r") {
                if (s.to === "body")
                    endParagraph();
            }
            else if (d === "\t")
                put(TAB);
            continue;
        }
        let j = i + 1;
        while (j < size && ((source.charCodeAt(j) | 32) >= 97 && (source.charCodeAt(j) | 32) <= 122))
            j++;
        const w = source.slice(i + 1, j);
        let n = null, k = j;
        if (source[k] === "-")
            k++;
        const from = k;
        while (k < size && source.charCodeAt(k) >= 48 && source.charCodeAt(k) <= 57)
            k++;
        if (k > from) {
            n = parseInt(source.slice(j, k), 10);
            j = k;
        }
        if (source[j] === " ")
            j++;
        i = j;
        if (w === "bin") {
            const many = Math.max(Math.min(n !== null && n !== void 0 ? n : 0, size - i), 0);
            if (s.to === "pict" && pict && many) {
                pict.bin = new Uint8Array(many);
                for (let q = 0; q < many; q++)
                    pict.bin[q] = source.charCodeAt(i + q);
            }
            i += many;
            fresh = false;
            continue;
        }
        const start = fresh;
        fresh = false;
        if ((start || /^(footnote|pict|listtext|pntext)$/.test(w)) && destination(w, false))
            continue;
        if (s.to === "skip" || s.to === "info")
            continue;
        if (skip && !SAID[w] && w !== "u")
            skip = Math.max(skip - 1, 0);
        if (n !== null && Math.abs(n) > 1e9)
            n = 0;
        word(w, n);
    }
    while (stack.length)
        close();
    flush();
    s = { ...s, flow: body };
    if (body.runs.length || body.mark)
        place(body, paragraph(body, s.p, s.c), depthOf(s.p));
    shutTables(body, 0);
    if (columns > 1) {
        breaking = false;
        endSection();
    }
    const kept = (h) => (h && (h.replace(/<[^>]+>|\s|&nbsp;/g, "") || /<img/.test(h)) ? h : ""), above = kept(section.titled ? (_b = parts.headFirst) !== null && _b !== void 0 ? _b : "" : (_c = parts.head) !== null && _c !== void 0 ? _c : parts.headLeft), below = kept(section.titled ? (_d = parts.footFirst) !== null && _d !== void 0 ? _d : "" : (_e = parts.foot) !== null && _e !== void 0 ? _e : parts.footLeft);
    const html = `${above ? `<div class="head">${above}</div>` : ""}${body.out.join("")}${notes.filter(Boolean).length ? `<div class="notes">${notes.filter(Boolean).join("")}</div>` : ""}${below ? `<div class="foot">${below}</div>` : ""}`;
    const look = said(Object.fromEntries(Object.entries(looks({ f: first, fs: 24 })).filter(([k, v]) => v != null && v !== PLAIN[k])));
    return {
        kind: "text", title: title.trim(), body: `<div class="doc text rtf" data-every="${pt(every)}">${html}</div>`, css: `${BASE}${MORE}.doc{${look}}\n${css}`, pictures: [], text: plain.join("\n").replace(/\n{3,}/g, "\n\n").trim(),
        page: { width: pt(margins.w), height: pt(margins.h), top: Math.min(pt(margins.t), 170), right: Math.min(pt(margins.r), 170), bottom: Math.min(pt(margins.b), 170), left: Math.min(pt(margins.l), 170) }, sheets: 0, slides: 0, tables: [], wide: 0,
    };
}
const MORE = `:where(.doc .line){display:flex;align-items:baseline;gap:4pt}:where(.doc .fill){flex:1;min-width:12pt}:where(.doc .fill.dots){border-bottom:1px dotted currentColor}:where(.doc .box){border:.75pt solid #999;padding:4pt 6pt;margin:6pt 0}\n`;
const EMPTY = /^(?:br|img|col|hr|wbr|input)$/, tw = (n) => Math.round(n * 20), emu = (n) => Math.max(Math.round(n * 12700), 1);
const plainText = (s) => s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, n) => { var _a; return ((_a = { amp: "&", lt: "<", gt: ">", quot: '"', nbsp: "\u00a0", apos: "'" }[n]) !== null && _a !== void 0 ? _a : (n[0] === "#" ? String.fromCodePoint(/^#x/i.test(n) ? parseInt(n.slice(2), 16) : +n.slice(1)) : m)); });
const xml = (s) => escapeHtml(String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]|[\ud800-\udfff]/gu, ""));
function tree(html) {
    var _a;
    const root = { tag: "root", a: {}, c: [] }, open = [root], find = /<(\/?)([a-zA-Z][\w-]*)((?:"[^"]*"|'[^']*'|[^"'>])*?)(\/?)>/g;
    let at = 0;
    for (let m; (m = find.exec(html));) {
        if (m.index > at)
            open[open.length - 1].c.push(plainText(html.slice(at, m.index)));
        at = find.lastIndex;
        if (m[1]) {
            let i = open.length - 1;
            while (i > 0 && open[i].tag !== m[2])
                i--;
            if (i > 0) {
                open[i].end = at;
                open.length = i;
            }
            continue;
        }
        const node = { tag: m[2], a: {}, c: [], start: m.index };
        for (const [, k, v] of m[3].matchAll(/([\w:-]+)(?:="([^"]*)")?/g))
            node.a[k] = plainText(v !== null && v !== void 0 ? v : "");
        node.is = new Set(((_a = node.a.class) !== null && _a !== void 0 ? _a : "").split(" ").filter(Boolean));
        open[open.length - 1].c.push(node);
        if (!m[4] && !EMPTY.test(m[2]))
            open.push(node);
    }
    if (at < html.length)
        open[open.length - 1].c.push(plainText(html.slice(at)));
    return root;
}
const NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"';
const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships", DOT = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";
const KINDS = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", bmp: "image/bmp", tif: "image/tiff", tiff: "image/tiff", svg: "image/svg+xml" };
const RTL = /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufefc]/, LETTER = /[\p{L}]/u;
function wordParts(page) {
    var _a, _b, _c, _d, _e, _f, _g, _h, _j, _k;
    if (page.kind !== "text")
        return null;
    const looks = new Map();
    for (const [, name, said] of page.css.matchAll(/^\.([\w]+)\{([^}]*)\}$/gm))
        looks.set(name, Object.fromEntries(said.split(";").map((d) => { const i = d.indexOf(":"); return [d.slice(0, i), d.slice(i + 1)]; }).filter(([k]) => k)));
    const root = tree(page.body), doc = (_a = root.c.find((x) => { var _a; return (_a = x.is) === null || _a === void 0 ? void 0 : _a.has("doc"); })) !== null && _a !== void 0 ? _a : root, across = page.page.width - page.page.left - page.page.right;
    const pt = (v, size = 12) => { var _a; const m = /^(-?[\d.]+)(pt|px|em|%)?$/.exec(v !== null && v !== void 0 ? v : ""); return m ? +m[1] * ((_a = { px: 0.75, em: size, "%": size / 100 }[m[2]]) !== null && _a !== void 0 ? _a : 1) : null; };
    const START = { font: "Times New Roman", size: 12, bold: false, italic: false, color: "#000", line: "1.17" };
    const declared = (x) => { const out = {}; for (const c of x.is)
        Object.assign(out, looks.get(c)); return out; };
    const inherit = (was, d, x) => {
        var _a, _b;
        const s = { ...was };
        if (d["font-family"])
            s.font = d["font-family"].split(",")[0].replace(/['"]/g, "").trim();
        const up = d["vertical-align"];
        if (up === "super" || up === "sub")
            s.up = up;
        else {
            if (d["font-size"])
                s.size = (_a = pt(d["font-size"], was.size)) !== null && _a !== void 0 ? _a : s.size;
            if (/pt$/.test(up !== null && up !== void 0 ? up : ""))
                s.lift = pt(up);
        }
        if (d["font-weight"])
            s.bold = d["font-weight"] === "bold";
        if (d["font-style"])
            s.italic = d["font-style"] === "italic";
        if (d.color)
            s.color = d.color.toLowerCase();
        if (d["text-transform"])
            s.caps = d["text-transform"] === "uppercase";
        if (d["font-variant"])
            s.small = d["font-variant"] === "small-caps";
        if (d["letter-spacing"])
            s.gap = (_b = pt(d["letter-spacing"], s.size)) !== null && _b !== void 0 ? _b : 0;
        if (d["text-align"])
            s.align = d["text-align"];
        if (d["line-height"] && d["line-height"] !== "0")
            s.line = d["line-height"];
        if (d.direction)
            s.rtl = d.direction === "rtl";
        if (d.display === "none")
            s.hidden = true;
        const under = d["text-decoration"];
        if (under) {
            s.strike = /line-through/.test(under);
            s.under = /underline/.test(under) ? (/double/.test(under) ? "double" : /dotted/.test(under) ? "dotted" : /dashed/.test(under) ? "dash" : /wavy/.test(under) ? "wave" : "single") : null;
        }
        if (d["background-color"] && x && /^(span|a)$/.test(x.tag))
            s.ground = d["background-color"];
        return s;
    };
    const hex = (c) => { const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(c !== null && c !== void 0 ? c : ""); return m ? (m[1].length === 3 ? [...m[1]].map((x) => x + x).join("") : m[1]).toUpperCase() : null; };
    const line = (v) => { var _a, _b; const m = /^([\d.]+)pt (\w+) (#\w+)/.exec(v !== null && v !== void 0 ? v : ""); return m ? { size: Math.max(Math.min(Math.round(m[1] * 8), 96), 2), kind: (_a = { solid: "single", double: "double", dotted: "dotted", dashed: "dashed", ridge: "threeDEmboss", groove: "threeDEngrave", inset: "inset", outset: "outset" }[m[2]]) !== null && _a !== void 0 ? _a : "single", color: (_b = hex(m[3])) !== null && _b !== void 0 ? _b : "000000" } : null; };
    const SIDES = ["top", "left", "bottom", "right"], edge = (side, l, space = 0) => `<w:${side} w:val="${l.kind}" w:sz="${l.kind === "double" ? Math.max(Math.round(l.size / 3), 4) : l.size}" w:space="${space}" w:color="${l.color}"/>`;
    let normal = START, counts = new Map();
    const headings = new Map();
    const face = (s) => `<w:rFonts w:ascii="${xml(s.font)}" w:hAnsi="${xml(s.font)}" w:eastAsia="${xml(s.font)}" w:cs="${xml(s.font)}"/>`, onOff = (tag, on) => `<w:${tag}${on ? "" : ' w:val="0"'}/>`;
    const letters = (s, base, text = "") => {
        var _a, _b, _c;
        let out = "";
        const rtl = RTL.test(text);
        if (s.font !== base.font)
            out += face(s);
        if (s.bold !== base.bold)
            out += onOff("b", s.bold) + onOff("bCs", s.bold);
        if (s.italic !== base.italic)
            out += onOff("i", s.italic) + onOff("iCs", s.italic);
        if (!!s.caps !== !!base.caps)
            out += onOff("caps", s.caps);
        if (!!s.small !== !!base.small)
            out += onOff("smallCaps", s.small);
        if (s.strike)
            out += "<w:strike/>";
        if (s.color !== base.color && hex(s.color))
            out += `<w:color w:val="${hex(s.color)}"/>`;
        if (((_a = s.gap) !== null && _a !== void 0 ? _a : 0) !== ((_b = base.gap) !== null && _b !== void 0 ? _b : 0))
            out += `<w:spacing w:val="${tw((_c = s.gap) !== null && _c !== void 0 ? _c : 0)}"/>`;
        if (s.lift)
            out += `<w:position w:val="${Math.round(s.lift * 2)}"/>`;
        if (s.size !== base.size)
            out += `<w:sz w:val="${Math.round(s.size * 2)}"/><w:szCs w:val="${Math.round(s.size * 2)}"/>`;
        if (s.under)
            out += `<w:u w:val="${s.under}"/>`;
        if (hex(s.ground))
            out += `<w:shd w:val="clear" w:color="auto" w:fill="${hex(s.ground)}"/>`;
        if (s.up)
            out += `<w:vertAlign w:val="${s.up === "super" ? "superscript" : "subscript"}"/>`;
        if (rtl)
            out += "<w:rtl/>";
        return out ? `<w:rPr>${out}</w:rPr>` : "";
    };
    const words = (t) => t.split(/(\t|\n|\u00ad|\u2011)/).map((p) => (!p ? "" : p === "\t" ? "<w:tab/>" : p === "\n" ? "<w:br/>" : p === "\u00ad" ? "<w:softHyphen/>" : p === "\u2011" ? "<w:noBreakHyphen/>" : `<w:t xml:space="preserve">${xml(p)}</w:t>`)).join("");
    const media = [], known = new Map(), names = new Map(), placed = new Set();
    let ids = 0, marks = 0;
    const part = () => ({ rels: [], links: new Map() });
    const relate = (into, kind, target, outside) => { const key = `${kind} ${target}`; if (!into.links.has(key)) {
        into.links.set(key, `rId${into.rels.length + 1}`);
        into.rels.push(`<Relationship Id="rId${into.rels.length + 1}" Type="${/^http/.test(kind) ? kind : `${REL}/${kind}`}" Target="${xml(target)}"${outside ? ' TargetMode="External"' : ""}/>`);
    } return into.links.get(key); };
    const file = (key, end, what) => { if (!known.has(key)) {
        known.set(key, `media/picture${known.size + 1}.${end}`);
        media.push({ name: `word/${known.get(key)}`, ...what });
    } return known.get(key); };
    const placeName = (id) => { if (!names.has(id)) {
        const n = decodeURIComponent(id.replace(/%(?![0-9a-f]{2})/gi, "%25")).replace(/[^\p{L}\p{N}_]+/gu, "_").slice(0, 34);
        names.set(id, /^[\p{L}_]/u.test(n) && ![...names.values()].includes(n) ? n : `_${n.slice(0, 28)}_${names.size}`);
    } return names.get(id); };
    const sizeOf = (d, room) => { var _a, _b, _c; const w = (_a = pt(d.width, room)) !== null && _a !== void 0 ? _a : null, r = /^([\d.]+)\/([\d.]+)$/.exec((_b = d["aspect-ratio"]) !== null && _b !== void 0 ? _b : ""); let h = (_c = pt(d.height, room)) !== null && _c !== void 0 ? _c : pt(d["min-height"], room); if (w && r && +r[1])
        h = (w * r[2]) / r[1]; return [w, h]; };
    const measured = (b64) => {
        const at = (from, n) => { const out = []; const chunk = b64.slice(Math.floor(from / 3) * 4, Math.ceil((from + n) / 3) * 4 + 4); let bits = 0, have = 0; for (const c of chunk) {
            const v = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/".indexOf(c);
            if (v < 0)
                break;
            bits = (bits << 6) | v;
            have += 6;
            if (have >= 8) {
                have -= 8;
                out.push((bits >> have) & 255);
            }
        } return out.slice(from % 3, (from % 3) + n); };
        if (b64.startsWith("iVBOR")) {
            const b = at(16, 8);
            return [((b[2] << 8) | b[3]) * 0.75, ((b[6] << 8) | b[7]) * 0.75];
        }
        if (b64.startsWith("/9j/")) {
            const many = Math.floor((b64.length * 3) / 4);
            for (let i = 2; i + 9 < many;) {
                const b = at(i, 9);
                if (b[0] !== 255)
                    break;
                if (b[1] >= 0xc0 && b[1] <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(b[1]))
                    return [((b[7] << 8) | b[8]) * 0.75, ((b[5] << 8) | b[6]) * 0.75];
                i += 2 + ((b[2] << 8) | b[3]);
            }
        }
        return [200, 150];
    };
    const picture = (what, d, ctx, behind) => {
        var _a, _b, _c, _d, _e, _f;
        let id, more = "", [w, h] = sizeOf(d, ctx.width);
        if (what.tag === "svg") {
            const box = ((_a = what.a.viewBox) !== null && _a !== void 0 ? _a : "").split(" ").map(Number), text = page.body.slice(what.start, what.end).replace(/^<svg/, `<svg xmlns="http://www.w3.org/2000/svg" width="${box[2] || 300}" height="${box[3] || 200}"`).replace(/&nbsp;/g, "\u00a0"), name = file(text, "svg", { text });
            if (!w && box[2])
                w = Math.min(box[2], ctx.width);
            if (!h && box[2])
                h = (w * box[3]) / box[2];
            id = relate(ctx.part, "image", file("dot", "png", { base64: DOT }));
            more = `<a:extLst><a:ext uri="{96DAC541-7B7A-43D3-8B79-37D633B846F1}"><asvg:svgBlip xmlns:asvg="http://schemas.microsoft.com/office/drawing/2016/SVG/main" r:embed="${relate(ctx.part, "image", name)}"/></a:ext></a:extLst>`;
        }
        else {
            const src = (_b = what.a.src) !== null && _b !== void 0 ? _b : "", data = /^data:image\/([\w+.-]+);base64,(.*)$/s.exec(src), name = (_c = /^odf-file:(.*)$/.exec(src)) === null || _c === void 0 ? void 0 : _c[1];
            if (data) {
                id = relate(ctx.part, "image", file(src, data[1] === "jpeg" ? "jpg" : data[1].replace("svg+xml", "svg"), { base64: data[2] }));
                if (!w || !h) {
                    const [a, b] = measured(data[2]);
                    if (!w)
                        w = a;
                    h = (w * b) / a;
                }
            }
            else if (name) {
                const real = decodeURIComponent(name), end = (_d = /\.(\w+)$/.exec(real)) === null || _d === void 0 ? void 0 : _d[1].toLowerCase();
                if (!KINDS[end])
                    return "";
                const at = file(src, end, { picture: real });
                if (end === "svg") {
                    id = relate(ctx.part, "image", file("dot", "png", { base64: DOT }));
                    more = `<a:extLst><a:ext uri="{96DAC541-7B7A-43D3-8B79-37D633B846F1}"><asvg:svgBlip xmlns:asvg="http://schemas.microsoft.com/office/drawing/2016/SVG/main" r:embed="${relate(ctx.part, "image", at)}"/></a:ext></a:extLst>`;
                }
                else
                    id = relate(ctx.part, "image", at);
            }
            else
                return "";
        }
        w || (w = 200);
        h || (h = w * 0.75);
        if (!behind && w > ctx.width) {
            h = (h * ctx.width) / w;
            w = ctx.width;
        }
        if (!behind && h > page.page.height * 0.92) {
            w = (w * page.page.height * 0.92) / h;
            h = page.page.height * 0.92;
        }
        const n = ++ids, ext = `cx="${emu(w)}" cy="${emu(h)}"`, core = `<wp:docPr id="${n}" name="Picture ${n}"${what.a.alt ? ` descr="${xml(what.a.alt)}"` : ""}/><wp:cNvGraphicFramePr/><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="${n}" name="Picture ${n}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${id}">${more}</a:blip><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext ${ext}/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic>`;
        const side = d.float === "left" || d.float === "right" ? d.float : null;
        if (!behind && !side)
            return `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent ${ext}/>${core}</wp:inline></w:drawing></w:r>`;
        const x = behind ? `<wp:positionH relativeFrom="${behind}"><wp:posOffset>${Math.round(((_e = pt(d.left)) !== null && _e !== void 0 ? _e : 0) * 12700)}</wp:posOffset></wp:positionH><wp:positionV relativeFrom="${behind === "margin" ? "margin" : "paragraph"}"><wp:posOffset>${Math.round(((_f = pt(d.top)) !== null && _f !== void 0 ? _f : 0) * 12700)}</wp:posOffset></wp:positionV>` : `<wp:positionH relativeFrom="column"><wp:align>${side}</wp:align></wp:positionH><wp:positionV relativeFrom="paragraph"><wp:posOffset>0</wp:posOffset></wp:positionV>`;
        return `<w:r><w:drawing><wp:anchor distT="0" distB="0" distL="114300" distR="114300" simplePos="0" relativeHeight="${n}" behindDoc="${behind && d["z-index"] === "-1" ? 1 : 0}" locked="0" layoutInCell="1" allowOverlap="1"><wp:simplePos x="0" y="0"/>${x}<wp:extent ${ext}/><wp:effectExtent l="0" t="0" r="0" b="0"/>${behind ? "<wp:wrapNone/>" : '<wp:wrapSquare wrapText="bothSides"/>'}${core}</wp:anchor></w:drawing></w:r>`;
    };
    const lists = [], numbers = [], going = new Map();
    const roman = (s) => { var _a; let n = 0; const v = { i: 1, v: 5, x: 10, l: 50, c: 100, d: 500, m: 1000 }; for (let i = 0; i < s.length; i++)
        n += v[s[i]] < ((_a = v[s[i + 1]]) !== null && _a !== void 0 ? _a : 0) ? -v[s[i]] : v[s[i]]; return n; };
    const numbered = (sign, left, gap, look) => {
        var _a;
        const t = sign.trim(), m = /^(.*?)([0-9]+|[ivxlcdm]+|[IVXLCDM]+|[a-z]|[A-Z])([.):\]-]*)$/.exec(t);
        let kind = "bullet", before = "", after = "", value = 0;
        const spot = `${tw(left)}/${tw(gap)}`;
        if (m && !/[\p{L}\p{N}]$/u.test(m[1])) {
            before = m[1];
            after = m[3];
            const c = m[2], low = c.toLowerCase(), big = c !== low;
            if (/^\d+$/.test(c)) {
                kind = "decimal";
                value = +c;
            }
            else {
                const at = `${spot} ${big ? "upper" : "lower"}Letter ${before} ${after}`, single = c.length === 1 ? low.charCodeAt(0) - 96 : 0;
                if (single && (((_a = going.get(at)) === null || _a === void 0 ? void 0 : _a.next) === single || !/^[ivxlcdm]+$/.test(low))) {
                    kind = `${big ? "upper" : "lower"}Letter`;
                    value = single;
                }
                else {
                    kind = `${big ? "upper" : "lower"}Roman`;
                    value = roman(low);
                }
            }
        }
        const text = kind === "bullet" ? t : `${before}%1${after}`, key = `${spot} ${kind} ${kind === "bullet" ? t : `${before} ${after}`}`;
        let run = going.get(key);
        if (kind === "bullet" ? !run : (run === null || run === void 0 ? void 0 : run.next) !== value) {
            let list = lists.find((l) => l.key === key);
            if (!list) {
                list = { key, id: lists.length, xml: "" };
                lists.push(list);
                const level = (i, how, say, l, g, rpr = "") => `<w:lvl w:ilvl="${i}"><w:start w:val="1"/><w:numFmt w:val="${how}"/><w:lvlText w:val="${xml(say)}"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="${l}" w:hanging="${g}"/></w:pPr>${rpr}</w:lvl>`;
                const l = tw(left + gap), g = tw(gap);
                list.xml = `<w:abstractNum w:abstractNumId="${list.id}"><w:multiLevelType w:val="hybridMultilevel"/>${level(0, kind, text, l, g, look)}${[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (kind === "bullet" ? level(i, "bullet", t, l + i * 360, g) : level(i, ["decimal", "lowerLetter", "lowerRoman"][i % 3], `%${i + 1}.`, l + i * 360, Math.max(g, 360)))).join("")}</w:abstractNum>`;
            }
            run = { id: numbers.length + 1, next: value };
            numbers.push(`<w:num w:numId="${run.id}"><w:abstractNumId w:val="${list.id}"/>${kind === "bullet" ? "" : `<w:lvlOverride w:ilvl="0"><w:startOverride w:val="${value}"/></w:lvlOverride>`}</w:num>`);
            going.set(key, run);
        }
        run.next++;
        return run.id;
    };
    const inside = (nodes, s, ctx, base, later) => {
        var _a, _b, _c, _d;
        let out = "";
        for (const x of nodes) {
            if (typeof x === "string") {
                if (s.hidden)
                    continue;
                const t = x.replace(/[\u00a0 ]{2,}/g, (r) => " ".repeat(r.length)).replace(/[\r\n]/g, " ");
                if (t) {
                    out += `<w:r>${letters(s, base, t)}${words(t)}</w:r>`;
                    if (ctx.count && t.trim()) {
                        const key = `${s.font}|${s.size}`;
                        counts.set(key, ((_a = counts.get(key)) !== null && _a !== void 0 ? _a : 0) + t.length);
                    }
                }
                continue;
            }
            const d = declared(x), is = x.is;
            if (x.tag === "br")
                out += "<w:r><w:br/></w:r>";
            else if (is.has("tab") || is.has("fill"))
                out += `<w:r>${letters(s, base)}<w:tab/></w:r>`;
            else if (is.has("pn") || is.has("pc")) {
                const look = letters(s, base), step = (k) => `<w:r>${look}<w:fldChar w:fldCharType="${k}"/></w:r>`;
                out += `${step("begin")}<w:r>${look}<w:instrText xml:space="preserve"> ${is.has("pn") ? "PAGE" : "NUMPAGES"} </w:instrText></w:r>${step("separate")}<w:r>${look}<w:t>1</w:t></w:r>${step("end")}`;
            }
            else if (is.has("cite")) {
                const n = (_d = /^#n(\d+)/.exec((_c = (_b = x.c.find((c) => c.tag === "a")) === null || _b === void 0 ? void 0 : _b.a.href) !== null && _c !== void 0 ? _c : "")) === null || _d === void 0 ? void 0 : _d[1];
                if (n && ctx.notes)
                    out += `<w:r><w:rPr><w:vertAlign w:val="superscript"/></w:rPr><w:footnoteReference w:id="${n}"/></w:r>`;
            }
            else if (x.tag === "a") {
                if (x.a.id && !/^[nc]\d+$/.test(x.a.id) && !placed.has(x.a.id)) {
                    placed.add(x.a.id);
                    const id = ++marks;
                    out += `<w:bookmarkStart w:id="${id}" w:name="${xml(placeName(x.a.id))}"/><w:bookmarkEnd w:id="${id}"/>`;
                }
                const to = x.a.href;
                if (!to) {
                    out += inside(x.c, inherit(s, d, x), ctx, base, later);
                    continue;
                }
                const look = inherit(ctx.toc ? s : { ...s, color: s.color === "#000" ? "#0b57d0" : s.color, under: "single" }, d, x), said = inside(x.c, look, ctx, base, later);
                if (!said)
                    continue;
                out += to[0] === "#" ? `<w:hyperlink w:anchor="${xml(placeName(to.slice(1)))}">${said}</w:hyperlink>` : `<w:hyperlink r:id="${relate(ctx.part, "hyperlink", to, true)}">${said}</w:hyperlink>`;
            }
            else if (x.tag === "ruby") {
                const top = x.c.filter((c) => c.tag === "rt").flatMap((c) => c.c), low = x.c.filter((c) => c.tag !== "rt"), half = Math.round(s.size);
                out += `<w:r><w:ruby><w:rubyPr><w:rubyAlign w:val="center"/><w:hps w:val="${half}"/><w:hpsRaise w:val="${half * 2}"/><w:hpsBaseText w:val="${half * 2}"/><w:lid w:val="ja-JP"/></w:rubyPr><w:rt>${inside(top, { ...s, size: s.size / 2 }, ctx, base, later)}</w:rt><w:rubyBase>${inside(low, s, ctx, base, later)}</w:rubyBase></w:ruby></w:r>`;
            }
            else if (is.has("math"))
                out += inside([textOf(x)], { ...s, font: "Cambria Math", italic: false }, ctx, base, later);
            else if (is.has("under")) {
                const behind = is.has("page") ? "margin" : "column";
                for (const k of walk(x, (k) => k.tag === "img" || k.tag === "svg"))
                    out += picture(k, d, ctx, behind);
                const box = walk(x, (k) => { var _a; return (_a = k.is) === null || _a === void 0 ? void 0 : _a.has("in"); })[0];
                if (box && textOf(box).trim())
                    later.push(...boxed(box, d, ctx, s));
            }
            else if (is.has("f") || is.has("group")) {
                const pics = [], box = x.c.find((c) => { var _a; return (_a = c.is) === null || _a === void 0 ? void 0 : _a.has("in"); }), direct = x.c.filter((c) => c.tag === "img" || c.tag === "svg");
                for (const k of direct)
                    pics.push(picture(k, d, ctx));
                out += pics.join("");
                if (box) {
                    if (textOf(box).trim() || walk(box, (k) => k.tag === "img").length)
                        later.push(...boxed(box, d, ctx, s));
                }
                else if (!direct.length)
                    out += inside(x.c.filter((c) => { var _a; return !((_a = c.is) === null || _a === void 0 ? void 0 : _a.has("none")); }), inherit(s, d, x), ctx, base, later);
            }
            else if (x.tag === "svg" || x.tag === "img")
                out += picture(x, d, ctx);
            else if (/^(div|h[1-6]|table)$/.test(x.tag))
                later.push(...blocks([x], s, ctx));
            else
                out += inside(x.c, inherit(s, d, x), ctx, base, later);
        }
        return out;
    };
    const joinedRuns = (runs) => { const out = []; let head = null; for (const one of runs.split("</w:r>").map((r, i, all) => (i < all.length - 1 ? `${r}</w:r>` : r)).filter(Boolean)) {
        const m = /^(<w:r>(?:<w:rPr>.*?<\/w:rPr>)?<w:t xml:space="preserve">)([^<]*)<\/w:t><\/w:r>$/.exec(one);
        if (m && m[1] === head)
            out[out.length - 1] = out[out.length - 1].slice(0, -12) + m[2] + "</w:t></w:r>";
        else
            out.push(one);
        head = m ? m[1] : null;
    } return out.join(""); };
    const textOf = (x) => (typeof x === "string" ? x : x.c.map(textOf).join(""));
    const walk = (x, fits, out = []) => { for (const c of x.c)
        if (typeof c !== "string") {
            if (fits(c))
                out.push(c);
            else
                walk(c, fits, out);
        } return out; };
    const boxed = (box, d, ctx, s) => {
        var _a;
        const own = { ...d, ...declared(box) }, lined = SIDES.some((k) => { var _a; return line((_a = own[`border-${k}`]) !== null && _a !== void 0 ? _a : own.border); }) || hex(own["background-color"]), wide = Math.min((_a = pt(d.width, ctx.width)) !== null && _a !== void 0 ? _a : ctx.width, ctx.width), all = blocks(box.c.length === 1 && box.c[0].is && !box.c[0].is.size && box.c[0].tag === "div" ? box.c[0].c : box.c, inherit(s, own), { ...ctx, width: lined ? wide - 8 : wide });
        return lined ? [framed(all, own, wide), spacer] : all;
    };
    const framed = (all, d, wide) => `<w:tbl><w:tblPr><w:tblW w:w="${tw(wide)}" w:type="dxa"/><w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid><w:gridCol w:w="${tw(wide)}"/></w:tblGrid><w:tr><w:tc><w:tcPr><w:tcW w:w="${tw(wide)}" w:type="dxa"/>${cellLook(d)}</w:tcPr>${ended(all)}</w:tc></w:tr></w:tbl>`;
    const spacer = '<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="120" w:lineRule="exact"/></w:pPr></w:p>';
    const cellLook = (d) => {
        var _a, _b;
        let out = "";
        const edges = SIDES.map((k) => { var _a; return [k, line((_a = d[`border-${k}`]) !== null && _a !== void 0 ? _a : d.border)]; }).filter(([, l]) => l);
        if (edges.length)
            out += `<w:tcBorders>${edges.map(([k, l]) => edge(k, l)).join("")}</w:tcBorders>`;
        if (hex(d["background-color"]))
            out += `<w:shd w:val="clear" w:color="auto" w:fill="${hex(d["background-color"])}"/>`;
        const all = ((_a = d.padding) !== null && _a !== void 0 ? _a : "").split(" ").map((v) => pt(v)), four = all.length === 4 ? { top: all[0], right: all[1], bottom: all[2], left: all[3] } : all.length === 2 ? { top: all[0], bottom: all[0], left: all[1], right: all[1] } : { top: all[0], right: all[0], bottom: all[0], left: all[0] };
        out += `<w:tcMar>${SIDES.map((k) => { var _a, _b; return `<w:${k} w:w="${tw((_b = (_a = pt(d[`padding-${k}`])) !== null && _a !== void 0 ? _a : four[k]) !== null && _b !== void 0 ? _b : (k === "left" || k === "right" ? 4 : 2))}" w:type="dxa"/>`; }).join("")}</w:tcMar>`;
        if (/^(middle|bottom)$/.test((_b = d["vertical-align"]) !== null && _b !== void 0 ? _b : ""))
            out += `<w:vAlign w:val="${d["vertical-align"] === "middle" ? "center" : "bottom"}"/>`;
        return out;
    };
    const ended = (all) => { const last = all[all.length - 1]; return all.join("") + (last && last.startsWith("<w:p>") ? "" : '<w:p><w:pPr><w:spacing w:before="0" w:after="0"/></w:pPr></w:p>'); };
    const paragraph = (x, was, ctx, item) => {
        var _a, _b, _c, _d, _e, _f, _g, _h, _j, _k, _l, _m, _o, _p;
        const d = declared(x), s = inherit(was, d, x), level = (_a = /^h([1-6])$/.exec(x.tag)) === null || _a === void 0 ? void 0 : _a[1], later = [], text = textOf(x);
        if (level && !headings.has(level) && text.trim())
            headings.set(level, { ...s, up: undefined, under: undefined, strike: undefined });
        const base = level ? (_b = headings.get(level)) !== null && _b !== void 0 ? _b : normal : normal, runs = joinedRuns(inside(x.c.length === 1 && x.c[0].tag === "br" ? [] : x.c, s, ctx, base, later));
        if (!runs && later.length) {
            return later;
        }
        const empty = !text.trim() && !runs, first = (_c = LETTER.exec(text.replace(/[\p{N}\p{P}\s]/gu, ""))) === null || _c === void 0 ? void 0 : _c[0], rtl = (_d = s.rtl) !== null && _d !== void 0 ? _d : (first ? RTL.test(first) : false);
        let p = level ? `<w:pStyle w:val="Heading${level}"/>` : "";
        if (d["break-after"] === "avoid" && !level)
            p += "<w:keepNext/>";
        if (d["break-inside"] === "avoid")
            p += "<w:keepLines/>";
        if (d["break-before"] === "page" && !ctx.cell)
            p += "<w:pageBreakBefore/>";
        if (item === null || item === void 0 ? void 0 : item.num)
            p += `<w:numPr><w:ilvl w:val="0"/><w:numId w:val="${item.num}"/></w:numPr>`;
        const edges = SIDES.map((k) => { var _a, _b, _c; return [k, line((_a = d[`border-${k}`]) !== null && _a !== void 0 ? _a : d.border), Math.min(Math.round((_c = (_b = pt(d[`padding-${k}`])) !== null && _b !== void 0 ? _b : pt(d.padding)) !== null && _c !== void 0 ? _c : 1), 31)]; }).filter(([, l]) => l);
        if (edges.length)
            p += `<w:pBdr>${edges.map(([k, l, space]) => edge(k, l, space)).join("")}</w:pBdr>`;
        if (hex(d["background-color"]))
            p += `<w:shd w:val="clear" w:color="auto" w:fill="${hex(d["background-color"])}"/>`;
        const stops = x.is.has("line") ? `<w:tab w:val="right"${walk(x, (c) => { var _a; return (_a = c.is) === null || _a === void 0 ? void 0 : _a.has("dots"); }).length ? ' w:leader="dot"' : ""} w:pos="${tw(ctx.width)}"/>` : ((_e = x.a["data-tabs"]) !== null && _e !== void 0 ? _e : "").split(" ").filter(Boolean).map((t) => { var _a; return `<w:tab w:val="${(_a = { l: "left", r: "right", c: "center" }[t[0]]) !== null && _a !== void 0 ? _a : "left"}" w:pos="${tw(+t.slice(1))}"/>`; }).join("");
        if (stops)
            p += `<w:tabs>${stops}</w:tabs>`;
        if (rtl)
            p += "<w:bidi/>";
        const above = Math.max(((_f = pt(d["margin-top"])) !== null && _f !== void 0 ? _f : 0) + ((_g = item === null || item === void 0 ? void 0 : item.above) !== null && _g !== void 0 ? _g : 0) - ((_h = ctx.after) !== null && _h !== void 0 ? _h : 0), (_j = ctx.gap) !== null && _j !== void 0 ? _j : 0, 0), below = (_k = pt(d["margin-bottom"])) !== null && _k !== void 0 ? _k : 0, m = /^([\d.]+)(pt)?$/.exec(s.line);
        ctx.after = below;
        ctx.gap = 0;
        p += `<w:spacing w:before="${tw(above)}" w:after="${tw(below)}"${m && !m[2] && Math.abs(m[1] - 1.17) > 0.01 ? ` w:line="${Math.round((m[1] / 1.17) * 240)}" w:lineRule="auto"` : (m === null || m === void 0 ? void 0 : m[2]) && !/<w:drawing>/.test(runs) ? ` w:line="${tw(+m[1])}" w:lineRule="exact"` : ""}/>`;
        const left = item ? item.left : (_l = pt(d["margin-left"])) !== null && _l !== void 0 ? _l : 0, right = (_m = pt(d["margin-right"])) !== null && _m !== void 0 ? _m : 0, turn = item ? 0 : (_o = pt(d["text-indent"], s.size)) !== null && _o !== void 0 ? _o : 0;
        if (item || left || right || turn)
            p += `<w:ind w:left="${tw(left)}"${right ? ` w:right="${tw(right)}"` : ""}${(item === null || item === void 0 ? void 0 : item.num) ? ` w:hanging="${tw(item.gap)}"` : turn > 0 ? ` w:firstLine="${tw(turn)}"` : turn < 0 ? ` w:hanging="${tw(-turn)}"` : ""}/>`;
        const side = { left: rtl ? "right" : null, start: null, right: rtl ? null : "right", end: "right", center: "center", justify: "both" }[(_p = s.align) !== null && _p !== void 0 ? _p : "start"];
        if (side)
            p += `<w:jc w:val="${side}"/>`;
        const mark = letters(s, base).replace(/<w:u [^>]*>|<w:strike\/>/g, ""), end = d["break-after"] === "page" && !ctx.cell ? '<w:r><w:br w:type="page"/></w:r>' : "";
        return [`<w:p><w:pPr>${p}${empty || item ? mark : ""}</w:pPr>${runs}${end}</w:p>`, ...later];
    };
    const table = (x, was, ctx) => {
        var _a, _b, _c, _d, _e, _f, _g;
        const d = declared(x), s = inherit(was, d, x), wide = Math.min((_a = pt(d.width, ctx.width)) !== null && _a !== void 0 ? _a : ctx.width, Math.max(ctx.width, 20)), cols = ((_c = (_b = x.c.find((c) => c.tag === "colgroup")) === null || _b === void 0 ? void 0 : _b.c) !== null && _c !== void 0 ? _c : []).map((c) => { var _a, _b, _c; return +((_c = (_b = /width:([\d.]+)%/.exec((_a = c.a.style) !== null && _a !== void 0 ? _a : "")) === null || _b === void 0 ? void 0 : _b[1]) !== null && _c !== void 0 ? _c : 0); }), rows = [];
        const find = (n) => { for (const c of n.c)
            if (typeof c !== "string") {
                if (c.tag === "tr")
                    rows.push(c);
                else if (/^(tbody|thead|tfoot)$/.test(c.tag))
                    find(c);
            } };
        find(x);
        const many = Math.max(cols.length, ...rows.map((r) => r.c.reduce((n, c) => { var _a; return n + (c.is ? +((_a = c.a.colspan) !== null && _a !== void 0 ? _a : 1) : 0); }, 0)), 1), sum = cols.reduce((a, b) => a + b, 0) || 100, sizes = Array.from({ length: many }, (_, i) => Math.max(cols[i] ? (cols[i] / sum) * wide : cols.length ? 6 : wide / many, 3)), down = new Array(many).fill(null);
        let out = "";
        for (const r of rows) {
            const cells = r.c.filter((c) => c.tag === "td" || c.tag === "th"), rd = declared(r), rs = inherit(s, rd, r);
            let at = 0, row = "";
            const joined = () => { while (at < many && down[at]) {
                const j = down[at];
                row += `<w:tc><w:tcPr><w:tcW w:w="${tw(j.wide)}" w:type="dxa"/>${j.span > 1 ? `<w:gridSpan w:val="${j.span}"/>` : ""}<w:vMerge/>${j.look}</w:tcPr><w:p><w:pPr/></w:p></w:tc>`;
                if (--j.left <= 0)
                    down[at] = null;
                at += j.span;
            } };
            for (const c of cells) {
                joined();
                if (at >= many)
                    break;
                const cd = { ...(rd["background-color"] ? { "background-color": rd["background-color"] } : {}), ...declared(c) }, span = Math.max(1, Math.min(+((_d = c.a.colspan) !== null && _d !== void 0 ? _d : 1), many - at)), rowspan = +((_e = c.a.rowspan) !== null && _e !== void 0 ? _e : 1), w = sizes.slice(at, at + span).reduce((a, b) => a + b, 0), look = cellLook(cd), room = Math.max(w - 8, 10);
                row += `<w:tc><w:tcPr><w:tcW w:w="${tw(w)}" w:type="dxa"/>${span > 1 ? `<w:gridSpan w:val="${span}"/>` : ""}${rowspan > 1 ? '<w:vMerge w:val="restart"/>' : ""}${look}</w:tcPr>${ended(blocks(c.c, inherit({ ...rs, align: undefined }, cd, c), { ...ctx, width: room, cell: true, after: 0, gap: 0, over: 0 }))}</w:tc>`;
                if (rowspan > 1)
                    down[at] = { left: rowspan - 1, span, wide: w, look };
                at += span;
            }
            joined();
            if (at < many)
                row += `<w:tc><w:tcPr><w:tcW w:w="${tw(sizes.slice(at).reduce((a, b) => a + b, 0))}" w:type="dxa"/>${many - at > 1 ? `<w:gridSpan w:val="${many - at}"/>` : ""}</w:tcPr><w:p><w:pPr/></w:p></w:tc>`;
            const high = pt(rd.height);
            out += `<w:tr><w:trPr>${high ? `<w:trHeight w:val="${tw(high)}" w:hRule="atLeast"/>` : ""}${cells.length && cells.every((c) => c.tag === "th") ? "<w:tblHeader/>" : ""}</w:trPr>${row}</w:tr>`;
        }
        if (!out)
            return [];
        const stand = d["margin-left"] === "auto" ? (d["margin-right"] === "auto" ? "center" : "right") : null;
        ctx.after = 0;
        ctx.gap = (_f = pt(d["margin-bottom"])) !== null && _f !== void 0 ? _f : 0;
        ctx.over = (_g = pt(d["margin-top"])) !== null && _g !== void 0 ? _g : 0;
        return [`<w:tbl><w:tblPr><w:tblW w:w="${tw(wide)}" w:type="dxa"/>${stand ? `<w:jc w:val="${stand}"/>` : ""}<w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="0" w:type="dxa"/><w:right w:w="0" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${sizes.map((w) => `<w:gridCol w:w="${tw(w)}"/>`).join("")}</w:tblGrid>${out}</w:tbl>`];
    };
    const blocks = (nodes, s, ctx) => {
        var _a, _b, _c;
        const out = [], put = (more) => { for (const b of more) {
            const last = out[out.length - 1];
            if (b.startsWith("<w:tbl>") && (last === null || last === void 0 ? void 0 : last.startsWith("<w:tbl>")))
                out.push(spacer);
            else if (b.startsWith("<w:tbl>") && ctx.over && last)
                out[out.length - 1] = last.replace(/w:after="(\d+)"/, (m, n) => `w:after="${Math.max(+n, tw(ctx.over))}"`);
            if (b.startsWith("<w:tbl>"))
                ctx.over = 0;
            out.push(b);
        } };
        let loose = [];
        const settle = () => { if (loose.some((n) => typeof n !== "string" || n.trim()))
            put(paragraph({ tag: "div", a: {}, c: loose, is: new Set() }, s, ctx)); loose = []; };
        for (const x of nodes) {
            if (typeof x === "string" || !/^(div|h[1-6]|table)$/.test(x.tag)) {
                loose.push(x);
                continue;
            }
            settle();
            const d = declared(x);
            if (x.is.has("head") || x.is.has("foot") || x.is.has("notes"))
                continue;
            if (x.is.has("tw")) {
                const t = x.c.find((c) => c.tag === "table");
                if (t)
                    put(table(t, s, ctx));
            }
            else if (x.tag === "table")
                put(table(x, s, ctx));
            else if (x.is.has("li")) {
                const sign = x.c.find((c) => { var _a; return (_a = c.is) === null || _a === void 0 ? void 0 : _a.has("m"); }), p = x.c.find((c) => c !== sign && c.is), left = (_a = pt(d["margin-left"])) !== null && _a !== void 0 ? _a : 0, sd = declared(sign !== null && sign !== void 0 ? sign : { is: new Set() }), gap = Math.max((_b = pt(sd["min-width"])) !== null && _b !== void 0 ? _b : 18, 6), said = sign ? textOf(sign) : "";
                if (!p)
                    continue;
                const look = letters(inherit(normal, sd), normal), num = said.trim() ? numbered(said, left, gap, look) : 0;
                put(paragraph(p, s, ctx, { num, left: left + gap, gap, above: (_c = pt(d["margin-top"])) !== null && _c !== void 0 ? _c : 0 }));
            }
            else if (x.tag !== "div" || x.is.has("p") || x.is.has("line"))
                put(paragraph(x, s, ctx));
            else if (x.is.has("box")) {
                put([framed(blocks(x.c, inherit(s, d), { ...ctx, width: ctx.width - 14, cell: true, after: 0, gap: 0, over: 0 }), { border: "0.75pt solid #999", padding: "4pt 6pt" }, ctx.width), spacer]);
                ctx.after = 0;
            }
            else if (+d["column-count"] > 1 && ctx.top) {
                section(out, 1);
                put(blocks(x.c, inherit(s, d), { ...ctx, width: (ctx.width - 18 * (d["column-count"] - 1)) / d["column-count"] }));
                section(out, +d["column-count"]);
            }
            else
                put(blocks(x.c, inherit(s, d), x.is.has("toc") ? { ...ctx, toc: true } : ctx));
        }
        settle();
        return out;
    };
    let flowing = false;
    const sheet = (columns, continuous, refs = "") => `<w:sectPr>${refs}${continuous ? '<w:type w:val="continuous"/>' : ""}<w:pgSz w:w="${tw(page.page.width)}" w:h="${tw(page.page.height)}"${page.page.width > page.page.height ? ' w:orient="landscape"' : ""}/><w:pgMar w:top="${tw(page.page.top)}" w:right="${tw(page.page.right)}" w:bottom="${tw(page.page.bottom)}" w:left="${tw(page.page.left)}" w:header="${tw(Math.min(page.page.top / 2 || 0, 36))}" w:footer="${tw(Math.min(page.page.bottom / 2 || 0, 36))}" w:gutter="0"/><w:cols w:space="360"${columns > 1 ? ` w:num="${columns}"` : ""}/></w:sectPr>`;
    let refs = "";
    const section = (out, columns) => {
        if (!out.length)
            return;
        const last = out[out.length - 1], end = sheet(columns, flowing, flowing ? "" : refs);
        flowing = true;
        if (last.startsWith("<w:p>") && !last.includes("<w:sectPr>"))
            out[out.length - 1] = last.replace("</w:pPr>", `${end}</w:pPr>`);
        else
            out.push(`<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="20" w:lineRule="exact"/>${end}</w:pPr></w:p>`);
    };
    const first = inherit(START, declared(doc)), top = (count) => ({ part: part(), width: across, top: true, notes: true, count, after: 0 });
    normal = first;
    blocks(doc.c, first, top(true));
    const most = (_b = [...counts].sort((a, b) => b[1] - a[1])[0]) === null || _b === void 0 ? void 0 : _b[0].split("|");
    if (most)
        normal = { ...START, font: most[0], size: +most[1] };
    headings.clear();
    media.length = 0;
    known.clear();
    names.clear();
    placed.clear();
    lists.length = numbers.length = 0;
    going.clear();
    ids = marks = 0;
    flowing = false;
    const main = top(false), files = [], types = [];
    relate(main.part, "styles", "styles.xml");
    relate(main.part, "settings", "settings.xml");
    relate(main.part, "numbering", "numbering.xml");
    const rels = (p) => `${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${p.rels.join("")}</Relationships>`;
    for (const [cls, tag, kind] of [["head", "hdr", "header"], ["foot", "ftr", "footer"]]) {
        const x = doc.c.find((c) => { var _a; return (_a = c.is) === null || _a === void 0 ? void 0 : _a.has(cls); });
        if (!x)
            continue;
        const own = part(), all = blocks(x.c, inherit(first, declared(x)), { part: own, width: across, after: 0 });
        files.push({ name: `word/${kind}1.xml`, text: `${HEAD}<w:${tag} ${NS}>${ended(all)}</w:${tag}>` });
        if (own.rels.length)
            files.push({ name: `word/_rels/${kind}1.xml.rels`, text: rels(own) });
        types.push([`/word/${kind}1.xml`, kind]);
        refs += `<w:${kind}Reference w:type="default" r:id="${relate(main.part, kind, `${kind}1.xml`)}"/>`;
    }
    const text = blocks(doc.c, first, main), said = doc.c.find((c) => { var _a; return (_a = c.is) === null || _a === void 0 ? void 0 : _a.has("notes"); });
    if (said) {
        const own = part(), small = inherit(first, { "font-size": "10pt" });
        let all = `<w:footnote w:type="separator" w:id="-1"><w:p><w:pPr/><w:r><w:separator/></w:r></w:p></w:footnote><w:footnote w:type="continuationSeparator" w:id="0"><w:p><w:pPr/><w:r><w:continuationSeparator/></w:r></w:p></w:footnote>`;
        for (const n of said.c) {
            const id = (_g = /^n(\d+)$/.exec((_f = (_e = (_d = (_c = n.c) === null || _c === void 0 ? void 0 : _c[0]) === null || _d === void 0 ? void 0 : _d.a) === null || _e === void 0 ? void 0 : _e.id) !== null && _f !== void 0 ? _f : "")) === null || _g === void 0 ? void 0 : _g[1];
            if (!id)
                continue;
            const its = ended(blocks((_j = (_h = n.c[1]) === null || _h === void 0 ? void 0 : _h.c) !== null && _j !== void 0 ? _j : [], small, { part: own, width: across, cell: true, after: 0, gap: 0, over: 0 }));
            all += `<w:footnote w:id="${id}">${its.replace("</w:pPr>", '</w:pPr><w:r><w:rPr><w:vertAlign w:val="superscript"/></w:rPr><w:footnoteRef/></w:r><w:r><w:t xml:space="preserve"> </w:t></w:r>')}</w:footnote>`;
        }
        files.push({ name: "word/footnotes.xml", text: `${HEAD}<w:footnotes ${NS}>${all}</w:footnotes>` });
        if (own.rels.length)
            files.push({ name: "word/_rels/footnotes.xml.rels", text: rels(own) });
        types.push(["/word/footnotes.xml", "footnotes"]);
        relate(main.part, "footnotes", "footnotes.xml");
    }
    const plain = { ...START, font: "", size: 0 }, every = tw(+((_k = doc.a["data-every"]) !== null && _k !== void 0 ? _k : 0) || 36);
    const styles = `${HEAD}<w:styles ${NS}><w:docDefaults><w:rPrDefault>${letters(normal, plain)}</w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:before="0" w:after="0" w:line="240" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>${[...headings].sort().map(([n, s]) => `<w:style w:type="paragraph" w:styleId="Heading${n}"><w:name w:val="heading ${n}"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:uiPriority w:val="9"/><w:qFormat/><w:pPr><w:keepNext/><w:outlineLvl w:val="${n - 1}"/></w:pPr>${letters(s, normal)}</w:style>`).join("")}</w:styles>`;
    const kinds = [...new Set(media.map((m) => /\.(\w+)$/.exec(m.name)[1]))], word = "application/vnd.openxmlformats-officedocument.wordprocessingml.", now = new Date().toISOString().replace(/\.\d+Z/, "Z");
    return [
        { name: "[Content_Types].xml", text: `${HEAD}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${kinds.map((k) => { var _a; return `<Default Extension="${k}" ContentType="${(_a = KINDS[k]) !== null && _a !== void 0 ? _a : "application/octet-stream"}"/>`; }).join("")}<Override PartName="/word/document.xml" ContentType="${word}document.main+xml"/><Override PartName="/word/styles.xml" ContentType="${word}styles+xml"/><Override PartName="/word/settings.xml" ContentType="${word}settings+xml"/><Override PartName="/word/numbering.xml" ContentType="${word}numbering+xml"/>${types.map(([n, k]) => `<Override PartName="${n}" ContentType="${word}${k}+xml"/>`).join("")}<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>` },
        { name: "_rels/.rels", text: `${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>` },
        { name: "docProps/core.xml", text: `${HEAD}<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">${page.title ? `<dc:title>${xml(page.title)}</dc:title>` : ""}<dcterms:created xsi:type="dcterms:W3CDTF">${now}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${now}</dcterms:modified></cp:coreProperties>` },
        { name: "word/document.xml", text: `${HEAD}<w:document ${NS}><w:body>${ended(text)}${sheet(1, flowing, flowing ? "" : refs)}</w:body></w:document>` },
        { name: "word/_rels/document.xml.rels", text: rels(main.part) }, { name: "word/styles.xml", text: styles },
        { name: "word/settings.xml", text: `${HEAD}<w:settings ${NS}><w:defaultTabStop w:val="${every}"/>${said ? '<w:footnotePr><w:footnote w:id="-1"/><w:footnote w:id="0"/></w:footnotePr>' : ""}<w:compat><w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/></w:compat></w:settings>` },
        { name: "word/numbering.xml", text: `${HEAD}<w:numbering ${NS}>${lists.map((l) => l.xml).join("")}${numbers.join("")}</w:numbering>` },
        ...files, ...media,
    ];
}
