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

function buildUblReproducer({
  lineExt,
  allowanceTotal = null,
  taxExcl,
  taxable,
  taxAmt,
  taxIncl,
  headerAllowances = [],
  lines,
}) {
  const acXml = headerAllowances
    .map(
      (amt) => `  <cac:AllowanceCharge>
    <cbc:ChargeIndicator>false</cbc:ChargeIndicator>
    <cbc:Amount currencyID="EUR">${amt}</cbc:Amount>
    <cac:TaxCategory><cbc:ID>S</cbc:ID><cbc:Percent>19</cbc:Percent><cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme></cac:TaxCategory>
  </cac:AllowanceCharge>`
    )
    .join("\n");
  const linesXml = lines
    .map(
      ([id, qty, net, price]) => `  <cac:InvoiceLine>
    <cbc:ID>${id}</cbc:ID>
    <cbc:InvoicedQuantity unitCode="H87">${qty}</cbc:InvoicedQuantity>
    <cbc:LineExtensionAmount currencyID="EUR">${net}</cbc:LineExtensionAmount>
    <cac:Item><cbc:Name>Musterartikel ${id}</cbc:Name><cac:ClassifiedTaxCategory><cbc:ID>S</cbc:ID><cbc:Percent>19</cbc:Percent><cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme></cac:ClassifiedTaxCategory></cac:Item>
    <cac:Price><cbc:PriceAmount currencyID="EUR">${price}</cbc:PriceAmount></cac:Price>
  </cac:InvoiceLine>`
    )
    .join("\n");
  const allowTag = allowanceTotal !== null ? `\n    <cbc:AllowanceTotalAmount currencyID="EUR">${allowanceTotal}</cbc:AllowanceTotalAmount>` : "";
  return `<?xml version="1.0" encoding="UTF-8"?>
<ubl:Invoice xmlns:ubl="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2"
  xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2"
  xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2">
  <cbc:CustomizationID>urn:cen.eu:en16931:2017#compliant#urn:xeinkauf.de:kosit:xrechnung_3.0</cbc:CustomizationID>
  <cbc:ID>SYN-REPRO-001</cbc:ID>
  <cbc:IssueDate>2026-12-26</cbc:IssueDate>
  <cbc:InvoiceTypeCode>380</cbc:InvoiceTypeCode>
  <cbc:DocumentCurrencyCode>EUR</cbc:DocumentCurrencyCode>
  <cbc:BuyerReference>991-12345-73</cbc:BuyerReference>
  <cac:AccountingSupplierParty><cac:Party>
    <cac:PostalAddress><cbc:CityName>Berlin</cbc:CityName><cbc:PostalZone>10115</cbc:PostalZone><cac:Country><cbc:IdentificationCode>DE</cbc:IdentificationCode></cac:Country></cac:PostalAddress>
    <cac:PartyTaxScheme><cbc:CompanyID>DE999999999</cbc:CompanyID><cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme></cac:PartyTaxScheme>
    <cac:PartyLegalEntity><cbc:RegistrationName>Muster Lieferant GmbH</cbc:RegistrationName></cac:PartyLegalEntity>
    <cac:Contact><cbc:Name>Buchhaltung</cbc:Name><cbc:Telephone>+49 30 000000</cbc:Telephone><cbc:ElectronicMail>billing@example.de</cbc:ElectronicMail></cac:Contact>
  </cac:Party></cac:AccountingSupplierParty>
  <cac:AccountingCustomerParty><cac:Party>
    <cac:PostalAddress><cbc:CityName>Hamburg</cbc:CityName><cbc:PostalZone>20095</cbc:PostalZone><cac:Country><cbc:IdentificationCode>DE</cbc:IdentificationCode></cac:Country></cac:PostalAddress>
    <cac:PartyLegalEntity><cbc:RegistrationName>Muster Kunde GmbH</cbc:RegistrationName></cac:PartyLegalEntity>
  </cac:Party></cac:AccountingCustomerParty>
  <cac:PaymentMeans><cbc:PaymentMeansCode>58</cbc:PaymentMeansCode><cac:PayeeFinancialAccount><cbc:ID>DE89370400440532013000</cbc:ID></cac:PayeeFinancialAccount></cac:PaymentMeans>
${acXml}
  <cac:TaxTotal>
    <cbc:TaxAmount currencyID="EUR">${taxAmt}</cbc:TaxAmount>
    <cac:TaxSubtotal>
      <cbc:TaxableAmount currencyID="EUR">${taxable}</cbc:TaxableAmount>
      <cbc:TaxAmount currencyID="EUR">${taxAmt}</cbc:TaxAmount>
      <cac:TaxCategory><cbc:ID>S</cbc:ID><cbc:Percent>19</cbc:Percent><cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme></cac:TaxCategory>
    </cac:TaxSubtotal>
  </cac:TaxTotal>
  <cac:LegalMonetaryTotal>
    <cbc:LineExtensionAmount currencyID="EUR">${lineExt}</cbc:LineExtensionAmount>
    <cbc:TaxExclusiveAmount currencyID="EUR">${taxExcl}</cbc:TaxExclusiveAmount>
    <cbc:TaxInclusiveAmount currencyID="EUR">${taxIncl}</cbc:TaxInclusiveAmount>${allowTag}
    <cbc:PayableAmount currencyID="EUR">${taxIncl}</cbc:PayableAmount>
  </cac:LegalMonetaryTotal>
${linesXml}
</ubl:Invoice>`;
}

test("Browser engine exact 0-cent BR-CO-10, BR-S-08, BR-CO-17 & BR-S-09 reproducer parity", () => {
  const negLines = [
    ["1", "1", "6.68", "6.68"],
    ["2", "1", "13.36", "13.36"],
    ["3", "1", "24.79", "24.79"],
    ["4", "-1", "-4.49", "4.49"],
    ["5", "-1", "-0.81", "0.81"],
  ];
  const posLines = [
    ["1", "1", "6.68", "6.68"],
    ["2", "1", "13.36", "13.36"],
    ["3", "1", "24.79", "24.79"],
  ];

  // BR-CO-10 failing: 1-cent mismatch on BT-106 and Category 'S' BT-116 (39.54 vs 39.53)
  const brco10Fail = engine.validateXmlString(
    buildUblReproducer({ lineExt: "39.54", taxExcl: "39.54", taxable: "39.54", taxAmt: "7.51", taxIncl: "47.05", lines: negLines })
  );
  const brco10FailRules = new Set(brco10Fail.findings.map((f) => f.ruleId));
  assert.equal(brco10Fail.valid, false);
  assert.ok(brco10FailRules.has("BR-CO-10"), `Expected BR-CO-10, got ${[...brco10FailRules]}`);
  assert.ok(brco10FailRules.has("BR-S-08"), `Expected exact 1-cent BR-S-08, got ${[...brco10FailRules]}`);
  assert.equal(
    brco10Fail.findings.find((f) => f.ruleId === "BR-S-08").docsUrl,
    "https://liebreichsoftware.com/tools/de/xrechnung-fehler/br-s-08/"
  );

  // BR-CO-10 corrected (header allowances BG-20) -> 0 errors
  const brco10FixA = engine.validateXmlString(
    buildUblReproducer({
      lineExt: "44.83",
      allowanceTotal: "5.30",
      taxExcl: "39.53",
      taxable: "39.53",
      taxAmt: "7.51",
      taxIncl: "47.04",
      headerAllowances: ["4.49", "0.81"],
      lines: posLines,
    })
  );
  assert.equal(brco10FixA.valid, true, JSON.stringify(brco10FixA.findings));

  // BR-CO-10 corrected (negative quantity lines) -> 0 errors
  const brco10FixB = engine.validateXmlString(
    buildUblReproducer({ lineExt: "39.53", taxExcl: "39.53", taxable: "39.53", taxAmt: "7.51", taxIncl: "47.04", lines: negLines })
  );
  assert.equal(brco10FixB.valid, true, JSON.stringify(brco10FixB.findings));

  // BR-S-08 failing: BT-116 ignores BG-20 allowances (44.83 vs 39.53) -> BR-S-08, BR-CO-17 & BR-S-09
  const brs08Fail = engine.validateXmlString(
    buildUblReproducer({
      lineExt: "44.83",
      allowanceTotal: "5.30",
      taxExcl: "39.53",
      taxable: "44.83",
      taxAmt: "7.51",
      taxIncl: "47.04",
      headerAllowances: ["4.49", "0.81"],
      lines: posLines,
    })
  );
  const brs08FailRules = new Set(brs08Fail.findings.map((f) => f.ruleId));
  assert.equal(brs08Fail.valid, false);
  assert.ok(brs08FailRules.has("BR-S-08"), `Expected BR-S-08, got ${[...brs08FailRules]}`);
  assert.ok(brs08FailRules.has("BR-CO-17"), `Expected BR-CO-17, got ${[...brs08FailRules]}`);
  assert.ok(brs08FailRules.has("BR-S-09"), `Expected BR-S-09, got ${[...brs08FailRules]}`);
  assert.equal(
    brs08Fail.findings.find((f) => f.ruleId === "BR-CO-17").docsUrl,
    "https://liebreichsoftware.com/tools/de/xrechnung-fehler/br-co-17/"
  );

  // Exact 1-cent BR-S-09 / BR-CO-17 drift (7.52 vs expected 7.51) MUST fail!
  const oneCentVat = engine.validateXmlString(
    buildUblReproducer({
      lineExt: "44.83",
      allowanceTotal: "5.30",
      taxExcl: "39.53",
      taxable: "39.53",
      taxAmt: "7.52",
      taxIncl: "47.05",
      headerAllowances: ["4.49", "0.81"],
      lines: posLines,
    })
  );
  const oneCentVatRules = new Set(oneCentVat.findings.map((f) => f.ruleId));
  assert.equal(oneCentVat.valid, false);
  assert.ok(oneCentVatRules.has("BR-CO-17"), `Expected 1-cent BR-CO-17, got ${[...oneCentVatRules]}`);
  assert.ok(oneCentVatRules.has("BR-S-09"), `Expected 1-cent BR-S-09, got ${[...oneCentVatRules]}`);
});
