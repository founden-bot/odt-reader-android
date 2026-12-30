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
                    out += slide ? String(slide) : escapeHtml(words(x));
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
        return `<div${attr("p", c)} dir="auto">${inside || "<br>"}</div>`;
    };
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
    for (const box of root.querySelectorAll(".slide .in.fit")) {
        const inside = box.firstElementChild, room = box.parentElement.clientHeight;
        for (let z = 1; z > 0.3 && inside.scrollHeight * z > room + 1; z -= 0.05)
            inside.style.zoom = z - 0.05;
    }
}
