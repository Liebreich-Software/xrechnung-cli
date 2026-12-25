(() => {
  "use strict";

  const engine = window.LiebreichXRechnung;
  if (!engine) return;

  const RESCUE_URL =
    "https://liebreichsoftware.com/de/fixpaket-48h.html?paket=erechnung-fix-390&src=ghpages-validator";

  const DEMO_VALID_UBL = `<?xml version="1.0" encoding="UTF-8"?>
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
      <cac:PostalAddress>
        <cbc:CityName>Berlin</cbc:CityName>
        <cbc:PostalZone>10115</cbc:PostalZone>
        <cac:Country><cbc:IdentificationCode>DE</cbc:IdentificationCode></cac:Country>
      </cac:PostalAddress>
      <cac:PartyTaxScheme>
        <cbc:CompanyID>DE123456789</cbc:CompanyID>
        <cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme>
      </cac:PartyTaxScheme>
      <cac:PartyLegalEntity><cbc:RegistrationName>Muster GmbH</cbc:RegistrationName></cac:PartyLegalEntity>
      <cac:Contact>
        <cbc:Name>Max Mustermann</cbc:Name>
        <cbc:Telephone>+49 30 1234567</cbc:Telephone>
        <cbc:ElectronicMail>billing@example.de</cbc:ElectronicMail>
      </cac:Contact>
    </cac:Party>
  </cac:AccountingSupplierParty>
  <cac:AccountingCustomerParty>
    <cac:Party>
      <cac:PostalAddress>
        <cbc:CityName>Bremen</cbc:CityName>
        <cbc:PostalZone>28195</cbc:PostalZone>
        <cac:Country><cbc:IdentificationCode>DE</cbc:IdentificationCode></cac:Country>
      </cac:PostalAddress>
      <cac:PartyLegalEntity><cbc:RegistrationName>Freie Hansestadt Bremen</cbc:RegistrationName></cac:PartyLegalEntity>
    </cac:Party>
  </cac:AccountingCustomerParty>
  <cac:PaymentMeans>
    <cbc:PaymentMeansCode>58</cbc:PaymentMeansCode>
    <cac:PayeeFinancialAccount><cbc:ID>DE89370400440532013000</cbc:ID></cac:PayeeFinancialAccount>
  </cac:PaymentMeans>
  <cac:TaxTotal>
    <cbc:TaxAmount currencyID="EUR">190.00</cbc:TaxAmount>
    <cac:TaxSubtotal>
      <cbc:TaxableAmount currencyID="EUR">1000.00</cbc:TaxableAmount>
      <cbc:TaxAmount currencyID="EUR">190.00</cbc:TaxAmount>
      <cac:TaxCategory>
        <cbc:ID>S</cbc:ID>
        <cbc:Percent>19.00</cbc:Percent>
        <cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme>
      </cac:TaxCategory>
    </cac:TaxSubtotal>
  </cac:TaxTotal>
  <cac:LegalMonetaryTotal>
    <cbc:LineExtensionAmount currencyID="EUR">1000.00</cbc:LineExtensionAmount>
    <cbc:TaxExclusiveAmount currencyID="EUR">1000.00</cbc:TaxExclusiveAmount>
    <cbc:TaxInclusiveAmount currencyID="EUR">1190.00</cbc:TaxInclusiveAmount>
    <cbc:PayableAmount currencyID="EUR">1190.00</cbc:PayableAmount>
  </cac:LegalMonetaryTotal>
  <cac:InvoiceLine>
    <cbc:ID>1</cbc:ID>
    <cbc:LineExtensionAmount currencyID="EUR">1000.00</cbc:LineExtensionAmount>
  </cac:InvoiceLine>
</ubl:Invoice>`;

  const DEMO_USTG19_XML = `<?xml version="1.0" encoding="UTF-8"?>
<ubl:Invoice xmlns:ubl="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2"
             xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2"
             xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2">
  <cbc:CustomizationID>urn:cen.eu:en16931:2017#compliant#urn:xeinkauf.de:kosit:xrechnung_3.0</cbc:CustomizationID>
  <cbc:ID>KU-2027-001</cbc:ID>
  <cbc:IssueDate>2027-01-05</cbc:IssueDate>
  <cbc:InvoiceTypeCode>380</cbc:InvoiceTypeCode>
  <cbc:DocumentCurrencyCode>EUR</cbc:DocumentCurrencyCode>
  <cbc:BuyerReference>PO-2027-4711</cbc:BuyerReference>
  <cac:AccountingSupplierParty>
    <cac:Party>
      <cac:PostalAddress>
        <cbc:CityName>Ochtrup</cbc:CityName>
        <cbc:PostalZone>48607</cbc:PostalZone>
        <cac:Country><cbc:IdentificationCode>DE</cbc:IdentificationCode></cac:Country>
      </cac:PostalAddress>
      <cac:PartyTaxScheme>
        <cbc:CompanyID>DE999999999</cbc:CompanyID>
        <cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme>
      </cac:PartyTaxScheme>
      <cac:PartyLegalEntity><cbc:RegistrationName>Beispiel Beratung</cbc:RegistrationName></cac:PartyLegalEntity>
      <cac:Contact>
        <cbc:Name>Anna Beispiel</cbc:Name>
        <cbc:Telephone>+49 2553 12345</cbc:Telephone>
        <cbc:ElectronicMail>billing@example.de</cbc:ElectronicMail>
      </cac:Contact>
    </cac:Party>
  </cac:AccountingSupplierParty>
  <cac:AccountingCustomerParty>
    <cac:Party>
      <cac:PostalAddress>
        <cbc:CityName>Münster</cbc:CityName>
        <cbc:PostalZone>48143</cbc:PostalZone>
        <cac:Country><cbc:IdentificationCode>DE</cbc:IdentificationCode></cac:Country>
      </cac:PostalAddress>
      <cac:PartyLegalEntity><cbc:RegistrationName>Kunde GmbH</cbc:RegistrationName></cac:PartyLegalEntity>
    </cac:Party>
  </cac:AccountingCustomerParty>
  <cac:PaymentMeans>
    <cbc:PaymentMeansCode>58</cbc:PaymentMeansCode>
    <cac:PayeeFinancialAccount><cbc:ID>DE89370400440532013000</cbc:ID></cac:PayeeFinancialAccount>
  </cac:PaymentMeans>
  <cac:TaxTotal>
    <cbc:TaxAmount currencyID="EUR">0.00</cbc:TaxAmount>
    <cac:TaxSubtotal>
      <cbc:TaxableAmount currencyID="EUR">390.00</cbc:TaxableAmount>
      <cbc:TaxAmount currencyID="EUR">0.00</cbc:TaxAmount>
      <cac:TaxCategory>
        <cbc:ID>E</cbc:ID>
        <cbc:Percent>0.00</cbc:Percent>
        <cbc:TaxExemptionReason>Kein Ausweis von Umsatzsteuer, da Kleinunternehmer gemäß § 19 UStG.</cbc:TaxExemptionReason>
        <cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme>
      </cac:TaxCategory>
    </cac:TaxSubtotal>
  </cac:TaxTotal>
  <cac:LegalMonetaryTotal>
    <cbc:LineExtensionAmount currencyID="EUR">390.00</cbc:LineExtensionAmount>
    <cbc:TaxExclusiveAmount currencyID="EUR">390.00</cbc:TaxExclusiveAmount>
    <cbc:TaxInclusiveAmount currencyID="EUR">390.00</cbc:TaxInclusiveAmount>
    <cbc:PayableAmount currencyID="EUR">390.00</cbc:PayableAmount>
  </cac:LegalMonetaryTotal>
  <cac:InvoiceLine>
    <cbc:ID>1</cbc:ID>
    <cbc:LineExtensionAmount currencyID="EUR">390.00</cbc:LineExtensionAmount>
  </cac:InvoiceLine>
</ubl:Invoice>`;

  const DEMO_BROKEN_UBL = DEMO_VALID_UBL
    .replace("04011000-1234512345-06", "04011000-1234512345-99")
    .replace(
      `<cac:PartyTaxScheme>\n        <cbc:CompanyID>DE123456789</cbc:CompanyID>\n        <cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme>\n      </cac:PartyTaxScheme>`,
      ""
    )
    .replace("DE89370400440532013000", "DE00370400440532013000")
    .replace(
      '<cbc:TaxInclusiveAmount currencyID="EUR">1190.00</cbc:TaxInclusiveAmount>',
      '<cbc:TaxInclusiveAmount currencyID="EUR">1190.01</cbc:TaxInclusiveAmount>'
    );

  const DEMO_CII_ZUGFERD = `<?xml version="1.0" encoding="UTF-8"?>
<rsm:CrossIndustryInvoice xmlns:rsm="urn:un:unece:uncefact:data:standard:CrossIndustryInvoice:100"
  xmlns:ram="urn:un:unece:uncefact:data:standard:ReusableAggregateBusinessInformationEntity:100"
  xmlns:udt="urn:un:unece:uncefact:data:standard:UnqualifiedDataType:100">
  <rsm:ExchangedDocumentContext>
    <ram:GuidelineSpecifiedDocumentContextParameter>
      <ram:ID>urn:cen.eu:en16931:2017#compliant#urn:xeinkauf.de:kosit:xrechnung_3.0</ram:ID>
    </ram:GuidelineSpecifiedDocumentContextParameter>
  </rsm:ExchangedDocumentContext>
  <rsm:ExchangedDocument>
    <ram:ID>ZF-2027-042</ram:ID>
    <ram:TypeCode>380</ram:TypeCode>
    <ram:IssueDateTime><udt:DateTimeString format="102">20270108</udt:DateTimeString></ram:IssueDateTime>
  </rsm:ExchangedDocument>
  <rsm:SupplyChainTradeTransaction>
    <ram:IncludedSupplyChainTradeLineItem>
      <ram:SpecifiedLineTradeSettlement>
        <ram:SpecifiedTradeSettlementLineMonetarySummation>
          <ram:LineTotalAmount>500.00</ram:LineTotalAmount>
        </ram:SpecifiedTradeSettlementLineMonetarySummation>
      </ram:SpecifiedLineTradeSettlement>
    </ram:IncludedSupplyChainTradeLineItem>
    <ram:ApplicableHeaderTradeAgreement>
      <ram:BuyerReference>991-12345-73</ram:BuyerReference>
      <ram:SellerTradeParty>
        <ram:Name>Shopware ERP Beispiel GmbH</ram:Name>
        <ram:DefinedTradeContact>
          <ram:PersonName>Erika Muster</ram:PersonName>
          <ram:TelephoneUniversalCommunication><ram:CompleteNumber>+49 40 999990</ram:CompleteNumber></ram:TelephoneUniversalCommunication>
          <ram:EmailURIUniversalCommunication><ram:URIID>buchhaltung@example.de</ram:URIID></ram:EmailURIUniversalCommunication>
        </ram:DefinedTradeContact>
        <ram:PostalTradeAddress>
          <ram:PostcodeCode>20095</ram:PostcodeCode>
          <ram:CityName>Hamburg</ram:CityName>
          <ram:CountryID>DE</ram:CountryID>
        </ram:PostalTradeAddress>
        <ram:SpecifiedTaxRegistration><ram:ID schemeID="VA">DE123456789</ram:ID></ram:SpecifiedTaxRegistration>
      </ram:SellerTradeParty>
      <ram:BuyerTradeParty>
        <ram:Name>Empfänger AG</ram:Name>
        <ram:PostalTradeAddress>
          <ram:PostcodeCode>80331</ram:PostcodeCode>
          <ram:CityName>München</ram:CityName>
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
        <ram:CalculatedAmount>95.00</ram:CalculatedAmount>
        <ram:TypeCode>VAT</ram:TypeCode>
        <ram:BasisAmount>500.00</ram:BasisAmount>
        <ram:CategoryCode>S</ram:CategoryCode>
        <ram:RateApplicablePercent>19.00</ram:RateApplicablePercent>
      </ram:ApplicableTradeTax>
      <ram:SpecifiedTradeSettlementHeaderMonetarySummation>
        <ram:LineTotalAmount>500.00</ram:LineTotalAmount>
        <ram:TaxBasisTotalAmount>500.00</ram:TaxBasisTotalAmount>
        <ram:TaxTotalAmount>95.00</ram:TaxTotalAmount>
        <ram:GrandTotalAmount>595.00</ram:GrandTotalAmount>
        <ram:DuePayableAmount>595.00</ram:DuePayableAmount>
      </ram:SpecifiedTradeSettlementHeaderMonetarySummation>
    </ram:ApplicableHeaderTradeSettlement>
  </rsm:SupplyChainTradeTransaction>
</rsm:CrossIndustryInvoice>`;

  const DEMO_MINIMUM_CII = DEMO_CII_ZUGFERD.replace(
    "urn:cen.eu:en16931:2017#compliant#urn:xeinkauf.de:kosit:xrechnung_3.0",
    "urn:factur-x.eu:1p0:minimum"
  );

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function sanitizeKanzlei(raw) {
    return String(raw || "")
      .replace(/[\r\n\t]+/g, " ")
      .replace(/[<>]/g, "")
      .trim()
      .slice(0, 80);
  }

  let activeKanzlei = "";
  let lastResult = null;

  function initKanzleiWhiteLabel() {
    const params = new URLSearchParams(window.location.search);
    const paramName = sanitizeKanzlei(params.get("kanzlei") || "");
    const banner = document.getElementById("kanzlei-banner");
    const bannerName = document.getElementById("kanzlei-banner-name");
    const input = document.getElementById("kanzlei-input");
    const shareUrl = document.getElementById("kanzlei-share-url");
    const copyBtn = document.getElementById("kanzlei-copy-btn");
    const copyStatus = document.getElementById("kanzlei-copy-status");
    const previewLink = document.getElementById("kanzlei-preview-link");
    const baseUrl = window.location.origin + window.location.pathname;

    function applyKanzlei(name) {
      activeKanzlei = name;
      if (banner && bannerName) {
        if (name) {
          bannerName.textContent = name;
          banner.hidden = false;
        } else {
          banner.hidden = true;
        }
      }
      const target = name ? `${baseUrl}?kanzlei=${encodeURIComponent(name)}` : baseUrl;
      if (shareUrl) shareUrl.value = target;
      if (previewLink) previewLink.href = target;
    }

    if (input) {
      input.value = paramName;
      input.addEventListener("input", () => {
        applyKanzlei(sanitizeKanzlei(input.value));
      });
    }
    applyKanzlei(paramName);

    if (copyBtn && shareUrl) {
      copyBtn.addEventListener("click", () => {
        const val = shareUrl.value;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(val).then(
            () => {
              if (copyStatus) copyStatus.textContent = "Mandanten-Link kopiert.";
            },
            () => {
              shareUrl.select();
              if (copyStatus) copyStatus.textContent = "Link markiert — bitte mit Strg+C kopieren.";
            }
          );
        } else {
          shareUrl.select();
          if (copyStatus) copyStatus.textContent = "Link markiert — bitte mit Strg+C kopieren.";
        }
      });
    }
  }

  function renderResult(res) {
    lastResult = res;
    const emptyBox = document.getElementById("res-empty");
    const container = document.getElementById("res-output");
    if (!container) return;
    if (emptyBox) emptyBox.hidden = true;
    container.hidden = false;
    container.textContent = "";

    // Status Header Strip
    const head = el("div", "xr-res-head");
    const badgeClass =
      res.status === "KONFORM"
        ? "xr-pill xr-pill-pass"
        : res.status === "PRÜFBEDARF"
          ? "xr-pill xr-pill-warn"
          : "xr-pill xr-pill-fail";
    head.appendChild(el("span", badgeClass, res.status));
    head.appendChild(el("span", "lg-badge", res.syntax));
    head.appendChild(el("span", "lg-badge", `Profil: ${res.profile}`));
    head.appendChild(el("span", "lg-badge lg-badge-accent", `0 B Upload · ${res.elapsedMs} ms`));
    container.appendChild(head);

    if (activeKanzlei) {
      const kPrint = el("p", "xr-print-kanzlei", `Mandanten-Prüfprotokoll · Empfohlen von: ${activeKanzlei}`);
      container.appendChild(kPrint);
    }

    // KPI Summary Strip
    const kpiGrid = el("div", "xr-kpi-grid");
    const kpis = [
      ["Fehler", String(res.errors), res.errors > 0 ? "xr-kpi-val xr-text-fail" : "xr-kpi-val xr-text-pass"],
      ["Hinweise", String(res.warnings), "xr-kpi-val"],
      ["Zahlbetrag (BT-115)", res.totals && res.totals.payableReported ? `${res.totals.payableReported} ${res.totals.currency || ""}` : "—", "xr-kpi-val"],
      ["Datei", res.file, "xr-kpi-file"],
    ];
    for (const [label, val, cls] of kpis) {
      const card = el("div", "xr-kpi");
      card.appendChild(el("span", "xr-kpi-label", label));
      card.appendChild(el("strong", cls, val));
      kpiGrid.appendChild(card);
    }
    container.appendChild(kpiGrid);

    // Totals & Metadata Table (when parsed)
    if (res.summary && res.summary.invoiceId) {
      const metaBox = el("div", "xr-meta-box");
      metaBox.appendChild(el("h3", "xr-subhead", "Metadaten & Cent-genaue Summenrekonstruktion"));
      const table = el("table", "xr-table");
      const tbody = document.createElement("tbody");
      const rows = [
        ["Rechnungsnummer (BT-1)", res.summary.invoiceId],
        ["Datum (BT-2) / Typ (BT-3)", `${res.summary.issueDate} · Code ${res.summary.typeCode}`],
        ["Verkäufer (BT-27)", res.summary.sellerName],
        ["Käufer (BT-44)", res.summary.buyerName],
        [
          "BuyerReference / Leitweg-ID (BT-10)",
          res.summary.leitwegAuthority
            ? `${res.summary.buyerReference} (${res.summary.leitwegAuthority})`
            : res.summary.buyerReference,
        ],
        [
          "Positionssumme (BT-106)",
          `${res.totals.lineExtensionReported} (berechnet: ${res.totals.lineExtensionComputed}) ${res.totals.currency}`,
        ],
        ["Steuerbasis / Netto (BT-109)", `${res.totals.taxExclusiveReported} ${res.totals.currency}`],
        ["Umsatzsteuer gesamt (BT-110)", `${res.totals.taxTotalReported} ${res.totals.currency}`],
        ["Bruttosumme (BT-112)", `${res.totals.taxInclusiveReported} ${res.totals.currency}`],
        ["Fälliger Zahlbetrag (BT-115)", `${res.totals.payableReported} ${res.totals.currency}`],
      ];
      for (const [k, v] of rows) {
        const tr = document.createElement("tr");
        tr.appendChild(el("th", "", k));
        tr.appendChild(el("td", "", v));
        tbody.appendChild(tr);
      }
      table.appendChild(tbody);
      metaBox.appendChild(table);
      container.appendChild(metaBox);
    }

    // Findings List
    const fWrap = el("div", "xr-findings-wrap");
    fWrap.appendChild(
      el(
        "h3",
        "xr-subhead",
        res.findings.length
          ? `Regelbefunde (${res.findings.length})`
          : "Alle geprüften EN-16931- & XRechnung-3.0.2-Regeln bestanden"
      )
    );

    if (!res.findings.length) {
      const okBox = el(
        "div",
        "xr-ok-banner",
        "Keine Fehler gefunden: XML-Sicherheit, Pflichtfelder, Prüfziffern (IBAN/Leitweg-ID) und exakte Integer-Cent-Summen sind konsistent."
      );
      fWrap.appendChild(okBox);
    } else {
      for (const f of res.findings) {
        const card = el("article", f.severity === "ERROR" ? "xr-finding xr-finding-err" : "xr-finding xr-finding-warn");
        const top = el("div", "xr-finding-top");
        top.appendChild(el("span", f.severity === "ERROR" ? "xr-code xr-code-err" : "xr-code xr-code-warn", f.ruleId));
        top.appendChild(el("span", "xr-bt", f.bt));
        top.appendChild(el("strong", "xr-finding-title", f.title));
        card.appendChild(top);
        card.appendChild(el("p", "xr-finding-msg", f.message));
        const fixP = el("p", "xr-finding-fix");
        fixP.appendChild(el("strong", "", "Behebung: "));
        fixP.appendChild(document.createTextNode(f.remediation + " "));
        const docLink = el("a", "xr-inline-link", "Fehler-Leitfaden →");
        docLink.href = f.docsUrl;
        docLink.target = "_blank";
        docLink.rel = "noopener noreferrer";
        fixP.appendChild(docLink);
        card.appendChild(fixP);
        fWrap.appendChild(card);
      }

      // Tasteful Error-Only Rescue Callout (§ 19 UStG Endpreis)
      const rescue = el("div", "xr-rescue-box");
      rescue.appendChild(
        el("strong", "", "Export wird von DATEV, Lexware, sevDesk oder Behördenportal abgewiesen?")
      );
      rescue.appendChild(
        el(
          "p",
          "",
          "Wir diagnostizieren Ihren anonymisierten Musterbeleg innerhalb von 48 Stunden und liefern korrigiertes XML + KoSIT-Prüfbericht + Ursachenliste für Ihr ERP/Shop-System — 390 € Festpreis (Endpreis gemäß § 19 UStG, keine USt.-Ausweisung, 0 € Vorkasse)."
        )
      );
      const cta = el("a", "lg-btn-primary lg-btn-accent", "48h Export-Rescue bestellen (390 € Endpreis) →");
      cta.href = RESCUE_URL;
      cta.target = "_blank";
      cta.rel = "noopener noreferrer";
      rescue.appendChild(cta);
      fWrap.appendChild(rescue);
    }
    container.appendChild(fWrap);

    // Local Export Action Toolbar
    const actions = el("div", "xr-action-bar no-print");
    const copyAnonBtn = el("button", "lg-btn-ghost", "Anonymisierten Fehlerbericht kopieren");
    copyAnonBtn.type = "button";
    const copyJsonBtn = el("button", "lg-btn-ghost", "JSON-Prüfbericht kopieren");
    copyJsonBtn.type = "button";
    const printBtn = el("button", "lg-btn-ghost", "Prüfprotokoll drucken / PDF");
    printBtn.type = "button";
    const copyFeedback = el("span", "xr-copy-note", "");
    copyFeedback.setAttribute("role", "status");
    copyFeedback.setAttribute("aria-live", "polite");

    copyAnonBtn.addEventListener("click", () => {
      const lines = [
        `Liebreich XRechnung/ZUGFeRD Offline-Befund (anonymisiert, 0 Rechnungsdaten)`,
        `Status: ${res.status} | Syntax: ${res.syntax} | Profil: ${res.profile} | Fehler: ${res.errors}`,
        ...res.findings.map((f) => `- [${f.severity}] ${f.ruleId} (${f.bt}): ${f.title}`),
      ];
      if (activeKanzlei) lines.push(`Kanzlei/Partner: ${activeKanzlei}`);
      copyText(lines.join("\n"), copyFeedback, "Anonymisierter Bericht kopiert.");
    });

    copyJsonBtn.addEventListener("click", () => {
      const payload = {
        validator: "liebreich-github-pages-zero-egress",
        version: engine.VERSION,
        zeroEgress: true,
        ...(activeKanzlei ? { kanzlei: activeKanzlei } : {}),
        result: res,
      };
      copyText(JSON.stringify(payload, null, 2), copyFeedback, "JSON-Prüfbericht kopiert.");
    });

    printBtn.addEventListener("click", () => window.print());

    actions.appendChild(copyAnonBtn);
    actions.appendChild(copyJsonBtn);
    actions.appendChild(printBtn);
    actions.appendChild(copyFeedback);
    container.appendChild(actions);
  }

  function copyText(text, statusEl, okMsg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        () => {
          statusEl.textContent = okMsg;
        },
        () => {
          statusEl.textContent = "Zwischenablage blockiert — bitte Druckansicht nutzen.";
        }
      );
    } else {
      statusEl.textContent = "Zwischenablage nicht verfügbar.";
    }
  }

  function initValidatorWorkbench() {
    const form = document.getElementById("xr-form");
    const fileInput = document.getElementById("xr-file");
    const dropzone = document.getElementById("xr-dropzone");
    const xmlArea = document.getElementById("xr-xml");
    const profileSel = document.getElementById("xr-profile");
    const statusLine = document.getElementById("xr-status");

    function setStatus(msg) {
      if (statusLine) statusLine.textContent = msg;
    }

    function currentProfile() {
      return profileSel ? profileSel.value : "auto";
    }

    function handleFile(file) {
      if (!file) return;
      if (file.size > 10 * 1024 * 1024) {
        setStatus("Datei überschreitet das lokale 10-MB-Sicherheitslimit.");
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const buf = new Uint8Array(reader.result);
        const res = engine.validateBytes(buf, { fileLabel: file.name, profile: currentProfile() });
        setStatus(`Lokal im Browser-RAM geprüft: ${file.name} (${file.size.toLocaleString("de-DE")} Bytes, 0 Bytes hochgeladen).`);
        if (!file.name.toLowerCase().endsWith(".pdf") && xmlArea) {
          xmlArea.value = new TextDecoder("utf-8", { fatal: false }).decode(buf);
        }
        renderResult(res);
      };
      reader.readAsArrayBuffer(file);
    }

    if (fileInput) {
      fileInput.addEventListener("change", () => {
        if (fileInput.files && fileInput.files[0]) handleFile(fileInput.files[0]);
      });
    }

    if (dropzone) {
      dropzone.addEventListener("dragover", (e) => {
        e.preventDefault();
        dropzone.classList.add("is-dragover");
      });
      dropzone.addEventListener("dragleave", () => dropzone.classList.remove("is-dragover"));
      dropzone.addEventListener("drop", (e) => {
        e.preventDefault();
        dropzone.classList.remove("is-dragover");
        if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) {
          handleFile(e.dataTransfer.files[0]);
        }
      });
    }

    if (form) {
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const raw = xmlArea ? xmlArea.value : "";
        if (!raw.trim()) {
          setStatus("Bitte XML einfügen, eine .xml/.pdf-Datei auswählen oder eine Demo laden.");
          return;
        }
        const res = engine.validateXmlString(raw, { fileLabel: "eingabe.xml", profile: currentProfile() });
        setStatus("Lokal im Browser-RAM validiert (0 Bytes übertragen).");
        renderResult(res);
      });
    }

    const bindDemo = (id, fn) => {
      const btn = document.getElementById(id);
      if (btn) btn.addEventListener("click", fn);
    };

    bindDemo("demo-valid", () => {
      if (xmlArea) xmlArea.value = DEMO_VALID_UBL;
      const res = engine.validateXmlString(DEMO_VALID_UBL, { fileLabel: "demo-xrechnung-3.0-valid.xml", profile: currentProfile() });
      setStatus("Demo geladen: gültige XRechnung 3.0.2 (UBL 2.1).");
      renderResult(res);
    });

    bindDemo("demo-ustg19", () => {
      if (xmlArea) xmlArea.value = DEMO_USTG19_XML;
      const res = engine.validateXmlString(DEMO_USTG19_XML, { fileLabel: "demo-ustg19-kategorie-e.xml", profile: currentProfile() });
      setStatus("Demo geladen: gültige § 19 UStG Kleinunternehmer-XRechnung (Kategorie E).");
      renderResult(res);
    });

    bindDemo("demo-broken", () => {
      if (xmlArea) xmlArea.value = DEMO_BROKEN_UBL;
      const res = engine.validateXmlString(DEMO_BROKEN_UBL, { fileLabel: "demo-xrechnung-fehlerhaft.xml", profile: currentProfile() });
      setStatus("Demo geladen: fehlerhafte XRechnung (Leitweg-ID, PartyTaxScheme, IBAN & 1-Cent-Summenfehler).");
      renderResult(res);
    });

    bindDemo("demo-zugferd-pdf", () => {
      const pdfBytes = engine.buildSyntheticZugferdPdfBytes(DEMO_CII_ZUGFERD);
      const res = engine.validateBytes(pdfBytes, { fileLabel: "demo-zugferd-2.3-flatedecode.pdf", profile: currentProfile() });
      if (xmlArea) xmlArea.value = DEMO_CII_ZUGFERD;
      setStatus(`Live-Demo: ZUGFeRD 2.3 PDF/A-3 (${pdfBytes.length} Bytes) im Browser-RAM mit Pure-JS FlateDecode entpackt & geprüft!`);
      renderResult(res);
    });

    bindDemo("demo-minimum", () => {
      if (xmlArea) xmlArea.value = DEMO_MINIMUM_CII;
      const res = engine.validateXmlString(DEMO_MINIMUM_CII, { fileLabel: "demo-zugferd-minimum.xml", profile: currentProfile() });
      setStatus("Demo geladen: ZUGFeRD MINIMUM (nicht konform mit 01.01.2027 UStG § 14).");
      renderResult(res);
    });

    bindDemo("demo-clear", () => {
      if (xmlArea) xmlArea.value = "";
      if (fileInput) fileInput.value = "";
      setStatus("");
      const emptyBox = document.getElementById("res-empty");
      const out = document.getElementById("res-output");
      if (emptyBox) emptyBox.hidden = false;
      if (out) {
        out.hidden = true;
        out.textContent = "";
      }
      lastResult = null;
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    initKanzleiWhiteLabel();
    initValidatorWorkbench();
  });
})();
