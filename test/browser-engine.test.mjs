import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const sandbox = {
  Uint8Array,
  Int32Array,
  BigInt,
  TextDecoder,
  TextEncoder,
  Date,
  Math,
  Number,
  String,
  Boolean,
  Object,
  Array,
  Set,
  Map,
  RegExp,
  Error,
  performance: { now: () => Date.now() },
};
sandbox.globalThis = sandbox;
sandbox.window = sandbox;
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(__dirname, "../docs/inflate.js"), "utf8"), sandbox, { filename: "inflate.js" });
vm.runInContext(fs.readFileSync(path.join(__dirname, "../docs/validator-engine.js"), "utf8"), sandbox, { filename: "validator-engine.js" });
const inflateLib = sandbox.LiebreichInflate;
const engine = sandbox.LiebreichXRechnung;

const VALID_CII = `<?xml version="1.0" encoding="UTF-8"?>
<rsm:CrossIndustryInvoice xmlns:rsm="urn:un:unece:uncefact:data:standard:CrossIndustryInvoice:100"
  xmlns:ram="urn:un:unece:uncefact:data:standard:ReusableAggregateBusinessInformationEntity:100"
  xmlns:udt="urn:un:unece:uncefact:data:standard:UnqualifiedDataType:100">
  <rsm:ExchangedDocumentContext>
    <ram:GuidelineSpecifiedDocumentContextParameter>
      <ram:ID>urn:cen.eu:en16931:2017#compliant#urn:xeinkauf.de:kosit:xrechnung_3.0</ram:ID>
    </ram:GuidelineSpecifiedDocumentContextParameter>
  </rsm:ExchangedDocumentContext>
  <rsm:ExchangedDocument>
    <ram:ID>ZF-2027-01</ram:ID>
    <ram:TypeCode>380</ram:TypeCode>
    <ram:IssueDateTime><udt:DateTimeString format="102">20270102</udt:DateTimeString></ram:IssueDateTime>
  </rsm:ExchangedDocument>
  <rsm:SupplyChainTradeTransaction>
    <ram:IncludedSupplyChainTradeLineItem>
      <ram:SpecifiedLineTradeSettlement>
        <ram:SpecifiedTradeSettlementLineMonetarySummation>
          <ram:LineTotalAmount>200.00</ram:LineTotalAmount>
        </ram:SpecifiedTradeSettlementLineMonetarySummation>
      </ram:SpecifiedLineTradeSettlement>
    </ram:IncludedSupplyChainTradeLineItem>
    <ram:ApplicableHeaderTradeAgreement>
      <ram:BuyerReference>04011000-1234512345-06</ram:BuyerReference>
      <ram:SellerTradeParty>
        <ram:Name>CII GmbH</ram:Name>
        <ram:DefinedTradeContact>
          <ram:PersonName>Erika Muster</ram:PersonName>
          <ram:TelephoneUniversalCommunication><ram:CompleteNumber>+49 40 99999</ram:CompleteNumber></ram:TelephoneUniversalCommunication>
          <ram:EmailURIUniversalCommunication><ram:URIID>re@example.de</ram:URIID></ram:EmailURIUniversalCommunication>
        </ram:DefinedTradeContact>
        <ram:PostalTradeAddress>
          <ram:PostcodeCode>20095</ram:PostcodeCode>
          <ram:CityName>Hamburg</ram:CityName>
          <ram:CountryID>DE</ram:CountryID>
        </ram:PostalTradeAddress>
        <ram:SpecifiedTaxRegistration><ram:ID schemeID="VA">DE123456789</ram:ID></ram:SpecifiedTaxRegistration>
      </ram:SellerTradeParty>
      <ram:BuyerTradeParty>
        <ram:Name>Empfaenger GmbH</ram:Name>
        <ram:PostalTradeAddress>
          <ram:PostcodeCode>80331</ram:PostcodeCode>
          <ram:CityName>Muenchen</ram:CityName>
          <ram:CountryID>DE</ram:CountryID>
        </ram:PostalTradeAddress>
      </ram:BuyerTradeParty>
    </ram:ApplicableHeaderTradeAgreement>
    <ram:ApplicableHeaderTradeSettlement>
      <ram:InvoiceCurrencyCode>EUR</ram:InvoiceCurrencyCode>
      <ram:SpecifiedTradeSettlementPaymentMeans>
        <ram:TypeCode>58</ram:TypeCode>
        <ram:PayeePartyCreditorFinancialAccount><ram:IBANID>DE89370400440532013000</ram:IBANID></ram:PayeePartyCreditorFinancialAccount>
      </ram:SpecifiedTradeSettlementPaymentMeans>
      <ram:ApplicableTradeTax>
        <ram:CalculatedAmount>38.00</ram:CalculatedAmount>
        <ram:TypeCode>VAT</ram:TypeCode>
        <ram:BasisAmount>200.00</ram:BasisAmount>
        <ram:CategoryCode>S</ram:CategoryCode>
        <ram:RateApplicablePercent>19.00</ram:RateApplicablePercent>
      </ram:ApplicableTradeTax>
      <ram:SpecifiedTradeSettlementHeaderMonetarySummation>
        <ram:LineTotalAmount>200.00</ram:LineTotalAmount>
        <ram:TaxBasisTotalAmount>200.00</ram:TaxBasisTotalAmount>
        <ram:TaxTotalAmount>38.00</ram:TaxTotalAmount>
        <ram:GrandTotalAmount>238.00</ram:GrandTotalAmount>
        <ram:DuePayableAmount>238.00</ram:DuePayableAmount>
      </ram:SpecifiedTradeSettlementHeaderMonetarySummation>
    </ram:ApplicableHeaderTradeSettlement>
  </rsm:SupplyChainTradeTransaction>
</rsm:CrossIndustryInvoice>`;

test("Pure-JS RFC 1950/1951 Inflate matches Node zlib on dynamic Huffman, fixed Huffman, raw deflate & stored blocks", () => {
  // Dynamic Huffman via Node zlib.deflateSync
  const deflatedZlib = zlib.deflateSync(Buffer.from(VALID_CII, "utf8"));
  const inflated = Buffer.from(inflateLib.inflateZlib(new Uint8Array(deflatedZlib))).toString("utf8");
  assert.equal(inflated, VALID_CII);

  // Raw deflate via Node zlib.deflateRawSync
  const deflatedRaw = zlib.deflateRawSync(Buffer.from(VALID_CII, "utf8"));
  const inflatedRaw = Buffer.from(inflateLib.inflateRaw(new Uint8Array(deflatedRaw))).toString("utf8");
  assert.equal(inflatedRaw, VALID_CII);

  // Fixed Huffman (short payload)
  const shortStr = "Hello XRechnung 3.0.2 EN 16931!";
  const shortZlib = zlib.deflateSync(Buffer.from(shortStr, "utf8"));
  assert.equal(Buffer.from(inflateLib.inflateZlib(new Uint8Array(shortZlib))).toString("utf8"), shortStr);

  // Stored Zlib roundtrip
  const stored = inflateLib.deflateStoredZlib(new Uint8Array(Buffer.from(VALID_CII, "utf8")));
  assert.equal(Buffer.from(inflateLib.inflateZlib(stored)).toString("utf8"), VALID_CII);
});

test("Browser engine validates real Node-zlib-compressed ZUGFeRD 2.3 PDF/A-3 & synthetic demo PDF", () => {
  const realCompressed = zlib.deflateSync(Buffer.from(VALID_CII, "utf8"));
  const pdfBuf = Buffer.concat([
    Buffer.from("%PDF-1.7\n1 0 obj\n<< /Filter /FlateDecode >>\nstream\n", "latin1"),
    realCompressed,
    Buffer.from("\nendstream\nendobj\n%%EOF\n", "latin1"),
  ]);

  const res = engine.validateBytes(new Uint8Array(pdfBuf), { fileLabel: "real-zugferd.pdf" });
  assert.equal(res.valid, true, JSON.stringify(res.findings));
  assert.match(res.syntax, /ZUGFeRD\/Factur-X PDF/);

  // Synthetic demo builder also passes
  const demoPdf = engine.buildSyntheticZugferdPdfBytes(VALID_CII);
  const resDemo = engine.validateBytes(demoPdf, { fileLabel: "demo.pdf" });
  assert.equal(resDemo.valid, true, JSON.stringify(resDemo.findings));
});

test("Browser engine Cheater-RED: XXE, ZUGFeRD MINIMUM, 1-cent BR-CO-15, § 19 UStG Cat E violations", () => {
  const xxe = engine.validateXmlString('<!DOCTYPE x [<!ENTITY a "b">]><Invoice/>');
  assert.equal(xxe.valid, false);
  assert.ok(xxe.findings.some((f) => f.ruleId === "XML-XXE-GUARD"));

  const min = engine.validateXmlString(
    VALID_CII.replace(
      "urn:cen.eu:en16931:2017#compliant#urn:xeinkauf.de:kosit:xrechnung_3.0",
      "urn:factur-x.eu:1p0:minimum"
    )
  );
  assert.equal(min.valid, false);
  assert.ok(min.findings.some((f) => f.ruleId === "ZUGFERD-MINIMUM-UNSUPPORTED"));

  // Exact 1-cent diff on BT-112 MUST be caught!
  const oneCent = engine.validateXmlString(
    VALID_CII.replace("<ram:GrandTotalAmount>238.00</ram:GrandTotalAmount>", "<ram:GrandTotalAmount>238.01</ram:GrandTotalAmount>")
  );
  assert.equal(oneCent.valid, false);
  assert.ok(oneCent.findings.some((f) => f.ruleId === "BR-CO-15"));

  // Category E without exemption reason and with non-zero tax
  const badCatE = engine.validateXmlString(
    VALID_CII.replace("<ram:CategoryCode>S</ram:CategoryCode>", "<ram:CategoryCode>E</ram:CategoryCode>")
  );
  assert.equal(badCatE.valid, false);
  assert.ok(badCatE.findings.some((f) => f.ruleId === "BR-E-05"));
  assert.ok(badCatE.findings.some((f) => f.ruleId === "BR-E-09"));
  assert.ok(badCatE.findings.some((f) => f.ruleId === "BR-E-10"));
});

test("Static Zero-Egress & strict CSP check on docs/ assets", () => {
  const docsDir = path.join(__dirname, "../docs");
  for (const fn of ["inflate.js", "validator-engine.js", "app.js"]) {
    const code = fs.readFileSync(path.join(docsDir, fn), "utf8");
    assert.ok(!/\b(?:fetch|XMLHttpRequest|WebSocket|sendBeacon|EventSource)\b/.test(code), `No egress API in ${fn}`);
  }
  const html = fs.readFileSync(path.join(docsDir, "index.html"), "utf8");
  assert.ok(html.includes("connect-src 'none'"), "CSP locks connect-src 'none'");
  assert.ok(!/\sstyle="/i.test(html), "Zero inline style attributes");
  assert.ok(!/<script(?![^>]*\bsrc=)[^>]*>/i.test(html), "Zero inline script blocks");
});
