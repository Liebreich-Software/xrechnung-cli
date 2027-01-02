# xrechnung-cli — Zero-Egress XRechnung 3.0.2 & ZUGFeRD 2.3 CLI Validator (`v1.0.3` · EN 16931)

[![Release v1.0.3](https://img.shields.io/badge/release-v1.0.3-16a34a?style=flat-square)](https://github.com/Liebreich-Software/xrechnung-cli/releases/tag/v1.0.3)
[![PyPI uvx](https://img.shields.io/pypi/v/liebreich?style=flat-square&color=3776AB)](https://pypi.org/project/liebreich/)
[![Homebrew Tap](https://img.shields.io/badge/homebrew-liebreich--software%2Ftap-f59e0b?style=flat-square)](https://github.com/Liebreich-Software/homebrew-tap)

> **Enterprise Procurement & Security Review:** [1-Page Zero-Egress Security & GDPR AVV (PDF, 97 KB)](https://liebreichsoftware.com/assets/docs/liebreich-zero-egress-security-avv-2027.pdf) · [2-Page CAIQ-Lite v4.0.3 (PDF, 125 KB)](https://liebreichsoftware.com/assets/docs/liebreich-enterprise-caiq-lite-2027.pdf) · [CycloneDX 1.5 SBOM Index (JSON)](https://liebreichsoftware.com/assets/docs/liebreich-sbom-index-2027.json) · [15s Live KoSIT Walkthrough MP4 (234 KB)](https://liebreichsoftware.com/assets/demos/demo_01_xrechnung_kosit_pdf.mp4) · [SECURITY.md](SECURITY.md)

![XRechnung & ZUGFeRD 15s Live KoSIT Validator Walkthrough](https://liebreichsoftware.com/assets/demos/demo_01_xrechnung_kosit_pdf.webp)

**100% offline, zero-dependency, `<40ms` CLI pre-check validator** for German **XRechnung 3.0.2** (UBL 2.1 & UN/CEFACT CII), **ZUGFeRD 2.3 / Factur-X hybrid PDFs**, and **EU EN 16931** electronic invoices — built for Germany's **`01.01.2027` B2B E-Rechnung Mandate** *(deterministic local pre-checks without JVM; full Open-Source KoSIT v1.6.3 validation runs on our German Server-RAM validator, 0 disk storage, up to 6 MB ZUGFeRD PDF / 2 MB XML)*.

- **Zero Egress (GDPR / GoBD-safe):** Pure Node.js 18+ standard library (`0` npm dependencies, `0` network calls, `0` JVM startup). Confidential invoices never leave your machine or CI runner.
- **Exact BigInt Integer-Cent Math:** Checks `BR-CO-10`, `BR-CO-13`, `BR-CO-15`, and `BR-CO-16` with zero floating-point rounding drift.
- **Strict German XRechnung 3.0.2 Rules:** `XML-XXE-GUARD`, `BR-DE-1`, `BR-DE-2`, `BR-DE-15` (**ISO 7064 Mod 97-10 Leitweg-ID**), `BR-DE-16` (strict `PartyTaxScheme` VAT check), `BR-DE-17`, `BR-DE-21`, and **ISO 13616 Mod-97 IBAN** validation.
- **CI/CD Native:** Batch recursive directory mode (`-r`), deterministic exit codes (`0` pass, `1` errors, `2` usage/IO), plus **`text`**, **`json`**, **`sarif`** (GitHub Code Scanning SARIF 2.1.0), and **`junit`** (GitLab CI, Jenkins, Azure DevOps, Bitbucket).

---

## Quick Start (Zero Install)

**Erst die Prüfkette testen (`cases/06_br_co_10` muss rot schlagen, korrigierte Datei grün), dann Ihren eigenen Export — lokal, 0 Upload:**

```bash
# Control test against public synthetic fixtures (CC0-1.0)
git clone https://github.com/Liebreich-Software/xrechnung-3-0-2-erp-acceptance-tests.git
npx -y github:Liebreich-Software/xrechnung-cli xrechnung-3-0-2-erp-acceptance-tests/cases/06_br_co_10/invalid.xml  # expected: Exit 1 (RED)
npx -y github:Liebreich-Software/xrechnung-cli xrechnung-3-0-2-erp-acceptance-tests/cases/06_br_co_10/valid.xml    # expected: Exit 0 (GREEN)
# Then run on your own anonymized export (100% local, 0 upload):
npx -y github:Liebreich-Software/xrechnung-cli ./invoice.xml
```

Full 13-case acceptance suite: [`xrechnung-3-0-2-erp-acceptance-tests`](https://github.com/Liebreich-Software/xrechnung-3-0-2-erp-acceptance-tests) · **XRechnung abgelehnt?** `invalid.xml` (`199.99` vs `200.00`) → `Exit 1 / BR-CO-10`, `valid.xml` → `Exit 0` · [19 € Einzelfehler-Diagnose ohne Upload der Originalrechnung (Endpreis nach § 19 UStG)](https://liebreichsoftware.com/tools/de/xrechnung-zugferd-pruefen/?code=BR-CO-10&src=oss-br-co-10#diagnose-ohne-rechnung).

```bash
# Run directly via GitHub (works immediately on any Node 18+ machine)
npx -y github:Liebreich-Software/xrechnung-cli ./invoice.xml
npx -y github:Liebreich-Software/xrechnung-cli ./zugferd-invoice.pdf

# Or via our published npm package (same zero-egress engine)
npx -y -p liebreich-mcp-compliance xrechnung-en16931-check ./invoice.xml

# Python zero-install (PyPI liebreich 1.3.0, 0 mandatory dependencies)
uvx liebreich xrechnung ./invoice.xml

# Homebrew (macOS / Linux)
brew install liebreich-software/tap/xrechnung-cli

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

## Production CI Gate & 2027 E-Invoicing Resources

- **Zero-Storage CI Regression Gate (`<= 16 KB` metadata, `0` XML uploads):** [E-Rechnung Release Gate (`99 €` / `199 €` / month, final price, § 19 UStG)](https://liebreichsoftware.com/de/e-rechnung-release-gate/)
- **Free Zero-Storage KoSIT v1.6.3 Browser Auto-Fix (German Server-RAM · up to 6 MB ZUGFeRD PDF / 2 MB XML · `0` disk storage · `26` canonical EN 16931 Auto-Fix rules) & KoSIT Report (`19 €` final price, § 19 UStG):** [liebreichsoftware.com/tools/de/xrechnung-zugferd-pruefen/](https://liebreichsoftware.com/tools/de/xrechnung-zugferd-pruefen/) · [Sample signed KoSIT report (A4)](https://liebreichsoftware.com/beispiele/kosit-pruefbericht-muster.html?src=xr-cli)
- **`19 €` Einzelfehler-Diagnose ohne Rechnungs-Upload** *(Endpreis gemäß § 19 UStG, keine USt.-Ausweisung — `0` invoice upload)*: [liebreichsoftware.com/tools/de/xrechnung-zugferd-pruefen/#diagnose-ohne-rechnung](https://liebreichsoftware.com/tools/de/xrechnung-zugferd-pruefen/#diagnose-ohne-rechnung)
- **`390 €` 48h-Fixpaket** *(bis zu 5 anonymisierte Musterdateien, CI-Check, 30 Tage Regression-Check, Stripe oder B2B-Rechnung · Endpreis gemäß § 19 UStG)*: [DE 48h-Fixpaket](https://liebreichsoftware.com/de/e-rechnung-48h-fix/) · [EN Overview](https://liebreichsoftware.com/en/germany-einvoicing-2027-xrechnung-fix/)
- **`23` German Error-Fix Guides (`BR-DE-*`, `BR-CO-*`, `PEPPOL-*`):** [liebreichsoftware.com/tools/de/xrechnung-fehler/](https://liebreichsoftware.com/tools/de/xrechnung-fehler/)
- **ERP Integrators & System Houses:** [Liebreich ERP Partner Program](https://liebreichsoftware.com/partner/#erp-partner)

---

## Related Zero-Egress E-Rechnung Tools by Liebreich Software

- **Live Browser-RAM Interactive Validator (XML + Pure-JS FlateDecode ZUGFeRD PDF/A-3, 0 Bytes Upload):** [liebreich-software.github.io/xrechnung-cli/](https://liebreich-software.github.io/xrechnung-cli/)
- **PHP 8.1+ / Composer Package (`Shopware 6` & `WooCommerce`):** [Liebreich-Software/xrechnung-zugferd-php](https://github.com/Liebreich-Software/xrechnung-zugferd-php) (`composer require liebreich/xrechnung-zugferd-validator`)
- **100% Browser-Local Offline Validator (liebreichsoftware.com):** [liebreichsoftware.com/tools/de/xrechnung-zugferd-validator/](https://liebreichsoftware.com/tools/de/xrechnung-zugferd-validator/)
- **RAM-Only Online XML/PDF Validator (German Server-RAM, up to 6 MB ZUGFeRD PDF / 2 MB XML, 0 disk storage):** [liebreichsoftware.com/tools/de/xrechnung-zugferd-pruefen/](https://liebreichsoftware.com/tools/de/xrechnung-zugferd-pruefen/)
- **GitHub Action (Sticky PR Compliance Badge + SARIF):** [Liebreich-Software/xrechnung-en16931-action](https://github.com/Liebreich-Software/xrechnung-en16931-action)
- **German `BR-DE-*` / `BR-CO-*` Error Code Guide:** [liebreichsoftware.com/tools/de/xrechnung-fehler/](https://liebreichsoftware.com/tools/de/xrechnung-fehler/)
- **JetBrains IDE Plugins (IntelliJ / WebStorm / PhpStorm / Rider):** [XRechnung Validator Lite (Free)](https://plugins.jetbrains.com/plugin/37588-xrechnung-3-0--zugferd-validator-lite) · [Pro](https://plugins.jetbrains.com/plugin/37131-xrechnung-3-0--zugferd-en-16931-live-validator)

## Multi-CI Container Gate (`ghcr.io` — GitLab CI, Bitbucket, Azure DevOps, Jenkins)

> **Note:** Anonymous public pull from `ghcr.io/liebreich-software/xrechnung-cli:latest` currently requires repository package visibility to be switched to Public (`HTTP 401`). Until then, build locally from the included `Dockerfile` (`docker build -t xrechnung-cli .`) or run `npx -y github:Liebreich-Software/xrechnung-cli`.

Pull our zero-dependency, non-root `node:22-alpine` image (`0` secrets, `0` data uploads) from GitHub Container Registry:

```bash
docker run --rm -v "$PWD/invoices:/invoices:ro" ghcr.io/liebreich-software/xrechnung-cli:latest \
  -r --profile xrechnung-3.0 --format junit /invoices > xrechnung-junit.xml
```

Ready-to-paste configs live in [`examples/ci/`](examples/ci/) (`.gitlab-ci.yml`, `bitbucket-pipelines.yml`, `azure-pipelines.yml`, `Jenkinsfile`).

## KoSIT-Validator-Prüfbericht (`19 €`), Einzelfehler-Diagnose (`19 €`), 48h Fix (`390 €`) & IDE/Cloud Suite

Need Open-Source KoSIT v1.6.3 Validator proof (German Server-RAM, up to 6 MB ZUGFeRD PDF / 2 MB XML, 0 disk storage) for Steuerberater, DATEV, auditors, or rejected ERP exports under Germany's active `01.01.2027` E-Rechnung mandate?
- **19 € Technische Einzelfehler-Diagnose (ohne Originalrechnung · 0 Upload · Endpreis gemäß § 19 UStG, keine USt.-Ausweisung):** [Direkt zur 19-€-Einzelfehler-Diagnose](https://liebreichsoftware.com/tools/de/xrechnung-zugferd-pruefen/#diagnose-ohne-rechnung)
- **KoSIT-Validator-Prüfbericht (`XRechnung 3.0.2`, Open-Source-KoSIT-Validator v1.6.3 · 3 Prüfläufe · RAM-only · Zero-Storage · Ed25519-Siegel):** **19 € Endpreis** (§ 19 UStG, keine USt.-Ausweisung) -> [Online-Prüfer & 19 € KoSIT-Prüfbericht](https://liebreichsoftware.com/tools/de/xrechnung-zugferd-pruefen/#kosit-bridge-title) · [Muster-Prüfbericht ansehen](https://liebreichsoftware.com/beispiele/kosit-pruefbericht-muster.html?src=xr-cli)
- **48h-Fixpaket (bis zu 5 anonymisierte Musterdateien, CI-Check, 30 Tage Regression-Check, Stripe oder B2B-Rechnung):** **390 € Endpreis** (§ 19 UStG, keine USt.-Ausweisung) -> [DE 48h-Fixpaket](https://liebreichsoftware.com/de/e-rechnung-48h-fix/) · [EN 48h Fix Pack](https://liebreichsoftware.com/en/germany-einvoicing-2027-xrechnung-fix/)
- **JetBrains Marketplace IDE Plugins (`v2027.2+` · 8 Live · 100 % Offline, Zero-Egress — IntelliJ / PhpStorm / WebStorm / Rider / PyCharm):**
  - [XRechnung Lite (Gratis · #37588)](https://plugins.jetbrains.com/plugin/37588-xrechnung-3-0--zugferd-validator-lite) · [XRechnung Pro (#37131)](https://plugins.jetbrains.com/plugin/37131-xrechnung-3-0--zugferd-en-16931-live-validator) · [ZeroLeak Lite (#37739)](https://plugins.jetbrains.com/plugin/37739-zeroleak-secret--pii-guard-lite) · [ZeroLeak Pro (#37129)](https://plugins.jetbrains.com/plugin/37129-zeroleak-secret--pii-guard) · [BFSG Lite (#37740)](https://plugins.jetbrains.com/plugin/37740-bfsg--wcag-2-2-aa-guard-lite) · [BFSG Pro (#37130)](https://plugins.jetbrains.com/plugin/37130-bfsg--wcag-2-2-aa-live-guard) · [NIS2 & DORA Guard (#37721)](https://plugins.jetbrains.com/plugin/37721-nis2--dora-live-compliance-guard) · [dbt Studio (#37929)](https://plugins.jetbrains.com/plugin/37929-dbt-studio) · [Alle 8 Plugins](https://liebreichsoftware.com/apps/jetbrains/)
- **Air-Gapped Self-Host Docker Kit (`490 €/yr` Single Company · `1,490 €/yr` Agency, Steuerbefreiung für Kleinunternehmer gemäß § 19 UStG.):** Run KoSIT v1.6.3 + XRechnung/ZUGFeRD offline inside your own VPC → [Liebreich-Software/liebreich-selfhost-kit](https://github.com/Liebreich-Software/liebreich-selfhost-kit)
- **Atlassian `Runs on Atlassian` Connect-EOS `31.01.2027` Suite (`19/19` Live Forge Apps · `19/19` No-Login Sandboxes · `20%` Partner Margin):**
  - [Connect-EOS `31.01.2027` Guide](https://liebreichsoftware.com/apps/connect-eos-2027-forge-migration/) · [20 % DACH Partner-Hub](https://liebreichsoftware.com/de/partner/atlassian/) · [A4 CISO/Admin Approval Sheet (EN)](https://liebreichsoftware.com/en/atlassian-approval/) · [VPAT 2.5](https://liebreichsoftware.com/trust/vpat/) · [Trust Center](https://liebreichsoftware.com/trust/) · [DORA Resilience Copilot](https://liebreichsoftware.com/apps/dora-resilience/)

*Technical EN 16931 validation only — not legal or tax advice.*

- **Empirical KoSIT v1.6.3 Validator Benchmark Study (`XPTY0004` & Blindspots, DE):** [liebreichsoftware.com/studien/kosit-xrechnung-2027-validator-benchmark/](https://liebreichsoftware.com/studien/kosit-xrechnung-2027-validator-benchmark/)
