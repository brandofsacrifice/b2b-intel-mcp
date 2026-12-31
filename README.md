# `@brandofsacrifice/b2b-intel-mcp` — Zero-PII B2B Intelligence MCP Server (`x402 V2` + `Apify PPE`)

Zero-dependency Model Context Protocol (`MCP`) STDIO & Streamable-HTTP server giving AI coding agents and automation pipelines (`Claude Desktop`, `Cursor`, `Windsurf`, `Cline`, `Coinbase AgentKit`, `LangChain`, `n8n`) instant live access to **6 Zero-PII B2B intelligence datasets**:

| MCP Tool | Verified Upstream Sources | Live Apify Actor (`$1.50 / 1k items`) | `x402 V2` Route (`$0.005` Base USDC / 50 items) |
| :--- | :--- | :--- | :--- |
| **`search_gov_contracts`** | `USAspending.gov` Federal Contract Awards & `World Bank` Global Procurement Tenders | `brandofsacrifice/sam-gov-contracts-scraper` | `/v1/gov-contracts` |
| **`scrape_greenhouse_lever_jobs`** | `Greenhouse.io` & `Lever.co` public ATS job postings & departments | `brandofsacrifice/greenhouse-jobs-scraper` | `/v1/ats-jobs` |
| **`scrape_workday_ashby_jobs`** | `Workday CXS`, `AshbyHQ` & `SmartRecruiters` career portals & compensation tiers | `brandofsacrifice/workday-jobs-scraper` | `/v1/enterprise-jobs` |
| **`scrape_shopify_products`** | Public `Shopify` product catalogs, variant price ranges, vendors & stock status | `brandofsacrifice/shopify-products-scraper` | `/v1/shopify-catalog` |
| **`scrape_app_reviews`** | `Google Play Store` & `Apple iOS App Store` user reviews, ratings & versions | `brandofsacrifice/google-play-reviews-scraper` | `/v1/app-reviews` |
| **`scrape_sec_edgar_filings`** | `SEC EDGAR` real-time `10-K`, `10-Q`, `8-K` & `Form 4` filings with direct Archive links | `brandofsacrifice/sec-edgar-filings-scraper` | `/v1/sec-filings` |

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

1. **Free Instant Discovery (Default — `$0`, Zero Keys):**
   - Calling any tool with no `APIFY_TOKEN` and no `paymentSignature` returns **3 live Zero-PII records** (`?demo=1`) **plus** the decoded `x402Version: 2` `PAYMENT-REQUIRED` challenge object (`eip155:8453` Base USDC `0.005`).
2. **Standard `x402 V2` Autonomous Agent Micropayment (`$0.005` Base USDC -> 50 items):**
   - Autonomous agents equipped with an `x402 V2` EIP-3009 signer (`@x402/fetch` or Coinbase AgentKit) pass the Base64 `PAYMENT-SIGNATURE` payload in the tool's `paymentSignature` argument (or call the HTTP endpoint with `PAYMENT-SIGNATURE`). The edge Worker verifies & settles via the x402 Facilitator, enforces strongly-consistent Durable Object replay protection, returns **50 live records**, and attaches the Base64 `PAYMENT-RESPONSE` settlement receipt.
   - Direct Base Mainnet USDC transfer receipts (`X-PAYMENT-TX` / `paymentTxHash`) are also accepted with single-use atomic replay locking.
3. **Full Paginated Extraction via Apify Pay-Per-Event (`APIFY_TOKEN` -> up to 250 items/call):**
   - Set `APIFY_TOKEN` in `env` to route tool calls directly to the corresponding `@brandofsacrifice` Apify Store Actor (`$1.50 / 1,000` delivered items, batch-reconciled `Actor.charge()`).

---

## Discovery & Machine-Readable Endpoints
- **Health & Directory:** `https://hydra-x402.brandofsacrifice.workers.dev/health`
- **MCP Manifest:** `https://hydra-x402.brandofsacrifice.workers.dev/.well-known/mcp.json`
- **OpenAPI 3.1 Spec:** `https://hydra-x402.brandofsacrifice.workers.dev/openapi.json`
- **LLM Index:** `https://hydra-x402.brandofsacrifice.workers.dev/llms.txt`
- **Apify Store:** `https://apify.com/brandofsacrifice`
