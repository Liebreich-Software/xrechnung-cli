# xrechnung-cli — Zero-Egress XRechnung 3.0.2 & ZUGFeRD 2.3 CLI Validator (EN 16931)

**100% offline, zero-dependency, `<40ms` CLI validator** for German **XRechnung 3.0.2** (UBL 2.1 & UN/CEFACT CII), **ZUGFeRD 2.3 / Factur-X hybrid PDFs**, and **EU EN 16931** electronic invoices — built for Germany's **`01.01.2027` B2B E-Rechnung Mandate**.

- **Zero Egress (GDPR / GoBD-safe):** Pure Node.js 18+ standard library (`0` npm dependencies, `0` network calls, `0` JVM startup). Confidential invoices never leave your machine or CI runner.
- **Exact BigInt Integer-Cent Math:** Checks `BR-CO-10`, `BR-CO-13`, `BR-CO-15`, and `BR-CO-16` with zero floating-point rounding drift.
- **Strict German XRechnung 3.0.2 Rules:** `XML-XXE-GUARD`, `BR-DE-1`, `BR-DE-2`, `BR-DE-15` (**ISO 7064 Mod 97-10 Leitweg-ID**), `BR-DE-16` (strict `PartyTaxScheme` VAT check), `BR-DE-17`, `BR-DE-21`, and **ISO 13616 Mod-97 IBAN** validation.
- **CI/CD Native:** Batch recursive directory mode (`-r`), deterministic exit codes (`0` pass, `1` errors, `2` usage/IO), plus **`text`**, **`json`**, **`sarif`** (GitHub Code Scanning SARIF 2.1.0), and **`junit`** (GitLab CI, Jenkins, Azure DevOps, Bitbucket).

---

## Quick Start (Zero Install)

```bash
# Run directly via GitHub (works immediately on any Node 18+ machine)
npx -y github:Liebreich-Software/xrechnung-cli ./invoice.xml
npx -y github:Liebreich-Software/xrechnung-cli ./zugferd-invoice.pdf

# Or via our published npm package (same zero-egress engine)
npx -y -p liebreich-mcp-compliance xrechnung-en16931-check ./invoice.xml

# Recursive batch scan with SARIF 2.1.0 or JUnit XML output for CI
npx -y github:Liebreich-Software/xrechnung-cli -r --format sarif ./invoices/ > xrechnung.sarif
npx -y github:Liebreich-Software/xrechnung-cli -r --format junit ./invoices/ > junit.xml
```

### Options

| Flag | Default | Description |
|---|---|---|
| `--profile <auto\|xrechnung-3.0\|en16931>` | `auto` | Auto-detects XRechnung 3.0 vs EN 16931 |
| `--format <text\|json\|sarif\|junit>` | `text` | Human output, JSON, SARIF 2.1.0, or JUnit XML |
| `--lang <de\|en>` | `de` | Diagnostic hint language |
| `-r, --recursive` | `false` | Scan directories recursively for `.xml` and `.pdf` |
| `--fail-on-warning` | `false` | Return exit code `1` on warnings too |

---

## Related Zero-Egress E-Rechnung Tools by Liebreich Software

- **Live Browser-RAM Interactive Validator (XML + Pure-JS FlateDecode ZUGFeRD PDF/A-3, 0 Bytes Upload):** [liebreich-software.github.io/xrechnung-cli/](https://liebreich-software.github.io/xrechnung-cli/)
- **PHP 8.1+ / Composer Package (`Shopware 6` & `WooCommerce`):** [Liebreich-Software/xrechnung-zugferd-php](https://github.com/Liebreich-Software/xrechnung-zugferd-php) (`composer require liebreich/xrechnung-zugferd-validator`)
- **100% Browser-Local Offline Validator (liebreichsoftware.com):** [liebreichsoftware.com/tools/de/xrechnung-zugferd-validator/](https://liebreichsoftware.com/tools/de/xrechnung-zugferd-validator/)
- **RAM-Only Online XML/PDF Validator:** [liebreichsoftware.com/tools/de/xrechnung-zugferd-pruefen/](https://liebreichsoftware.com/tools/de/xrechnung-zugferd-pruefen/)
- **GitHub Action (Sticky PR Compliance Badge + SARIF):** [Liebreich-Software/xrechnung-en16931-action](https://github.com/Liebreich-Software/xrechnung-en16931-action)
- **German `BR-DE-*` / `BR-CO-*` Error Code Guide:** [liebreichsoftware.com/tools/de/xrechnung-fehler/](https://liebreichsoftware.com/tools/de/xrechnung-fehler/)
- **JetBrains IDE Plugins (IntelliJ / WebStorm / PhpStorm / Rider):** [XRechnung Validator Lite (Free)](https://plugins.jetbrains.com/plugin/37588-xrechnung-3-0-zugferd-validator-lite) · [Pro](https://plugins.jetbrains.com/plugin/37131-xrechnung-3-0-zugferd-en-16931-live-validator)

## Rejected E-Invoice Before `01.01.2027`?
If DATEV, Lexware, sevDesk, Peppol, or public-sector portals reject your ERP export:
- **48h Sample Invoice Diagnosis & Corrected XML + KoSIT Report:** **390 €** (Endpreis nach § 19 UStG, keine USt.-Ausweisung) -> [Self-Serve 48h Export-Fix bestellen](https://liebreichsoftware.com/de/fixpaket-48h.html?paket=erechnung-fix-390#rechnungskauf-anfrage)

*Technical EN 16931 validation only — not legal or tax advice.*
