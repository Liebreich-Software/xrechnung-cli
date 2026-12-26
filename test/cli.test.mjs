import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import {
  parseCentsBigInt,
  validateIban,
  validateLeitwegId,
  validateXmlBuffer,
  validateFile,
  resolveRuleDocUrl,
  FIX_PACK_HINT_DE,
  FIX_PACK_HINT_EN,
  toSarif,
  toJunitXml,
  runCli,
} from "../bin/xrechnung-cli.mjs";

const VALID_UBL = `<?xml version="1.0" encoding="UTF-8"?>
<ubl:Invoice xmlns:ubl="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2"
  xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2"
  xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2">
  <cbc:CustomizationID>urn:cen.eu:en16931:2017#compliant#urn:xeinkauf.de:kosit:xrechnung_3.0</cbc:CustomizationID>
  <cbc:ID>RE-2027-0001</cbc:ID>
  <cbc:IssueDate>2027-01-02</cbc:IssueDate>
  <cbc:InvoiceTypeCode>380</cbc:InvoiceTypeCode>
  <cbc:DocumentCurrencyCode>EUR</cbc:DocumentCurrencyCode>
  <cbc:BuyerReference>04011000-1234512345-06</cbc:BuyerReference>
  <cac:AccountingSupplierParty>
    <cac:Party>
      <cac:PostalAddress><cac:Country><cbc:IdentificationCode>DE</cbc:IdentificationCode></cac:Country></cac:PostalAddress>
      <cac:PartyTaxScheme><cbc:CompanyID>DE123456789</cbc:CompanyID></cac:PartyTaxScheme>
      <cac:PartyLegalEntity><cbc:RegistrationName>Muster GmbH</cbc:RegistrationName></cac:PartyLegalEntity>
      <cac:Contact>
        <cbc:Name>Max Mustermann</cbc:Name>
        <cbc:Telephone>+49 30 123456</cbc:Telephone>
        <cbc:ElectronicMail>billing@example.de</cbc:ElectronicMail>
      </cac:Contact>
    </cac:Party>
  </cac:AccountingSupplierParty>
  <cac:AccountingCustomerParty>
    <cac:Party>
      <cac:PostalAddress><cac:Country><cbc:IdentificationCode>DE</cbc:IdentificationCode></cac:Country></cac:PostalAddress>
      <cac:PartyLegalEntity><cbc:RegistrationName>Kunde AG</cbc:RegistrationName></cac:PartyLegalEntity>
    </cac:Party>
  </cac:AccountingCustomerParty>
  <cac:PaymentMeans>
    <cbc:PaymentMeansCode>58</cbc:PaymentMeansCode>
    <cac:PayeeFinancialAccount><cbc:ID>DE89370400440532013000</cbc:ID></cac:PayeeFinancialAccount>
  </cac:PaymentMeans>
  <cac:TaxTotal><cbc:TaxAmount currencyID="EUR">19.00</cbc:TaxAmount></cac:TaxTotal>
  <cac:LegalMonetaryTotal>
    <cbc:LineExtensionAmount currencyID="EUR">100.00</cbc:LineExtensionAmount>
    <cbc:TaxExclusiveAmount currencyID="EUR">100.00</cbc:TaxExclusiveAmount>
    <cbc:TaxInclusiveAmount currencyID="EUR">119.00</cbc:TaxInclusiveAmount>
    <cbc:PayableAmount currencyID="EUR">119.00</cbc:PayableAmount>
  </cac:LegalMonetaryTotal>
  <cac:InvoiceLine>
    <cbc:ID>1</cbc:ID>
    <cbc:LineExtensionAmount currencyID="EUR">100.00</cbc:LineExtensionAmount>
  </cac:InvoiceLine>
</ubl:Invoice>`;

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
    <ram:ID>CII-2027-01</ram:ID>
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
        <ram:PostalTradeAddress><ram:CountryID>DE</ram:CountryID></ram:PostalTradeAddress>
        <ram:SpecifiedTaxRegistration><ram:ID schemeID="VA">DE123456789</ram:ID></ram:SpecifiedTaxRegistration>
      </ram:SellerTradeParty>
      <ram:BuyerTradeParty>
        <ram:Name>Empfaenger GmbH</ram:Name>
        <ram:PostalTradeAddress><ram:CountryID>DE</ram:CountryID></ram:PostalTradeAddress>
      </ram:BuyerTradeParty>
    </ram:ApplicableHeaderTradeAgreement>
    <ram:ApplicableHeaderTradeSettlement>
      <ram:InvoiceCurrencyCode>EUR</ram:InvoiceCurrencyCode>
      <ram:SpecifiedTradeSettlementPaymentMeans>
        <ram:TypeCode>58</ram:TypeCode>
        <ram:PayeePartyCreditorFinancialAccount><ram:IBANID>DE89370400440532013000</ram:IBANID></ram:PayeePartyCreditorFinancialAccount>
      </ram:SpecifiedTradeSettlementPaymentMeans>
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

test("BigInt cent parsing has zero float drift", () => {
  assert.equal(parseCentsBigInt("19.99"), 1999n);
  assert.equal(parseCentsBigInt("1000000000000.01"), 100000000000001n);
  assert.equal(parseCentsBigInt("-12,345"), -1235n);
});

test("IBAN and Leitweg-ID Mod-97 checks catch bad check digits", () => {
  assert.equal(validateIban("DE89370400440532013000"), true);
  assert.equal(validateIban("DE00370400440532013000"), false);
  assert.equal(validateLeitwegId("04011000-1234512345-06").valid, true);
  assert.equal(validateLeitwegId("04011000-1234512345-99").valid, false);
});

test("Valid UBL 2.1 and CII XRechnung 3.0.2 invoices pass cleanly", () => {
  const ubl = validateXmlBuffer(Buffer.from(VALID_UBL));
  assert.equal(ubl.valid, true, JSON.stringify(ubl.findings));
  assert.equal(ubl.errors, 0);
  const cii = validateXmlBuffer(Buffer.from(VALID_CII));
  assert.equal(cii.valid, true, JSON.stringify(cii.findings));
  assert.equal(cii.errors, 0);
});

test("Cheater-RED: XXE, math mismatch, bad IBAN, bad Leitweg-ID & PartyLegalEntity VAT spoof caught", () => {
  const xxe = validateXmlBuffer(Buffer.from('<!DOCTYPE foo [<!ENTITY xxe SYSTEM "file:///etc/passwd">]><Invoice/>'));
  assert.equal(xxe.valid, false);
  assert.ok(xxe.findings.some((f) => f.rule_id === "XML-XXE-GUARD"));

  // Spoof CompanyID inside PartyLegalEntity while omitting PartyTaxScheme
  const broken = VALID_UBL
    .replace("<cac:PartyTaxScheme><cbc:CompanyID>DE123456789</cbc:CompanyID></cac:PartyTaxScheme>", "")
    .replace("<cbc:RegistrationName>Muster GmbH</cbc:RegistrationName>", "<cbc:RegistrationName>Muster GmbH</cbc:RegistrationName><cbc:CompanyID>HRB 1234</cbc:CompanyID>")
    .replace("04011000-1234512345-06", "04011000-1234512345-99")
    .replace("DE89370400440532013000", "DE00370400440532013000")
    .replace(">119.00</cbc:TaxInclusiveAmount>", ">120.00</cbc:TaxInclusiveAmount>");
  const res = validateXmlBuffer(Buffer.from(broken));
  const ids = new Set(res.findings.map((f) => f.rule_id));
  assert.equal(res.valid, false);
  assert.ok(ids.has("BR-DE-16"), "PartyLegalEntity CompanyID must NOT satisfy BR-DE-16");
  assert.ok(ids.has("BR-DE-15-CHECKSUM"));
  assert.ok(ids.has("IBAN-MOD97"));
  assert.ok(ids.has("BR-CO-15"));
});

test("ZUGFeRD FlateDecode hybrid PDF, SARIF 2.1.0, JUnit XML & recursive dir CLI exit codes", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "xrcli-"));
  const sub = path.join(tmp, "batch");
  fs.mkdirSync(sub);
  const xmlPath = path.join(sub, "ok.xml");
  fs.writeFileSync(xmlPath, VALID_UBL);

  // Synthetic PDF containing compressed CII invoice stream
  const deflated = zlib.deflateSync(Buffer.from(VALID_CII));
  const pdfBuf = Buffer.concat([
    Buffer.from("%PDF-1.7\n1 0 obj\n<< /Filter /FlateDecode >>\nstream\n", "latin1"),
    deflated,
    Buffer.from("\nendstream\nendobj\n%%EOF\n", "latin1"),
  ]);
  const pdfPath = path.join(sub, "zugferd.pdf");
  fs.writeFileSync(pdfPath, pdfBuf);

  const pdfRes = validateFile(pdfPath);
  assert.equal(pdfRes.valid, true, JSON.stringify(pdfRes.findings));
  assert.match(pdfRes.syntax, /ZUGFeRD\/Factur-X PDF/);

  // CLI exit 0 on valid directory
  assert.equal(runCli(["-r", "--format", "json", tmp]), 0);

  // Add broken invoice -> exit 1 + SARIF + JUnit non-empty failure
  const badPath = path.join(sub, "bad.xml");
  fs.writeFileSync(badPath, VALID_UBL.replace("04011000-1234512345-06", ""));
  assert.equal(runCli(["-r", "--format", "sarif", tmp]), 1);

  const badRes = validateFile(badPath);
  const sarif = toSarif([badRes]);
  assert.equal(sarif.version, "2.1.0");
  assert.ok(sarif.runs[0].results.some((r) => r.ruleId === "BR-DE-15"));
  const brDe15Rule = sarif.runs[0].tool.driver.rules.find((r) => r.id === "BR-DE-15");
  assert.equal(brDe15Rule.helpUri, "https://liebreichsoftware.com/tools/de/xrechnung-fehler/br-de-15-leitweg-id/");

  const junit = toJunitXml([pdfRes, badRes]);
  assert.match(junit, /tests="2" failures="1"/);
  assert.match(junit, /BR-DE-15/);
  assert.match(junit, /br-de-15-leitweg-id/);

  fs.rmSync(tmp, { recursive: true, force: true });
});

test("Cheater-RED: contextual error-code URL mapping covers all 8 live error routes + compliance", () => {
  assert.equal(resolveRuleDocUrl("BR-CO-10"), "https://liebreichsoftware.com/tools/de/xrechnung-fehler/br-co-10-summenfehler/");
  assert.equal(resolveRuleDocUrl("BR-CO-15"), "https://liebreichsoftware.com/tools/de/xrechnung-fehler/br-co-10-summenfehler/");
  assert.equal(resolveRuleDocUrl("BR-DE-1"), "https://liebreichsoftware.com/tools/de/xrechnung-fehler/br-de-1-zahlungsbedingungen/");
  assert.equal(resolveRuleDocUrl("IBAN-MOD97"), "https://liebreichsoftware.com/tools/de/xrechnung-fehler/br-de-1-zahlungsbedingungen/");
  assert.equal(resolveRuleDocUrl("BR-DE-2"), "https://liebreichsoftware.com/tools/de/xrechnung-fehler/br-de-2-verkaeufer-kontakt/");
  assert.equal(resolveRuleDocUrl("BR-DE-15"), "https://liebreichsoftware.com/tools/de/xrechnung-fehler/br-de-15-leitweg-id/");
  assert.equal(resolveRuleDocUrl("BR-DE-15-CHECKSUM"), "https://liebreichsoftware.com/tools/de/xrechnung-fehler/br-de-15-leitweg-id/");
  assert.equal(resolveRuleDocUrl("ZUGFERD-PDF-NO-XML"), "https://liebreichsoftware.com/tools/de/xrechnung-fehler/zugferd-pdfa3-fehler/");
  assert.equal(resolveRuleDocUrl("PDF/A-3"), "https://liebreichsoftware.com/tools/de/xrechnung-fehler/zugferd-pdfa3-fehler/");
  assert.equal(resolveRuleDocUrl("DATEV"), "https://liebreichsoftware.com/tools/de/xrechnung-fehler/datev-lexware-sevdesk-abgelehnt/");
  assert.equal(resolveRuleDocUrl("UNKNOWN", "Lexware abgelehnt"), "https://liebreichsoftware.com/tools/de/xrechnung-fehler/datev-lexware-sevdesk-abgelehnt/");
  assert.equal(resolveRuleDocUrl("UNKNOWN", "sevDesk import"), "https://liebreichsoftware.com/tools/de/xrechnung-fehler/datev-lexware-sevdesk-abgelehnt/");
  assert.equal(resolveRuleDocUrl("PFLICHT-2027"), "https://liebreichsoftware.com/tools/de/xrechnung-fehler/pflicht-2027-800000-euro-check/");
  assert.equal(resolveRuleDocUrl("BR-DE-17"), "https://liebreichsoftware.com/tools/de/xrechnung-fehler/");
  assert.notEqual(resolveRuleDocUrl("BR-DE-15"), resolveRuleDocUrl("BR-DE-1"));

  for (const hint of [FIX_PACK_HINT_DE, FIX_PACK_HINT_EN]) {
    assert.match(hint, /xrechnung-zugferd-pruefen\/#kosit-bridge-title/);
  assert.match(hint, /#diagnose-ohne-rechnung/);
  assert.ok(!hint.includes("#kosit-pro-panel"));
    assert.match(hint, /\/de\/e-rechnung-48h-fix\//);
    assert.match(hint, /§ 19 UStG/);
    assert.ok(!/offiziell\w*\s+kosit|official\s+kosit|zzgl|\bnetto\b/i.test(hint));
  }
});
