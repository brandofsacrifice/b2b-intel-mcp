# `@brandofsacrifice/b2b-intel-mcp` — Zero-PII B2B Intelligence MCP Server (`x402 V2` + `Apify PPE`)

Zero-dependency Model Context Protocol (`MCP`) STDIO & Streamable-HTTP server giving AI coding agents and automation pipelines (`Claude Desktop`, `Cursor`, `Windsurf`, `Cline`, `Coinbase AgentKit`, `LangChain`, `n8n`) instant live access to **6 Zero-PII B2B intelligence datasets**:

| MCP Tool | Verified Upstream Sources | Live Apify Actor (`$1.50 / 1k items`) | `x402 V2` Route (`$0.005` Base USDC / 50 items) |
| :--- | :--- | :--- | :--- |
| **`search_gov_contracts`** | `USAspending.gov` Federal Contract Awards & `World Bank` Global Procurement Tenders | `brandofsacrifice/sam-gov-contracts-scraper` | `/v1/gov-contracts` |
| **`scrape_greenhouse_lever_jobs`** | `Greenhouse.io` & `Lever.co` public ATS job postings & departments | `brandofsacrifice/greenhouse-jobs-scraper` | `/v1/ats-jobs` |
| **`scrape_workday_ashby_jobs`** | `Workday CXS`, `AshbyHQ` & `SmartRecruiters` career portals & compensation tiers | `brandofsacrifice/workday-jobs-scraper` | `/v1/enterprise-jobs` |
| **`scrape_shopify_products`** | Public `Shopify` product catalogs, variant price ranges, vendors & stock status | `brandofsacrifice/shopify-products-scraper` | `/v1/shopify-catalog` |
| **`scrape_app_reviews`** | `Google Play Store` & `Apple iOS App Store` user reviews, ratings & versions | `brandofsacrifice/google-play-reviews-scraper` | `/v1/app-reviews` |
| **`scrape_sec_edgar_filings`** | `SEC EDGAR` real-time `10-K`, `10-Q`, `8-K` & `Form 4` filings across **all `10,000+` US public tickers** or CIKs | *Queued (live today via `x402 V2`)* | `/v1/sec-filings` |

---

## Quick Start (`Claude Desktop` / `Cursor` / `Windsurf`)

Runs directly from GitHub via `npx` with **zero install and zero dependencies** (Node.js 18+):

```json
{
  "mcpServers": {
    "b2b-intel": {
      "command": "npx",
      "args": ["-y", "github:brandofsacrifice/b2b-intel-mcp"],
      "env": {
        "APIFY_TOKEN": ""
      }
    }
  }
}
```

Or connect directly to the **Remote Streamable-HTTP MCP Endpoint** (zero local Node process needed):
- **Streamable-HTTP MCP URL:** `https://hydra-x402.brandofsacrifice.workers.dev/mcp`

---

## 3 Transparent Access & Payment Modes

1. **Standard `x402 V2` Autonomous Agent Micropayment (`$0.005` Base Mainnet USDC -> 50 items):**
   - Implements the official **x402 V2 MCP Transport** and **HTTP Bazaar Discovery** specifications: unpaid non-demo tool calls return `isError: true` + `structuredContent` (`PaymentRequired` with `extensions.bazaar`) so `@x402/mcp`, `monid.ai`, and Coinbase AgentKit clients sign EIP-3009 Base USDC (`0.005`) and retry automatically via `_meta["x402/payment"]` (or `paymentSignature` / `PAYMENT-SIGNATURE`).
   - **Customer-Safe Upstream-First Settlement:** The edge Worker verifies the EIP-3009 signature, fetches live upstream records first, and settles via the Base Mainnet x402 Facilitator only when valid data is ready to return—enforcing strongly-consistent SQLite Durable Object nonce replay protection and returning `_meta["x402/payment-response"]`.
2. **Full Paginated Extraction via Apify Pay-Per-Event (`APIFY_TOKEN` -> up to 250 items/call):**
   - Set `APIFY_TOKEN` in `env` to route tool calls directly to the corresponding `@brandofsacrifice` Apify Store Actor (`$1.50 / 1,000` delivered items, batch-reconciled `Actor.charge()`, also compatible with Apify's native `x402` agent tokens).
3. **Free Schema Preview (`demo: true` / `?demo=1` — `$0`, Zero Keys):**
   - Pass `demo: true` on any MCP tool call (or `?demo=1` on any HTTP route) to retrieve **3 live Zero-PII records** at `$0` before paying.

---

## Discovery & Machine-Readable Endpoints
- **Health & Directory:** `https://hydra-x402.brandofsacrifice.workers.dev/health`
- **MCP Manifest:** `https://hydra-x402.brandofsacrifice.workers.dev/.well-known/mcp.json`
- **OpenAPI 3.1 Spec:** `https://hydra-x402.brandofsacrifice.workers.dev/openapi.json`
- **LLM Index:** `https://hydra-x402.brandofsacrifice.workers.dev/llms.txt`
- **Apify Store:** `https://apify.com/brandofsacrifice`
