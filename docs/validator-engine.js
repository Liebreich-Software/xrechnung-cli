/**
 * Liebreich Browser-RAM EN 16931 / XRechnung 3.0.2 / ZUGFeRD 2.3 Validator Engine
 * 100% Zero-Egress: zero network APIs, zero cookies, zero external libraries.
 * Supports UBL 2.1, UN/CEFACT CII, and ZUGFeRD 2.3 / Factur-X PDF/A-3 (pure-JS FlateDecode).
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory(require("./inflate.js"));
  } else {
    root.LiebreichXRechnung = factory(root.LiebreichInflate);
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function (inflateLib) {
  "use strict";

  const VERSION = "1.0.2";
  const MAX_XML_CHARS = 5 * 1024 * 1024;
  const MAX_XML_ELEMENTS = 60000;
  const MAX_XML_DEPTH = 64;

  const XRECHNUNG_3_0_SPEC_ID =
    "urn:cen.eu:en16931:2017#compliant#urn:xeinkauf.de:kosit:xrechnung_3.0";
  const ALLOWED_XRECHNUNG_TYPES = new Set(["326", "380", "381", "384", "389", "875", "876", "877"]);
  const SEPA_CODES = new Set(["30", "58", "59"]);
  const IBAN_LENGTHS = Object.freeze({
    AD: 24, AE: 23, AL: 28, AT: 20, AZ: 28, BA: 20, BE: 16, BG: 22, BH: 22, BI: 27,
    BR: 29, BY: 28, CH: 21, CR: 22, CY: 28, CZ: 24, DE: 22, DJ: 27, DK: 18, DO: 28,
    EE: 20, EG: 29, ES: 24, FI: 18, FK: 18, FO: 18, FR: 27, GB: 22, GE: 22, GI: 23,
    GL: 18, GR: 27, GT: 28, HN: 28, HR: 21, HU: 28, IE: 22, IL: 23, IQ: 23, IS: 26,
    IT: 27, JO: 30, KW: 30, KZ: 20, LB: 28, LC: 32, LI: 21, LT: 20, LU: 20, LV: 21,
    LY: 25, MC: 27, MD: 24, ME: 22, MK: 19, MN: 20, MR: 27, MT: 31, MU: 30, NI: 28,
    NL: 18, NO: 15, OM: 23, PK: 24, PL: 28, PS: 29, PT: 25, QA: 29, RO: 24, RS: 22,
    RU: 33, SA: 24, SC: 31, SD: 18, SE: 24, SI: 19, SK: 24, SM: 27, SO: 23, ST: 25,
    SV: 28, TL: 23, TN: 24, TR: 26, UA: 29, VA: 22, VG: 24, XK: 20,
  });
  const AUTHORITY_PREFIXES = Object.freeze({
    "01": "Schleswig-Holstein",
    "02": "Hamburg",
    "03": "Niedersachsen",
    "04": "Bremen",
    "05": "Nordrhein-Westfalen",
    "06": "Hessen",
    "07": "Rheinland-Pfalz",
    "08": "Baden-Württemberg",
    "09": "Bayern",
    "10": "Saarland",
    "11": "Berlin",
    "12": "Brandenburg",
    "13": "Mecklenburg-Vorpommern",
    "14": "Sachsen",
    "15": "Sachsen-Anhalt",
    "16": "Thüringen",
    "991": "Bund (ZRE)",
    "992": "Länder / Kommunen (OZG-RE)",
    "993": "Bund / öffentliche Auftraggeber",
  });

  const RULE_DOCS_MAP = Object.freeze({
    "BR-DE-15": "https://liebreichsoftware.com/tools/de/xrechnung-fehler/br-de-15-leitweg-id/",
    "BR-DE-15-CHECKSUM": "https://liebreichsoftware.com/tools/de/xrechnung-fehler/br-de-15-leitweg-id/",
    "BR-DE-1": "https://liebreichsoftware.com/tools/de/xrechnung-fehler/br-de-1-zahlungsbedingungen/",
    "BR-DE-2": "https://liebreichsoftware.com/tools/de/xrechnung-fehler/br-de-2-verkaeufer-kontakt/",
    "BR-CO-10": "https://liebreichsoftware.com/tools/de/xrechnung-fehler/br-co-10-summenfehler/",
    "BR-CO-13": "https://liebreichsoftware.com/tools/de/xrechnung-fehler/br-co-10-summenfehler/",
    "BR-CO-15": "https://liebreichsoftware.com/tools/de/xrechnung-fehler/br-co-10-summenfehler/",
    "BR-CO-16": "https://liebreichsoftware.com/tools/de/xrechnung-fehler/br-co-10-summenfehler/",
    "BR-S-08": "https://liebreichsoftware.com/tools/de/xrechnung-fehler/br-s-08/",
    "BR-S-09": "https://liebreichsoftware.com/tools/de/xrechnung-fehler/br-co-10-summenfehler/",
    "BR-CO-17": "https://liebreichsoftware.com/tools/de/xrechnung-fehler/br-co-17/",
    "ZUGFERD-PDF-NO-XML": "https://liebreichsoftware.com/tools/de/xrechnung-fehler/zugferd-pdfa3-fehler/",
    "ZUGFERD-MINIMUM-UNSUPPORTED": "https://liebreichsoftware.com/tools/de/xrechnung-fehler/zugferd-pdfa3-fehler/",
  });
  const DEFAULT_RULE_DOCS = "https://liebreichsoftware.com/tools/de/xrechnung-fehler/";

  // --- Exact BigInt Integer-Cent Arithmetic ---
  function parseCents(raw) {
    const s = String(raw ?? "").trim();
    if (!s) return null;
    const m = /^([+-]?)(\d{1,14})(?:\.(\d{1,8}))?$/.exec(s);
    if (!m) return null;
    const neg = m[1] === "-";
    const whole = BigInt(m[2]);
    const fracRaw = m[3] || "";
    const frac2 = (fracRaw + "00").slice(0, 2);
    let cents = whole * 100n + BigInt(frac2);
    if (fracRaw.length > 2 && Number(fracRaw[2]) >= 5) cents += 1n;
    return neg ? -cents : cents;
  }

  function parseRateScaled(raw) {
    const s = String(raw ?? "").trim();
    if (!s) return null;
    const m = /^(\d{1,3})(?:\.(\d{1,4}))?$/.exec(s);
    if (!m) return null;
    return BigInt(m[1]) * 10000n + BigInt((m[2] || "").padEnd(4, "0"));
  }

  function computeVatCents(taxableCents, rateScaled) {
    const neg = taxableCents < 0n;
    const a = neg ? -taxableCents : taxableCents;
    const res = (a * rateScaled + 500000n) / 1000000n;
    return neg ? -res : res;
  }

  function formatCents(cents) {
    if (cents === null || cents === undefined) return "—";
    const neg = cents < 0n;
    const a = neg ? -cents : cents;
    const whole = a / 100n;
    const frac = String(a % 100n).padStart(2, "0");
    return `${neg ? "-" : ""}${whole}.${frac}`;
  }

  function parseDecimalScaled(raw) {
    const s = String(raw ?? "").trim().replace(",", ".");
    const m = /^([+-]?)(\d{1,18})(?:\.(\d{1,12}))?$/.exec(s);
    if (!m) return null;
    const neg = m[1] === "-";
    const frac = m[3] || "";
    const val = BigInt(m[2] + frac);
    return { val: neg && val !== 0n ? -val : val, scale: frac.length };
  }

  function addDecimals(a, b) {
    if (a.scale === b.scale) return { val: a.val + b.val, scale: a.scale };
    if (a.scale > b.scale) return { val: a.val + b.val * (10n ** BigInt(a.scale - b.scale)), scale: a.scale };
    return { val: a.val * (10n ** BigInt(b.scale - a.scale)) + b.val, scale: b.scale };
  }

  function subDecimals(a, b) {
    return addDecimals(a, { val: -b.val, scale: b.scale });
  }

  function mulDecimals(a, b) {
    return { val: a.val * b.val, scale: a.scale + b.scale };
  }

  function roundToCentsModes(d) {
    if (d.scale <= 2) {
      const c = d.val * (10n ** BigInt(2 - d.scale));
      return { halfUp: c, halfEven: c };
    }
    const factor = 10n ** BigInt(d.scale - 2);
    const neg = d.val < 0n;
    const absVal = neg ? -d.val : d.val;
    const q = absVal / factor;
    const r = absVal % factor;
    const twiceR = r * 2n;
    let hu = q;
    let he = q;
    if (twiceR > factor) {
      hu = q + 1n;
      he = q + 1n;
    } else if (twiceR === factor) {
      hu = q + 1n;
      he = q % 2n === 1n ? q + 1n : q;
    }
    return { halfUp: neg ? -hu : hu, halfEven: neg ? -he : he };
  }

  function normRateKey(raw) {
    const d = parseDecimalScaled(raw);
    if (!d) return null;
    return String(roundToCentsModes(d).halfUp);
  }

  const ZERO_DEC = { val: 0n, scale: 2 };

  // --- German & EU Checksums ---
  function mod97(digits) {
    let rem = 0;
    for (let i = 0; i < digits.length; i++) {
      rem = (rem * 10 + (digits.charCodeAt(i) - 48)) % 97;
    }
    return rem;
  }

  function expandAlnum(str) {
    let out = "";
    for (let i = 0; i < str.length; i++) {
      const c = str.charCodeAt(i);
      if (c >= 48 && c <= 57) out += str[i];
      else if (c >= 65 && c <= 90) out += String(c - 55);
    }
    return out;
  }

  function validateIban(raw) {
    const clean = String(raw || "").replace(/\s+/g, "").toUpperCase();
    const m = /^([A-Z]{2})(\d{2})([A-Z0-9]{11,30})$/.exec(clean);
    if (!m) return false;
    const expectedLen = IBAN_LENGTHS[m[1]];
    if (expectedLen && clean.length !== expectedLen) return false;
    const rearranged = clean.slice(4) + clean.slice(0, 4);
    return mod97(expandAlnum(rearranged)) === 1;
  }

  function validateLeitwegId(raw) {
    const val = String(raw || "").trim();
    const m = /^(\d{2,12})(?:-([A-Za-z0-9]{1,30}))?-(\d{2})$/.exec(val);
    if (!m) {
      return { looksLikeLeitweg: false, valid: true, expected: "", provided: "", authority: "" };
    }
    const grob = m[1];
    const fein = m[2] || "";
    const provided = m[3];
    const expanded = expandAlnum((grob + fein).toUpperCase()) + "00";
    const expected = String(98 - mod97(expanded)).padStart(2, "0");
    const authority = AUTHORITY_PREFIXES[grob.slice(0, 3)] || AUTHORITY_PREFIXES[grob.slice(0, 2)] || "";
    return {
      looksLikeLeitweg: true,
      valid: expected === provided,
      expected,
      provided,
      authority,
    };
  }

  function isValidIsoDate(raw) {
    const s = String(raw || "").trim();
    let y = 0;
    let mo = 0;
    let d = 0;
    let m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
    if (m) {
      y = Number(m[1]);
      mo = Number(m[2]);
      d = Number(m[3]);
    } else {
      m = /^(\d{4})(\d{2})(\d{2})$/.exec(s);
      if (!m) return false;
      y = Number(m[1]);
      mo = Number(m[2]);
      d = Number(m[3]);
    }
    if (y < 1900 || y > 2100 || mo < 1 || mo > 12 || d < 1 || d > 31) return false;
    const dt = new Date(Date.UTC(y, mo - 1, d));
    return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d;
  }

  // --- Pure-JS Deterministic XML Parser (Zero DOMParser XXE/Browser Drift) ---
  function decodeEntities(text) {
    return String(text).replace(/&(#x[0-9A-Fa-f]+|#[0-9]+|amp|lt|gt|quot|apos);/g, (_m, ent) => {
      if (ent === "amp") return "&";
      if (ent === "lt") return "<";
      if (ent === "gt") return ">";
      if (ent === "quot") return '"';
      if (ent === "apos") return "'";
      const cp = ent.startsWith("#x") ? parseInt(ent.slice(2), 16) : parseInt(ent.slice(1), 10);
      if (!Number.isFinite(cp) || cp < 0 || cp > 0x10ffff) throw new Error(`Invalid character ref &${ent};`);
      return String.fromCodePoint(cp);
    });
  }

  function parseXmlStrict(rawXml) {
    if (rawXml == null || String(rawXml).trim() === "") {
      return { error: { ruleId: "XML-WELLFORMED", message: "Empty XML document." } };
    }
    if (rawXml.length > MAX_XML_CHARS) {
      return { error: { ruleId: "XML-SIZE-LIMIT", message: "XML payload exceeds 5 MiB safety cap." } };
    }
    const xml = rawXml.startsWith("\uFEFF") ? rawXml.slice(1) : rawXml;
    if (
      xml.includes("\0") ||
      /<!\s*(?:DOCTYPE|ENTITY|ELEMENT|ATTLIST|NOTATION)\b|<\?\s*xml-stylesheet\b/i.test(xml)
    ) {
      return {
        error: {
          ruleId: "XML-XXE-GUARD",
          message: "Forbidden DOCTYPE, ENTITY, xml-stylesheet, or null byte blocked for XXE/SSRF safety.",
        },
      };
    }

    let pos = 0;
    let root = null;
    let count = 0;
    const stack = [];

    function findTagEnd(start) {
      let quote = "";
      for (let i = start; i < xml.length; i++) {
        const ch = xml[i];
        if (quote) {
          if (ch === quote) quote = "";
        } else if (ch === '"' || ch === "'") {
          quote = ch;
        } else if (ch === ">") {
          return i;
        }
      }
      return -1;
    }

    function parseTagInner(inner) {
      let i = 0;
      const skip = () => { while (i < inner.length && /\s/.test(inner[i])) i++; };
      const readName = () => {
        const st = i;
        while (i < inner.length && !/[\s=/]/.test(inner[i])) i++;
        return inner.slice(st, i);
      };
      skip();
      const name = readName();
      if (!/^[A-Za-z_][A-Za-z0-9._:-]*$/.test(name)) {
        throw new Error(`Invalid XML tag name '${name}'`);
      }
      const attrs = {};
      while (i < inner.length) {
        skip();
        if (i >= inner.length) break;
        const aname = readName();
        if (!aname) break;
        skip();
        if (inner[i] !== "=") throw new Error(`Missing '=' for attribute '${aname}'`);
        i++;
        skip();
        const q = inner[i];
        if (q !== '"' && q !== "'") throw new Error(`Unquoted attribute '${aname}'`);
        i++;
        const st = i;
        while (i < inner.length && inner[i] !== q) i++;
        if (i >= inner.length) throw new Error(`Unterminated attribute '${aname}'`);
        const val = decodeEntities(inner.slice(st, i));
        i++;
        const localAttr = aname.includes(":") ? aname.split(":").pop() : aname;
        attrs[aname] = val;
        attrs[localAttr] = val;
      }
      const local = name.includes(":") ? name.split(":").pop() : name;
      return { name, local, attrs };
    }

    try {
      while (pos < xml.length) {
        if (xml.startsWith("<!--", pos)) {
          const end = xml.indexOf("-->", pos + 4);
          if (end < 0) throw new Error("Unterminated XML comment");
          pos = end + 3;
          continue;
        }
        if (xml.startsWith("<![CDATA[", pos)) {
          const end = xml.indexOf("]]>", pos + 9);
          if (end < 0) throw new Error("Unterminated CDATA section");
          if (stack.length) stack[stack.length - 1].text += xml.slice(pos + 9, end);
          pos = end + 3;
          continue;
        }
        if (xml.startsWith("<?", pos)) {
          const end = xml.indexOf("?>", pos + 2);
          if (end < 0) throw new Error("Unterminated processing instruction");
          pos = end + 2;
          continue;
        }
        if (xml.startsWith("</", pos)) {
          const end = xml.indexOf(">", pos + 2);
          if (end < 0) throw new Error("Unterminated closing tag");
          const closeName = xml.slice(pos + 2, end).trim();
          if (!stack.length || stack[stack.length - 1].name !== closeName) {
            throw new Error(`Mismatched closing tag '</${closeName}>'`);
          }
          stack.pop();
          pos = end + 1;
          continue;
        }
        if (xml[pos] === "<") {
          const end = findTagEnd(pos + 1);
          if (end < 0) throw new Error("Unterminated opening tag");
          let inner = xml.slice(pos + 1, end);
          const selfClosing = /\/\s*$/.test(inner);
          if (selfClosing) inner = inner.replace(/\/\s*$/, "");
          const parsed = parseTagInner(inner);
          const node = {
            name: parsed.name,
            local: parsed.local,
            attrs: parsed.attrs,
            children: [],
            text: "",
          };
          count++;
          if (count > MAX_XML_ELEMENTS) throw new Error("XML element safety cap exceeded");
          if (stack.length >= MAX_XML_DEPTH) throw new Error("XML nesting depth safety cap exceeded");
          if (stack.length) {
            stack[stack.length - 1].children.push(node);
          } else {
            if (root) throw new Error("Multiple root elements");
            root = node;
          }
          if (!selfClosing) stack.push(node);
          pos = end + 1;
          continue;
        }
        const next = xml.indexOf("<", pos);
        const end = next < 0 ? xml.length : next;
        const txt = decodeEntities(xml.slice(pos, end));
        if (stack.length) {
          stack[stack.length - 1].text += txt;
        } else if (txt.trim()) {
          throw new Error("Unexpected text outside XML root element");
        }
        pos = end;
      }
      if (stack.length) throw new Error(`Unclosed element '<${stack[stack.length - 1].name}>'`);
      if (!root) throw new Error("No XML root element found");
      return { root };
    } catch (err) {
      return { error: { ruleId: "XML-WELLFORMED", message: err.message || "Malformed XML" } };
    }
  }

  function child(el, localName) {
    if (!el) return null;
    for (const c of el.children) {
      if (c.local === localName) return c;
    }
    return null;
  }

  function children(el, localName) {
    if (!el) return [];
    return el.children.filter((c) => c.local === localName);
  }

  function findPath(el, parts) {
    let cur = el;
    for (const p of parts) {
      if (!cur) return null;
      cur = child(cur, p);
    }
    return cur;
  }

  function txt(el) {
    if (!el) return "";
    let out = el.text || "";
    for (const c of el.children) out += txt(c);
    return out.trim();
  }

  // --- Pure-JS ZUGFeRD 2.3 / Factur-X PDF/A-3 FlateDecode Extractor ---
  function indexOfBytes(haystack, needleBytes, fromIndex) {
    outer: for (let i = fromIndex; i <= haystack.length - needleBytes.length; i++) {
      for (let j = 0; j < needleBytes.length; j++) {
        if (haystack[i + j] !== needleBytes[j]) continue outer;
      }
      return i;
    }
    return -1;
  }

  function asciiBytes(str) {
    const arr = new Uint8Array(str.length);
    for (let i = 0; i < str.length; i++) arr[i] = str.charCodeAt(i);
    return arr;
  }

  function bytesToLatin1(bytes) {
    let out = "";
    const chunk = 8192;
    for (let i = 0; i < bytes.length; i += chunk) {
      out += String.fromCharCode(...bytes.subarray(i, Math.min(i + chunk, bytes.length)));
    }
    return out;
  }

  function bytesToUtf8(bytes) {
    if (typeof TextDecoder === "function") {
      return new TextDecoder("utf-8", { fatal: false }).decode(bytes);
    }
    return bytesToLatin1(bytes);
  }

  function looksLikeInvoiceXml(str) {
    return (
      str.includes("<") &&
      (str.includes("CrossIndustryInvoice") ||
        str.includes(":Invoice") ||
        str.includes("<Invoice") ||
        str.includes(":CreditNote") ||
        str.includes("<CreditNote"))
    );
  }

  function trimToXmlEnvelope(str) {
    const cleaned = str.replace(/^\uFEFF/, "").trim();
    const first = cleaned.indexOf("<");
    const last = cleaned.lastIndexOf(">");
    if (first < 0 || last <= first) return null;
    return cleaned.slice(first, last + 1);
  }

  function extractXmlFromPdfBytes(pdfBytes) {
    const bytes = pdfBytes instanceof Uint8Array ? pdfBytes : new Uint8Array(pdfBytes);

    // 1. Check uncompressed embedded XML directly inside PDF
    const latin = bytesToLatin1(bytes);
    const markers = [
      ["<rsm:CrossIndustryInvoice", "</rsm:CrossIndustryInvoice>"],
      ["<CrossIndustryInvoice", "</CrossIndustryInvoice>"],
      ["<ubl:Invoice", "</ubl:Invoice>"],
      ["<Invoice", "</Invoice>"],
      ["<ubl:CreditNote", "</ubl:CreditNote>"],
      ["<CreditNote", "</CreditNote>"],
    ];
    for (const [open, close] of markers) {
      const idx = latin.indexOf(open);
      if (idx !== -1) {
        const endIdx = latin.indexOf(close, idx);
        if (endIdx !== -1) {
          const searchStart = Math.max(0, idx - 256);
          const prolog = latin.lastIndexOf("<?xml", idx);
          const start = prolog >= searchStart ? prolog : idx;
          return bytesToUtf8(bytes.subarray(start, endIdx + close.length)).trim();
        }
      }
    }

    // 2. Scan PDF stream ... endstream blocks and decompress via pure-JS RFC 1950/1951 Inflate
    const streamKw = asciiBytes("stream");
    const endStreamKw = asciiBytes("endstream");
    let pos = 0;

    while (pos < bytes.length) {
      const sIdx = indexOfBytes(bytes, streamKw, pos);
      if (sIdx === -1) break;
      let start = sIdx + 6;
      if (bytes[start] === 0x0d && bytes[start + 1] === 0x0a) start += 2;
      else if (bytes[start] === 0x0a || bytes[start] === 0x0d) start += 1;
      else {
        pos = sIdx + 6;
        continue;
      }

      const eIdx = indexOfBytes(bytes, endStreamKw, start);
      if (eIdx === -1) break;
      let end = eIdx;
      while (end > start && (bytes[end - 1] === 0x0a || bytes[end - 1] === 0x0d)) end--;

      const slice = bytes.subarray(start, end);
      if (slice.length > 0 && inflateLib) {
        for (const fn of [inflateLib.inflateZlib, inflateLib.inflateRaw]) {
          try {
            const decompressed = fn(slice);
            const text = bytesToUtf8(decompressed);
            if (looksLikeInvoiceXml(text)) {
              const env = trimToXmlEnvelope(text);
              if (env) return env;
            }
          } catch (_err) {
            // Not a FlateDecode XML stream
          }
        }
      }
      pos = eIdx + 9;
    }

    return null;
  }

  // --- Extractors (UBL 2.1 + UN/CEFACT CII) ---
  function extractUbl(root) {
    const isCredit = root.local === "CreditNote";
    const lineTag = isCredit ? "CreditNoteLine" : "InvoiceLine";
    const typeTag = isCredit ? "CreditNoteTypeCode" : "InvoiceTypeCode";

    const supParty = findPath(root, ["AccountingSupplierParty", "Party"]);
    const cusParty = findPath(root, ["AccountingCustomerParty", "Party"]);
    const supAddr = child(supParty, "PostalAddress");
    const cusAddr = child(cusParty, "PostalAddress");
    const supContact = child(supParty, "Contact");

    // STRICT PartyTaxScheme extraction — NEVER reads PartyLegalEntity/CompanyID!
    let sellerVat = "";
    let sellerTax = "";
    for (const ts of children(supParty, "PartyTaxScheme")) {
      const cid = txt(child(ts, "CompanyID"));
      const sid = txt(findPath(ts, ["TaxScheme", "ID"])).toUpperCase();
      if (sid === "VAT" && cid) sellerVat = cid;
      else if (cid && !sellerTax) sellerTax = cid;
    }

    const pm = child(root, "PaymentMeans");
    const pmCode = txt(child(pm, "PaymentMeansCode"));
    const iban = txt(findPath(pm, ["PayeeFinancialAccount", "ID"]));

    let docAllow = 0n;
    let docCharge = 0n;
    const docAllowanceCharges = [];
    for (const ac of children(root, "AllowanceCharge")) {
      const ind = txt(child(ac, "ChargeIndicator")).toLowerCase();
      const amtRaw = txt(child(ac, "Amount"));
      const amt = parseCents(amtRaw);
      const amtDec = parseDecimalScaled(amtRaw);
      if (amt !== null) {
        if (ind === "true" || ind === "1") docCharge += amt;
        else if (ind === "false" || ind === "0") docAllow += amt;
      }
      if (ind === "true" || ind === "1" || ind === "false" || ind === "0") {
        const tc = child(ac, "TaxCategory");
        docAllowanceCharges.push({
          isCharge: ind === "true" || ind === "1",
          cat: txt(child(tc, "ID")).toUpperCase(),
          rateKey: normRateKey(txt(child(tc, "Percent"))),
          amt: amtDec,
        });
      }
    }

    const lineNodes = children(root, lineTag);
    const lineAmounts = [];
    const lineVatItems = [];
    for (const ln of lineNodes) {
      const amtRaw = txt(child(ln, "LineExtensionAmount"));
      const amtDec = parseDecimalScaled(amtRaw);
      if (amtDec !== null) lineAmounts.push(roundToCentsModes(amtDec).halfUp);
      const ctc = findPath(ln, ["Item", "ClassifiedTaxCategory"]);
      lineVatItems.push({
        cat: txt(child(ctc, "ID")).toUpperCase(),
        rateKey: normRateKey(txt(child(ctc, "Percent"))),
        amt: amtDec,
      });
    }

    const taxTotalNodes = children(root, "TaxTotal");
    const taxTotalNode = taxTotalNodes[0] || null;
    const taxTotalAmt = parseCents(txt(child(taxTotalNode, "TaxAmount")));
    const vatBreakdowns = [];
    for (const tt of taxTotalNodes) {
      for (const sub of children(tt, "TaxSubtotal")) {
        const cat = child(sub, "TaxCategory");
        const rateRaw = txt(child(cat, "Percent"));
        const rateDec = parseDecimalScaled(rateRaw);
        const taxableRaw = txt(child(sub, "TaxableAmount"));
        const taxAmtRaw = txt(child(sub, "TaxAmount"));
        vatBreakdowns.push({
          category: txt(child(cat, "ID")).toUpperCase(),
          rateRaw,
          rateScaled: parseRateScaled(rateRaw),
          rateDec,
          rateKey: rateDec ? String(roundToCentsModes(rateDec).halfUp) : null,
          taxable: parseCents(taxableRaw),
          taxableDec: parseDecimalScaled(taxableRaw),
          taxAmount: parseCents(taxAmtRaw),
          taxDec: parseDecimalScaled(taxAmtRaw),
          exemptionReason: txt(child(cat, "TaxExemptionReason")),
          exemptionCode: txt(child(cat, "TaxExemptionReasonCode")),
        });
      }
    }

    const mon = child(root, "LegalMonetaryTotal");
    return {
      syntax: "UBL 2.1",
      customizationId: txt(child(root, "CustomizationID")),
      invoiceNumber: txt(child(root, "ID")),
      issueDate: txt(child(root, "IssueDate")),
      typeCode: txt(child(root, typeTag)),
      currency: txt(child(root, "DocumentCurrencyCode")).toUpperCase(),
      buyerReference: txt(child(root, "BuyerReference")),
      sellerName: txt(findPath(supParty, ["PartyLegalEntity", "RegistrationName"])) || txt(findPath(supParty, ["PartyName", "Name"])),
      sellerCity: txt(child(supAddr, "CityName")),
      sellerPostcode: txt(child(supAddr, "PostalZone")),
      sellerCountry: txt(findPath(supAddr, ["Country", "IdentificationCode"])).toUpperCase(),
      sellerVat,
      sellerTax,
      hasSellerContact: supContact !== null,
      sellerContactName: txt(child(supContact, "Name")),
      sellerContactPhone: txt(child(supContact, "Telephone")),
      sellerContactEmail: txt(child(supContact, "ElectronicMail")),
      buyerName: txt(findPath(cusParty, ["PartyLegalEntity", "RegistrationName"])) || txt(findPath(cusParty, ["PartyName", "Name"])),
      buyerCity: txt(child(cusAddr, "CityName")),
      buyerPostcode: txt(child(cusAddr, "PostalZone")),
      buyerCountry: txt(findPath(cusAddr, ["Country", "IdentificationCode"])).toUpperCase(),
      hasPaymentMeans: pm !== null,
      paymentMeansCode: pmCode,
      payeeIban: iban,
      lineCount: lineNodes.length,
      lineAmounts,
      lineVatItems,
      docAllowanceCharges,
      computedDocAllowances: docAllow,
      computedDocCharges: docCharge,
      vatBreakdowns,
      lineExtensionTotal: parseCents(txt(child(mon, "LineExtensionAmount"))),
      allowanceTotal: parseCents(txt(child(mon, "AllowanceTotalAmount"))),
      chargeTotal: parseCents(txt(child(mon, "ChargeTotalAmount"))),
      taxExclusiveTotal: parseCents(txt(child(mon, "TaxExclusiveAmount"))),
      taxTotal: taxTotalAmt,
      taxInclusiveTotal: parseCents(txt(child(mon, "TaxInclusiveAmount"))),
      prepaidAmount: parseCents(txt(child(mon, "PrepaidAmount"))),
      payableRounding: parseCents(txt(child(mon, "PayableRoundingAmount"))),
      payableAmount: parseCents(txt(child(mon, "PayableAmount"))),
    };
  }

  function extractCii(root) {
    const ctx = child(root, "ExchangedDocumentContext");
    const doc = child(root, "ExchangedDocument");
    const tx = child(root, "SupplyChainTradeTransaction");
    const agr = child(tx, "ApplicableHeaderTradeAgreement");
    const set = child(tx, "ApplicableHeaderTradeSettlement");

    const seller = child(agr, "SellerTradeParty");
    const buyer = child(agr, "BuyerTradeParty");
    const sellerAddr = child(seller, "PostalTradeAddress");
    const buyerAddr = child(buyer, "PostalTradeAddress");
    const sellerContact = child(seller, "DefinedTradeContact");

    let sellerVat = "";
    let sellerTax = "";
    for (const reg of children(seller, "SpecifiedTaxRegistration")) {
      const idNode = child(reg, "ID");
      const cid = txt(idNode);
      const scheme = (idNode && idNode.attrs && idNode.attrs.schemeID ? idNode.attrs.schemeID : "").toUpperCase();
      if (scheme === "VA" && cid) sellerVat = cid;
      else if (cid && !sellerTax) sellerTax = cid;
    }

    const pm = child(set, "SpecifiedTradeSettlementPaymentMeans");
    const pmCode = txt(child(pm, "TypeCode"));
    const iban = txt(findPath(pm, ["PayeePartyCreditorFinancialAccount", "IBANID"]));

    let docAllow = 0n;
    let docCharge = 0n;
    const docAllowanceCharges = [];
    for (const ac of children(set, "SpecifiedTradeAllowanceCharge")) {
      const ind = txt(findPath(ac, ["ChargeIndicator", "Indicator"])).toLowerCase();
      const amtRaw = txt(child(ac, "ActualAmount"));
      const amt = parseCents(amtRaw);
      const amtDec = parseDecimalScaled(amtRaw);
      if (amt !== null) {
        if (ind === "true" || ind === "1") docCharge += amt;
        else if (ind === "false" || ind === "0") docAllow += amt;
      }
      if (ind === "true" || ind === "1" || ind === "false" || ind === "0") {
        const tt = child(ac, "CategoryTradeTax");
        docAllowanceCharges.push({
          isCharge: ind === "true" || ind === "1",
          cat: txt(child(tt, "CategoryCode")).toUpperCase(),
          rateKey: normRateKey(txt(child(tt, "RateApplicablePercent"))),
          amt: amtDec,
        });
      }
    }

    const lineNodes = children(tx, "IncludedSupplyChainTradeLineItem");
    const lineAmounts = [];
    const lineVatItems = [];
    for (const ln of lineNodes) {
      const lSet = child(ln, "SpecifiedLineTradeSettlement");
      const amtRaw = txt(findPath(lSet, ["SpecifiedTradeSettlementLineMonetarySummation", "LineTotalAmount"]));
      const amtDec = parseDecimalScaled(amtRaw);
      if (amtDec !== null) lineAmounts.push(roundToCentsModes(amtDec).halfUp);
      const lTax = child(lSet, "ApplicableTradeTax");
      lineVatItems.push({
        cat: txt(child(lTax, "CategoryCode")).toUpperCase(),
        rateKey: normRateKey(txt(child(lTax, "RateApplicablePercent"))),
        amt: amtDec,
      });
    }

    const vatBreakdowns = [];
    for (const tax of children(set, "ApplicableTradeTax")) {
      const rateRaw = txt(child(tax, "RateApplicablePercent"));
      const rateDec = parseDecimalScaled(rateRaw);
      const taxableRaw = txt(child(tax, "BasisAmount"));
      const taxAmtRaw = txt(child(tax, "CalculatedAmount"));
      vatBreakdowns.push({
        category: txt(child(tax, "CategoryCode")).toUpperCase(),
        rateRaw,
        rateScaled: parseRateScaled(rateRaw),
        rateDec,
        rateKey: rateDec ? String(roundToCentsModes(rateDec).halfUp) : null,
        taxable: parseCents(taxableRaw),
        taxableDec: parseDecimalScaled(taxableRaw),
        taxAmount: parseCents(taxAmtRaw),
        taxDec: parseDecimalScaled(taxAmtRaw),
        exemptionReason: txt(child(tax, "ExemptionReason")),
        exemptionCode: txt(child(tax, "ExemptionReasonCode")),
      });
    }

    const mon = child(set, "SpecifiedTradeSettlementHeaderMonetarySummation");
    return {
      syntax: "UN/CEFACT CII",
      customizationId: txt(findPath(ctx, ["GuidelineSpecifiedDocumentContextParameter", "ID"])),
      invoiceNumber: txt(child(doc, "ID")),
      issueDate: txt(findPath(doc, ["IssueDateTime", "DateTimeString"])),
      typeCode: txt(child(doc, "TypeCode")),
      currency: txt(child(set, "InvoiceCurrencyCode")).toUpperCase(),
      buyerReference: txt(child(agr, "BuyerReference")),
      sellerName: txt(child(seller, "Name")),
      sellerCity: txt(child(sellerAddr, "CityName")),
      sellerPostcode: txt(child(sellerAddr, "PostcodeCode")),
      sellerCountry: txt(child(sellerAddr, "CountryID")).toUpperCase(),
      sellerVat,
      sellerTax,
      hasSellerContact: sellerContact !== null,
      sellerContactName: txt(child(sellerContact, "PersonName")) || txt(child(sellerContact, "DepartmentName")),
      sellerContactPhone: txt(findPath(sellerContact, ["TelephoneUniversalCommunication", "CompleteNumber"])),
      sellerContactEmail: txt(findPath(sellerContact, ["EmailURIUniversalCommunication", "URIID"])),
      buyerName: txt(child(buyer, "Name")),
      buyerCity: txt(child(buyerAddr, "CityName")),
      buyerPostcode: txt(child(buyerAddr, "PostcodeCode")),
      buyerCountry: txt(child(buyerAddr, "CountryID")).toUpperCase(),
      hasPaymentMeans: pm !== null,
      paymentMeansCode: pmCode,
      payeeIban: iban,
      lineCount: lineNodes.length,
      lineAmounts,
      lineVatItems,
      docAllowanceCharges,
      computedDocAllowances: docAllow,
      computedDocCharges: docCharge,
      vatBreakdowns,
      lineExtensionTotal: parseCents(txt(child(mon, "LineTotalAmount"))),
      allowanceTotal: parseCents(txt(child(mon, "AllowanceTotalAmount"))),
      chargeTotal: parseCents(txt(child(mon, "ChargeTotalAmount"))),
      taxExclusiveTotal: parseCents(txt(child(mon, "TaxBasisTotalAmount"))),
      taxTotal: parseCents(txt(child(mon, "TaxTotalAmount"))),
      taxInclusiveTotal: parseCents(txt(child(mon, "GrandTotalAmount"))),
      prepaidAmount: parseCents(txt(child(mon, "TotalPrepaidAmount"))),
      payableRounding: parseCents(txt(child(mon, "RoundingAmount"))),
      payableAmount: parseCents(txt(child(mon, "DuePayableAmount"))),
    };
  }

  function buildResult(fileLabel, syntax, profile, totals, summary, findings, elapsedMs) {
    const errors = findings.filter((f) => f.severity === "ERROR").length;
    const warnings = findings.filter((f) => f.severity === "WARNING").length;
    return {
      file: fileLabel,
      valid: errors === 0,
      status: errors > 0 ? "ABGELEHNT" : warnings > 0 ? "PRÜFBEDARF" : "KONFORM",
      syntax,
      profile,
      errors,
      warnings,
      elapsedMs,
      zeroEgress: true,
      totals,
      summary,
      findings,
    };
  }

  function validateXmlString(xmlString, { fileLabel = "invoice.xml", profile = "auto" } = {}) {
    const t0 = typeof performance !== "undefined" && performance.now ? performance.now() : Date.now();
    const findings = [];
    const add = (ruleId, severity, bt, title, message, remediation, expected = "", actual = "") => {
      findings.push({
        ruleId,
        severity,
        bt,
        title,
        message,
        remediation,
        expected,
        actual,
        docsUrl: RULE_DOCS_MAP[ruleId] || DEFAULT_RULE_DOCS,
      });
    };

    const elapsed = () =>
      Math.max(0.1, Number(((typeof performance !== "undefined" && performance.now ? performance.now() : Date.now()) - t0).toFixed(1)));

    const parsed = parseXmlStrict(xmlString);
    if (parsed.error) {
      add(
        parsed.error.ruleId,
        "ERROR",
        parsed.error.ruleId === "XML-XXE-GUARD" ? "Security" : "XML",
        parsed.error.ruleId === "XML-XXE-GUARD" ? "DTD / ENTITY / XXE blockiert" : "Ungültige XML-Syntax",
        parsed.error.message,
        "Entfernen Sie DOCTYPE/ENTITY-Deklarationen bzw. korrigieren Sie die XML-Wohlgeformtheit (UTF-8, schließende Tags)."
      );
      return buildResult(fileLabel, parsed.error.ruleId === "XML-XXE-GUARD" ? "UNSAFE XML" : "UNKNOWN", profile, {}, {}, findings, elapsed());
    }

    const root = parsed.root;
    let data;
    if (root.local === "Invoice" || root.local === "CreditNote") {
      data = extractUbl(root);
    } else if (root.local === "CrossIndustryInvoice") {
      data = extractCii(root);
    } else {
      add(
        "EN16931-SYNTAX",
        "ERROR",
        "ROOT",
        "Unbekanntes Wurzelelement",
        `Wurzelelement <${root.local}> ist weder UBL 2.1 (Invoice/CreditNote) noch UN/CEFACT CII (CrossIndustryInvoice).`,
        "Exportieren Sie eine gültige EN-16931-Rechnung im UBL-2.1- oder CII-Format."
      );
      return buildResult(fileLabel, root.local, profile, {}, {}, findings, elapsed());
    }

    const specId = data.customizationId;
    const specLower = specId.toLowerCase();

    if (
      specLower.includes(":minimum") ||
      specLower.includes("factur-x.eu:1p0:minimum") ||
      specLower.includes("zugferd.de:2p0:minimum") ||
      specLower.includes(":basicwl") ||
      specLower.includes("basic-wl")
    ) {
      add(
        "ZUGFERD-MINIMUM-UNSUPPORTED",
        "ERROR",
        "BT-24",
        "ZUGFeRD / Factur-X MINIMUM oder BASIC WL nicht 2027-konform",
        `Profil '${specId}' ist ein MINIMUM- oder BASIC-WL-Profil und erfüllt ab 01.01.2027 NICHT die deutsche B2B-E-Rechnungspflicht (UStG § 14 / EN 16931).`,
        "Stellen Sie den ERP-/Shop-Export auf ZUGFeRD 2.3 EN16931 (COMFORT), EXTENDED oder XRechnung 3.0.2 um.",
        XRECHNUNG_3_0_SPEC_ID,
        specId
      );
    }

    const detectedXr = specLower.includes("xrechnung");
    const isXRechnung = profile === "xrechnung-3.0" || (profile === "auto" && detectedXr);
    const effectiveProfile = isXRechnung ? "xrechnung-3.0" : "en16931";

    // Core EN 16931 Header Rules
    if (!specId) {
      add("BR-01", "ERROR", "BT-24", "CustomizationID fehlt (BT-24)", "Spezifikationskennung (BT-24) ist Pflicht.", `Setzen Sie BT-24 auf '${XRECHNUNG_3_0_SPEC_ID}' oder die EN-16931-URN.`, XRECHNUNG_3_0_SPEC_ID);
    } else if (isXRechnung && !specId.startsWith(XRECHNUNG_3_0_SPEC_ID)) {
      add("BR-DE-21", profile === "xrechnung-3.0" ? "ERROR" : "WARNING", "BT-24", "Abweichende XRechnung-3.0-Kennung", `CustomizationID '${specId}' entspricht nicht XRechnung 3.0.x.`, `Aktualisieren Sie BT-24 auf '${XRECHNUNG_3_0_SPEC_ID}'.`, XRECHNUNG_3_0_SPEC_ID, specId);
    }

    if (!data.invoiceNumber) add("BR-02", "ERROR", "BT-1", "Rechnungsnummer fehlt", "Rechnungsnummer (BT-1) darf nicht leer sein.", "Pflegen Sie <cbc:ID> (UBL) bzw. <ram:ID> (CII).");
    if (!data.issueDate || !isValidIsoDate(data.issueDate)) add("BR-03", "ERROR", "BT-2", "Ungültiges Rechnungsdatum", `Rechnungsdatum (BT-2) '${data.issueDate || "(leer)"}' ist kein gültiges Datum.`, "Nutzen Sie YYYY-MM-DD (UBL) oder YYYYMMDD (CII).", "YYYY-MM-DD", data.issueDate);
    if (!data.typeCode) add("BR-04", "ERROR", "BT-3", "Rechnungstypcode fehlt", "Rechnungstypcode (BT-3) ist Pflicht.", "Verwenden Sie 380 (Rechnung) oder 381 (Gutschrift).", "380");
    else if (isXRechnung && !ALLOWED_XRECHNUNG_TYPES.has(data.typeCode)) {
      add("BR-DE-17", "ERROR", "BT-3", "Unzulässiger XRechnung-TypeCode", `TypeCode '${data.typeCode}' ist in XRechnung 3.0.2 nicht zulässig.`, "Erlaubt sind: 326, 380, 381, 384, 389, 875, 876, 877.", "380", data.typeCode);
    }
    if (!/^[A-Z]{3}$/.test(data.currency)) add("BR-05", "ERROR", "BT-5", "Ungültiger Währungscode", `Währung '${data.currency || "(leer)"}' ist kein ISO-4217-Code.`, "Setzen Sie BT-5 z. B. auf 'EUR'.", "EUR", data.currency);

    if (!data.sellerName) add("BR-06", "ERROR", "BT-27", "Verkäufername fehlt", "Verkäufername (BT-27) ist Pflicht.", "Pflegen Sie RegistrationName / Name des Verkäufers.");
    if (!data.buyerName) add("BR-07", "ERROR", "BT-44", "Käufername fehlt", "Käufername (BT-44) ist Pflicht.", "Pflegen Sie RegistrationName / Name des Käufers.");
    if (!/^[A-Z]{2}$/.test(data.sellerCountry)) add("BR-09", "ERROR", "BT-40", "Verkäufer-Ländercode ungültig", `Ländercode '${data.sellerCountry || "(leer)"}' muss ISO 3166-1 alpha-2 sein.`, "Setzen Sie z. B. 'DE'.", "DE", data.sellerCountry);
    if (!/^[A-Z]{2}$/.test(data.buyerCountry)) add("BR-11", "ERROR", "BT-55", "Käufer-Ländercode ungültig", `Ländercode '${data.buyerCountry || "(leer)"}' muss ISO 3166-1 alpha-2 sein.`, "Setzen Sie z. B. 'DE'.", "DE", data.buyerCountry);

    // Strict PartyTaxScheme / SpecifiedTaxRegistration
    if (!data.sellerVat && !data.sellerTax) {
      if (isXRechnung) {
        add("BR-DE-16", "ERROR", "BT-31 / BT-32", "USt-IdNr. / Steuerregistrierung in PartyTaxScheme fehlt", "XRechnung verlangt BT-31 oder BT-32 explizit in PartyTaxScheme / SpecifiedTaxRegistration (nicht in PartyLegalEntity/CompanyID).", "Ergänzen Sie <cac:PartyTaxScheme><cbc:CompanyID>DE...</cbc:CompanyID>...</cac:PartyTaxScheme> bzw. <ram:SpecifiedTaxRegistration>.");
      } else {
        add("BR-S-02", "ERROR", "BT-31 / BT-32", "Verkäufer-USt-IdNr. / Steuerregistrierung fehlt", "Verkäufer benötigt BT-31 oder BT-32 in PartyTaxScheme / SpecifiedTaxRegistration.", "Ergänzen Sie USt-IdNr. (BT-31) oder Steuerkennung (BT-32).");
      }
    }

    if (data.payeeIban && !validateIban(data.payeeIban)) {
      add("IBAN-MOD97", "ERROR", "BT-84", "Ungültige IBAN-Prüfziffer (ISO 13616)", `IBAN '${data.payeeIban}' besteht die Längen-/Mod-97-Prüfung nicht.`, "Korrigieren Sie die Zahlungsempfänger-IBAN in BT-84.", "", data.payeeIban);
    }

    let leitwegInfo = null;
    if (isXRechnung) {
      if (!data.buyerReference) {
        add("BR-DE-15", "ERROR", "BT-10", "BuyerReference / Leitweg-ID fehlt (BR-DE-15)", "XRechnung fordert zwingend BT-10 (Leitweg-ID bei Behörden oder Bestell-/Kostenstellenreferenz im B2B).", "Pflegen Sie <cbc:BuyerReference> (UBL) bzw. <ram:BuyerReference> (CII).");
      } else {
        leitwegInfo = validateLeitwegId(data.buyerReference);
        if (leitwegInfo.looksLikeLeitweg && !leitwegInfo.valid) {
          add("BR-DE-15-CHECKSUM", "ERROR", "BT-10", "Falsche Leitweg-ID-Prüfziffer (ISO 7064 Mod 97-10)", `Leitweg-ID '${data.buyerReference}' endet auf '${leitwegInfo.provided}', erwartet wird '${leitwegInfo.expected}'.`, `Ersetzen Sie die letzten beiden Prüfziffern durch '${leitwegInfo.expected}'.`, leitwegInfo.expected, leitwegInfo.provided);
        }
      }

      if (!data.hasPaymentMeans || !data.paymentMeansCode) {
        add("BR-DE-1", "ERROR", "BG-16 / BT-81", "Zahlungsanweisungen fehlen (BR-DE-1)", "XRechnung verlangt Zahlungsanweisungen (BG-16) mit UNCL-4461-Code (BT-81).", "Ergänzen Sie PaymentMeans mit Code 58 (SEPA-Überweisung) und Verkäufer-IBAN.", "58");
      } else if (SEPA_CODES.has(data.paymentMeansCode) && !data.payeeIban) {
        add("BR-DE-1", "ERROR", "BT-84", "IBAN fehlt bei SEPA-Zahlung (BR-DE-1)", `PaymentMeansCode '${data.paymentMeansCode}' erfordert eine Empfänger-IBAN (BT-84).`, "Pflegen Sie PayeeFinancialAccount/ID bzw. IBANID.");
      }

      const phoneDigits = data.sellerContactPhone.replace(/\D+/g, "");
      const emailOk = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(data.sellerContactEmail);
      if (!data.hasSellerContact || !data.sellerContactName || phoneDigits.length < 3 || !emailOk) {
        const missing = [];
        if (!data.sellerContactName) missing.push("Name (BT-41)");
        if (phoneDigits.length < 3) missing.push("Telefon (BT-42)");
        if (!emailOk) missing.push("E-Mail (BT-43)");
        add("BR-DE-2", "ERROR", "BG-6", "Verkäuferkontakt unvollständig (BR-DE-2)", `XRechnung verlangt vollständige Kontaktdaten in BG-6; fehlend/ungültig: ${missing.join(", ")}.`, "Ergänzen Sie Contact / DefinedTradeContact mit Name, Telefon (>=3 Ziffern) und gültiger E-Mail.");
      }

      if (!data.sellerCity) add("BR-DE-3", "ERROR", "BT-37", "Verkäufer-Ort fehlt", "Ort des Verkäufers (BT-37) ist Pflicht in XRechnung.", "Pflegen Sie CityName des Verkäufers.");
      if (!data.sellerPostcode) add("BR-DE-4", "ERROR", "BT-38", "Verkäufer-PLZ fehlt", "Postleitzahl des Verkäufers (BT-38) ist Pflicht in XRechnung.", "Pflegen Sie PostalZone / PostcodeCode des Verkäufers.");
      if (!data.buyerCity) add("BR-DE-8", "ERROR", "BT-52", "Käufer-Ort fehlt", "Ort des Käufers (BT-52) ist Pflicht in XRechnung.", "Pflegen Sie CityName des Käufers.");
      if (!data.buyerPostcode) add("BR-DE-9", "ERROR", "BT-53", "Käufer-PLZ fehlt", "Postleitzahl des Käufers (BT-53) ist Pflicht in XRechnung.", "Pflegen Sie PostalZone / PostcodeCode des Käufers.");
    }

    // Exact BigInt Cent Arithmetic
    if (data.lineCount <= 0) {
      add("BR-16", "ERROR", "BG-25", "Keine Rechnungspositionen vorhanden", "Mindestens eine Rechnungsposition (BG-25) ist Pflicht.", "Fügen Sie mindestens eine InvoiceLine / IncludedSupplyChainTradeLineItem hinzu.");
    }

    const computedLineSum = data.lineAmounts.reduce((a, b) => a + b, 0n);
    const lineExt = data.lineExtensionTotal;
    const allowTot = data.allowanceTotal;
    const chargeTot = data.chargeTotal;
    const taxExcl = data.taxExclusiveTotal;
    const taxTot = data.taxTotal;
    const taxIncl = data.taxInclusiveTotal;
    const prepaid = data.prepaidAmount ?? 0n;
    const rounding = data.payableRounding ?? 0n;
    const payable = data.payableAmount;

    if (lineExt === null) {
      add("BR-12", "ERROR", "BT-106", "Summe der Positionsbeträge fehlt", "BT-106 (LineExtensionAmount / LineTotalAmount) ist Pflicht.", `Setzen Sie BT-106 auf ${formatCents(computedLineSum)}.`, formatCents(computedLineSum));
    } else if (data.lineAmounts.length && lineExt !== computedLineSum) {
      add("BR-CO-10", "ERROR", "BT-106", "Positions-Summenfehler (BR-CO-10)", `Gemeldete BT-106 (${formatCents(lineExt)}) != Summe der Positionen (${formatCents(computedLineSum)}).`, `Korrigieren Sie BT-106 auf exakt ${formatCents(computedLineSum)}.`, formatCents(computedLineSum), formatCents(lineExt));
    }

    if (allowTot !== null && allowTot !== data.computedDocAllowances) {
      add("BR-CO-11", "ERROR", "BT-107", "Nachlass-Summenfehler (BR-CO-11)", `BT-107 (${formatCents(allowTot)}) != Summe der Dokumentnachlässe (${formatCents(data.computedDocAllowances)}).`, `Setzen Sie BT-107 auf ${formatCents(data.computedDocAllowances)}.`, formatCents(data.computedDocAllowances), formatCents(allowTot));
    }
    if (chargeTot !== null && chargeTot !== data.computedDocCharges) {
      add("BR-CO-12", "ERROR", "BT-108", "Zuschlags-Summenfehler (BR-CO-12)", `BT-108 (${formatCents(chargeTot)}) != Summe der Dokumentzuschläge (${formatCents(data.computedDocCharges)}).`, `Setzen Sie BT-108 auf ${formatCents(data.computedDocCharges)}.`, formatCents(data.computedDocCharges), formatCents(chargeTot));
    }

    if (lineExt !== null) {
      const expectedTaxExcl = lineExt - (allowTot ?? 0n) + (chargeTot ?? 0n);
      if (taxExcl === null) {
        add("BR-13", "ERROR", "BT-109", "Rechnungsbetrag ohne USt. fehlt", "BT-109 (TaxExclusiveAmount / TaxBasisTotalAmount) ist Pflicht.", `Setzen Sie BT-109 auf ${formatCents(expectedTaxExcl)}.`, formatCents(expectedTaxExcl));
      } else if (taxExcl !== expectedTaxExcl) {
        add("BR-CO-13", "ERROR", "BT-109", "Steuerbasis-Summenfehler (BR-CO-13)", `BT-109 (${formatCents(taxExcl)}) != BT-106 - BT-107 + BT-108 (${formatCents(expectedTaxExcl)}).`, `Korrigieren Sie BT-109 auf exakt ${formatCents(expectedTaxExcl)}.`, formatCents(expectedTaxExcl), formatCents(taxExcl));
      }
    }

    // VAT Breakdown + § 19 UStG Category E + Exact BG-23 Category 'S' Rules (parity with xrechnung-cli.mjs)
    if (data.vatBreakdowns.length) {
      let vatSum = 0n;
      const sLinesComplete = data.lineVatItems.every((x) => x.cat !== "S" || (x.rateKey !== null && x.amt !== null));
      const hasSLines = data.lineVatItems.some((x) => x.cat === "S");
      const sAcComplete = data.docAllowanceCharges.every((x) => x.cat !== "S" || (x.rateKey !== null && x.amt !== null));
      const sSubByRate = new Map();
      let brCo17Fired = false;
      let brS09Fired = false;

      for (const vb of data.vatBreakdowns) {
        if (vb.taxAmount !== null) vatSum += vb.taxAmount;

        if (vb.category === "E") {
          if (vb.rateScaled !== null && vb.rateScaled !== 0n) {
            add("BR-E-05", "ERROR", "BT-119", "Kategorie E (§ 19 UStG) muss 0 % Steuersatz haben", `Kategorie 'E' enthält Steuersatz '${vb.rateRaw}%'.`, "Setzen Sie BT-119 für § 19 UStG / steuerbefreite Rechnungen auf 0.", "0", vb.rateRaw);
          }
          if (vb.taxAmount !== null && vb.taxAmount !== 0n) {
            add("BR-E-09", "ERROR", "BT-117", "Kategorie E (§ 19 UStG) Steuerbetrag muss 0.00 sein", `Kategorie 'E' weist Steuerbetrag ${formatCents(vb.taxAmount)} aus.`, "Setzen Sie BT-117 auf 0.00.", "0.00", formatCents(vb.taxAmount));
          }
          if (!vb.exemptionReason && !vb.exemptionCode) {
            add("BR-E-10", "ERROR", "BT-120 / BT-121", "Steuerbefreiungsgrund für Kategorie E fehlt (§ 19 UStG)", "Kategorie 'E' verlangt TaxExemptionReason (BT-120) oder ExemptionReasonCode (BT-121).", "Ergänzen Sie z. B. 'Kein Ausweis von Umsatzsteuer, da Kleinunternehmer gemäß § 19 UStG'.");
          }
        }

        if (vb.rateKey === null || vb.taxableDec === null) continue;
        if (vb.category === "S") {
          const prev = sSubByRate.get(vb.rateKey) || ZERO_DEC;
          sSubByRate.set(vb.rateKey, addDecimals(prev, vb.taxableDec));
        }
        if (vb.taxDec !== null && vb.rateDec !== null) {
          const prod = mulDecimals(vb.taxableDec, vb.rateDec);
          const div100 = { val: prod.val, scale: prod.scale + 2 };
          const expModes = roundToCentsModes(div100);
          const actCents = roundToCentsModes(vb.taxDec).halfUp;
          if (actCents !== expModes.halfUp && actCents !== expModes.halfEven) {
            if (!brCo17Fired) {
              add("BR-CO-17", "ERROR", "BT-117", "USt.-Aufschlüsselung Steuerbetrag weicht ab (BR-CO-17)", `BT-117 (${formatCents(actCents)}) != gerundet BT-116 * BT-119 / 100 (${formatCents(expModes.halfUp)}).`, `Berechnen Sie BT-117 aus BT-116 und BT-119 exakt neu (${formatCents(expModes.halfUp)}).`, formatCents(expModes.halfUp), formatCents(actCents));
              brCo17Fired = true;
            }
            if (vb.category === "S" && !brS09Fired) {
              add("BR-S-09", "ERROR", "BT-117", "USt.-Rechenfehler in Kategorie 'S' (BR-S-09)", `Kategorie 'S': Steuer ${formatCents(actCents)} != ${formatCents(roundToCentsModes(vb.taxableDec).halfUp)} * ${vb.rateRaw}% (${formatCents(expModes.halfUp)}).`, `Korrigieren Sie BT-117 auf exakt ${formatCents(expModes.halfUp)}.`, formatCents(expModes.halfUp), formatCents(actCents));
              brS09Fired = true;
            }
          }
        }
      }

      if (sSubByRate.size && hasSLines && sLinesComplete && sAcComplete) {
        for (const [rateKey, actualBasis] of sSubByRate.entries()) {
          let expectedBasis = ZERO_DEC;
          for (const li of data.lineVatItems) {
            if (li.cat === "S" && li.rateKey === rateKey && li.amt !== null) {
              expectedBasis = addDecimals(expectedBasis, li.amt);
            }
          }
          for (const ac of data.docAllowanceCharges) {
            if (ac.cat === "S" && ac.rateKey === rateKey && ac.amt !== null) {
              expectedBasis = ac.isCharge ? addDecimals(expectedBasis, ac.amt) : subDecimals(expectedBasis, ac.amt);
            }
          }
          const expModes = roundToCentsModes(expectedBasis);
          const actCents = roundToCentsModes(actualBasis).halfUp;
          if (actCents !== expModes.halfUp && actCents !== expModes.halfEven) {
            add("BR-S-08", "ERROR", "BT-116", "USt.-Steuerbasis Kategorie 'S' stimmt nicht (BR-S-08)", `Kategorie 'S' BT-116 (${formatCents(actCents)}) != Summe(BT-131) + BG-21 - BG-20 (${formatCents(expModes.halfUp)}).`, `Berücksichtigen Sie alle BG-20-Nachlässe und BG-21-Zuschläge der Kategorie 'S' in BT-116 (${formatCents(expModes.halfUp)}).`, formatCents(expModes.halfUp), formatCents(actCents));
            break;
          }
        }
      }
      if (taxTot !== null && vatSum !== taxTot) {
        add("BR-CO-14", "ERROR", "BT-110", "Gesamtsteuer stimmt nicht mit BG-23 überein (BR-CO-14)", `BT-110 (${formatCents(taxTot)}) != Summe der Kategorie-Steuern (${formatCents(vatSum)}).`, `Setzen Sie BT-110 auf ${formatCents(vatSum)}.`, formatCents(vatSum), formatCents(taxTot));
      }
    }

    if (taxExcl !== null) {
      const expectedGross = taxExcl + (taxTot ?? 0n);
      if (taxIncl === null) {
        add("BR-14", "ERROR", "BT-112", "Brutto-Gesamtbetrag fehlt", "BT-112 (TaxInclusiveAmount / GrandTotalAmount) ist Pflicht.", `Setzen Sie BT-112 auf ${formatCents(expectedGross)}.`, formatCents(expectedGross));
      } else if (taxIncl !== expectedGross) {
        add("BR-CO-15", "ERROR", "BT-112", "Brutto-Summenfehler (BR-CO-15)", `BT-112 (${formatCents(taxIncl)}) != BT-109 (${formatCents(taxExcl)}) + BT-110 (${formatCents(taxTot ?? 0n)}) = ${formatCents(expectedGross)}.`, `Korrigieren Sie BT-112 auf exakt ${formatCents(expectedGross)}.`, formatCents(expectedGross), formatCents(taxIncl));
      }
    }

    if (taxIncl !== null) {
      const expectedPayable = taxIncl - prepaid + rounding;
      if (payable === null) {
        add("BR-15", "ERROR", "BT-115", "Fälliger Zahlbetrag fehlt", "BT-115 (PayableAmount / DuePayableAmount) ist Pflicht.", `Setzen Sie BT-115 auf ${formatCents(expectedPayable)}.`, formatCents(expectedPayable));
      } else if (payable !== expectedPayable) {
        add("BR-CO-16", "ERROR", "BT-115", "Zahlbetrag-Abweichung (BR-CO-16)", `BT-115 (${formatCents(payable)}) != BT-112 - BT-113 + BT-114 (${formatCents(expectedPayable)}).`, `Korrigieren Sie BT-115 auf exakt ${formatCents(expectedPayable)}.`, formatCents(expectedPayable), formatCents(payable));
      }
    }

    const totals = {
      lineExtensionReported: formatCents(lineExt),
      lineExtensionComputed: formatCents(computedLineSum),
      taxExclusiveReported: formatCents(taxExcl),
      taxTotalReported: formatCents(taxTot),
      taxInclusiveReported: formatCents(taxIncl),
      payableReported: formatCents(payable),
      currency: data.currency || "EUR",
    };
    const summary = {
      invoiceId: data.invoiceNumber || "—",
      issueDate: data.issueDate || "—",
      typeCode: data.typeCode || "—",
      currency: data.currency || "—",
      sellerName: data.sellerName || "—",
      buyerName: data.buyerName || "—",
      buyerReference: data.buyerReference || "—",
      leitwegAuthority: leitwegInfo && leitwegInfo.authority ? leitwegInfo.authority : "",
      customizationId: specId || "—",
    };

    return buildResult(fileLabel, data.syntax, effectiveProfile, totals, summary, findings, elapsed());
  }

  function validateBytes(bytes, { fileLabel = "invoice", profile = "auto" } = {}) {
    const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    const isPdf =
      fileLabel.toLowerCase().endsWith(".pdf") ||
      (arr.length >= 5 && arr[0] === 0x25 && arr[1] === 0x50 && arr[2] === 0x44 && arr[3] === 0x46 && arr[4] === 0x2d);

    if (isPdf) {
      const t0 = typeof performance !== "undefined" && performance.now ? performance.now() : Date.now();
      const extracted = extractXmlFromPdfBytes(arr);
      if (!extracted) {
        const ms = Math.max(0.1, Number(((typeof performance !== "undefined" && performance.now ? performance.now() : Date.now()) - t0).toFixed(1)));
        return buildResult(
          fileLabel,
          "PDF (kein eingebettetes EN-16931-XML)",
          profile,
          {},
          {},
          [
            {
              ruleId: "ZUGFERD-PDF-NO-XML",
              severity: "ERROR",
              bt: "PDF/A-3",
              title: "Kein eingebettetes ZUGFeRD- / Factur-X-XML im PDF gefunden",
              message: "Die PDF-Datei enthält keinen lesbaren CrossIndustryInvoice- oder UBL-XML-Anhang (uncompressed oder FlateDecode).",
              remediation: "Exportieren Sie die Rechnung als ZUGFeRD 2.3 / Factur-X PDF/A-3 (Profil EN16931 oder EXTENDED) mit eingebetteter factur-x.xml.",
              expected: "PDF/A-3 + factur-x.xml",
              actual: "Normales Bild-/Text-PDF ohne XML",
              docsUrl: RULE_DOCS_MAP["ZUGFERD-PDF-NO-XML"],
            },
          ],
          ms
        );
      }
      const res = validateXmlString(extracted, { fileLabel, profile });
      res.syntax = `ZUGFeRD/Factur-X PDF (${res.syntax})`;
      res.extractedXmlChars = extracted.length;
      return res;
    }

    return validateXmlString(bytesToUtf8(arr), { fileLabel, profile });
  }

  function buildSyntheticZugferdPdfBytes(ciiXmlString) {
    const enc = typeof TextEncoder === "function" ? new TextEncoder() : null;
    const xmlBytes = enc ? enc.encode(ciiXmlString) : asciiBytes(ciiXmlString);
    const compressed = inflateLib.deflateStoredZlib(xmlBytes);
    const header = asciiBytes("%PDF-1.7\n1 0 obj\n<< /Type /EmbeddedFile /Subtype /text#2Fxml /Filter /FlateDecode >>\nstream\n");
    const footer = asciiBytes("\nendstream\nendobj\n%%EOF\n");
    const out = new Uint8Array(header.length + compressed.length + footer.length);
    out.set(header, 0);
    out.set(compressed, header.length);
    out.set(footer, header.length + compressed.length);
    return out;
  }

  return {
    VERSION,
    XRECHNUNG_3_0_SPEC_ID,
    parseCents,
    formatCents,
    validateIban,
    validateLeitwegId,
    isValidIsoDate,
    extractXmlFromPdfBytes,
    validateXmlString,
    validateBytes,
    buildSyntheticZugferdPdfBytes,
  };
});
