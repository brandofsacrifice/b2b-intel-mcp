#!/usr/bin/env node
/**
 * @brandofsacrifice/b2b-intel-mcp (v1.2.0)
 * Zero-dependency STDIO Model Context Protocol (MCP) JSON-RPC 2.0 server
 * implementing the official x402 V2 MCP Transport Spec + Apify Pay-Per-Event:
 *   1. Official x402 V2 MCP Payment (`params._meta["x402/payment"]` or `paymentSignature` / `X402_PAYMENT_SIGNATURE`):
 *      verifies EIP-3009 Base Mainnet USDC ($0.005), fetches upstream records first, settles via facilitator,
 *      and returns 50 live Zero-PII records + `_meta["x402/payment-response"]`.
 *   2. Unpaid calls (when `APIFY_TOKEN` is unset and `demo` is not `true`) return standard `isError: true` +
 *      `structuredContent` (`PaymentRequired` with `extensions.bazaar`) so `@x402/mcp` / `monid.ai` wallet wrappers
 *      sign and retry automatically.
 *   3. Authenticated Apify Pay-Per-Event (`APIFY_TOKEN`): full paginated runs (up to 250 records, $1.50/1k).
 *   4. Free Schema Preview (`demo: true`): returns 3 live Zero-PII records at $0.
 */
import readline from "node:readline";

const X402_BASE = process.env.B2B_INTEL_X402_URL || "https://hydra-x402.brandofsacrifice.workers.dev";
const APIFY_TOKEN = process.env.APIFY_TOKEN || "";
const ENV_PAYMENT_SIG = process.env.X402_PAYMENT_SIGNATURE || "";

const PAYMENT_PROPS = {
  demo: {
    type: "boolean",
    description: "Set true for a free 3-item live schema preview ($0). Leave false/omitted for paid 50-item x402 V2 or 250-item Apify PPE execution."
  },
  paymentSignature: {
    type: "string",
    description: "Optional Base64-encoded x402 V2 PAYMENT-SIGNATURE payload (EIP-3009 Base USDC 0.005; or pass via MCP _meta['x402/payment'])."
  }
};

const TOOLS = [
  {
    name: "search_gov_contracts",
    description: "Search US Federal contract awards from USAspending.gov and global procurement tenders from the World Bank API (Zero-PII).",
    actor: "brandofsacrifice~sam-gov-contracts-scraper",
    v1Path: (a) => `/v1/gov-contracts?source=${encodeURIComponent(a.source || "both")}${a.keyword ? `&keyword=${encodeURIComponent(a.keyword)}` : ""}`,
    inputSchema: {
      type: "object",
      properties: {
        source: { type: "string", enum: ["both", "usaspending", "worldbank"], description: "Procurement data source (USAspending.gov awards, World Bank tenders, or both)", default: "both" },
        keyword: { type: "string", description: "Procurement keyword or agency/sector query" },
        maxItems: { type: "integer", default: 25, minimum: 1, maximum: 100 },
        ...PAYMENT_PROPS
      }
    }
  },
  {
    name: "scrape_greenhouse_lever_jobs",
    description: "Extract live job openings, compensation metadata, departments & locations from public Greenhouse.io or Lever.co boards (Zero-PII).",
    actor: "brandofsacrifice~greenhouse-jobs-scraper",
    v1Path: (a) => `/v1/ats-jobs?board=${encodeURIComponent(a.boardOrUrl || "cloudflare")}${a.ats ? `&ats=${encodeURIComponent(a.ats)}` : ""}`,
    inputSchema: {
      type: "object",
      required: ["boardOrUrl"],
      properties: {
        boardOrUrl: { type: "string", description: "Company board slug (e.g. cloudflare, stripe) or Greenhouse/Lever URL" },
        ats: { type: "string", enum: ["greenhouse", "lever"], description: "ATS provider (default greenhouse)" },
        maxJobs: { type: "integer", default: 25, minimum: 1, maximum: 250 },
        ...PAYMENT_PROPS
      }
    }
  },
  {
    name: "scrape_workday_ashby_jobs",
    description: "Extract enterprise & startup job listings and compensation tiers from Workday CXS, AshbyHQ, and SmartRecruiters portals (Zero-PII).",
    actor: "brandofsacrifice~workday-jobs-scraper",
    v1Path: (a) => `/v1/enterprise-jobs?org=${encodeURIComponent(a.orgOrUrl || "linear")}&provider=${encodeURIComponent(a.provider || "ashby")}`,
    inputSchema: {
      type: "object",
      required: ["orgOrUrl"],
      properties: {
        orgOrUrl: { type: "string", description: "Organization slug (e.g. linear, nvidia, salesforce, crowdstrike, or Workday tenant:wd5:Site)" },
        provider: { type: "string", enum: ["ashby", "smartrecruiters", "workday"], default: "ashby" },
        maxJobs: { type: "integer", default: 25, minimum: 1, maximum: 250 },
        ...PAYMENT_PROPS
      }
    }
  },
  {
    name: "scrape_shopify_products",
    description: "Extract public Shopify store catalog products, variant price ranges, handles, vendors, and stock status (Zero-PII).",
    actor: "brandofsacrifice~shopify-products-scraper",
    v1Path: (a) => `/v1/shopify-catalog?domain=${encodeURIComponent(a.storeDomainOrUrl || "gymshark.com")}`,
    inputSchema: {
      type: "object",
      required: ["storeDomainOrUrl"],
      properties: {
        storeDomainOrUrl: { type: "string", description: "Public Shopify store domain (e.g. gymshark.com)" },
        maxProducts: { type: "integer", default: 25, minimum: 1, maximum: 250 },
        ...PAYMENT_PROPS
      }
    }
  },
  {
    name: "scrape_app_reviews",
    description: "Extract mobile app user reviews, star ratings, and version metadata from Google Play Store and Apple iOS App Store (Zero-PII).",
    actor: "brandofsacrifice~google-play-reviews-scraper",
    v1Path: (a) => `/v1/app-reviews?appId=${encodeURIComponent(a.appIdOrUrl || "com.spotify.music")}&country=${encodeURIComponent(a.country || "us")}`,
    inputSchema: {
      type: "object",
      required: ["appIdOrUrl"],
      properties: {
        appIdOrUrl: { type: "string", description: "Android package ID (e.g. com.spotify.music) or numeric Apple iOS App ID" },
        country: { type: "string", default: "us", description: "2-letter country code" },
        maxReviews: { type: "integer", default: 25, minimum: 1, maximum: 250 },
        ...PAYMENT_PROPS
      }
    }
  },
  {
    name: "scrape_sec_edgar_filings",
    description: "Extract real-time SEC EDGAR corporate filings (10-K, 10-Q, 8-K, Form 4) across all 10,000+ US public tickers or 10-digit CIKs (Zero-PII).",
    actor: null,
    v1Path: (a) => `/v1/sec-filings?tickerOrCik=${encodeURIComponent(a.tickerOrCik || "NVDA")}${a.form ? `&form=${encodeURIComponent(a.form)}` : ""}`,
    inputSchema: {
      type: "object",
      required: ["tickerOrCik"],
      properties: {
        tickerOrCik: { type: "string", description: "Any US stock ticker (e.g. NVDA, AAPL, RKLB, RDDT, SOFI) or 10-digit CIK" },
        form: { type: "string", description: "Optional SEC form filter (e.g. 10-K, 10-Q, 8-K, 4)" },
        maxFilings: { type: "integer", default: 25, minimum: 1, maximum: 100 },
        ...PAYMENT_PROPS
      }
    }
  }
];

function tryDecodeB64Json(b64) {
  if (!b64) return null;
  try {
    return JSON.parse(Buffer.from(b64, "base64").toString("utf8"));
  } catch {
    return null;
  }
}

function normalizePaymentHeader(payInput) {
  if (!payInput) return "";
  if (typeof payInput === "object") {
    return Buffer.from(JSON.stringify(payInput), "utf8").toString("base64");
  }
  const s = String(payInput).trim();
  if (s.startsWith("{")) {
    return Buffer.from(s, "utf8").toString("base64");
  }
  return s;
}

async function handleToolCall(name, args = {}, meta = {}) {
  const tool = TOOLS.find((t) => t.name === name);
  if (!tool) throw new Error(`Unknown tool: ${name}`);

  const cleanArgs = { ...args };
  const isDemo = Boolean(cleanArgs.demo === true);
  const rawPay = (meta && meta["x402/payment"]) || cleanArgs.paymentSignature || ENV_PAYMENT_SIG || "";
  const paySig = normalizePaymentHeader(rawPay);
  delete cleanArgs.demo;
  delete cleanArgs.paymentSignature;

  // Mode 1: Standard x402 V2 EIP-3009 Payment (`_meta["x402/payment"]` or `paymentSignature`)
  if (paySig) {
    const paidRes = await fetch(`${X402_BASE}${tool.v1Path(cleanArgs)}`, {
      headers: { "Accept": "application/json", "PAYMENT-SIGNATURE": paySig }
    });
    const paidData = await paidRes.json().catch(() => ({}));
    const settlement = tryDecodeB64Json(paidRes.headers.get("PAYMENT-RESPONSE"));
    const reqChallenge = tryDecodeB64Json(paidRes.headers.get("PAYMENT-REQUIRED"));
    if (paidRes.status === 402 && reqChallenge) {
      return {
        isError: true,
        structuredContent: reqChallenge,
        content: [{ type: "text", text: JSON.stringify(reqChallenge) }]
      };
    }
    if (!paidRes.ok) {
      return {
        isError: true,
        content: [{ type: "text", text: JSON.stringify(paidData) }]
      };
    }
    return {
      content: [{ type: "text", text: JSON.stringify({ mode: "x402-v2-paid", ...paidData }, null, 2) }],
      ...(settlement ? { _meta: { "x402/payment-response": settlement } } : {})
    };
  }

  // Mode 2: Authenticated Apify Pay-Per-Event run (for the 5 publicly published Apify Store Actors)
  if (!isDemo && APIFY_TOKEN && tool.actor) {
    const url = `https://api.apify.com/v2/acts/${tool.actor}/run-sync-get-dataset-items?token=${encodeURIComponent(APIFY_TOKEN)}`;
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(cleanArgs)
    });
    if (!res.ok) {
      throw new Error(`Apify run failed with HTTP ${res.status}`);
    }
    const data = await res.json();
    return {
      content: [{ type: "text", text: JSON.stringify({ mode: "apify-ppe-paid", actor: tool.actor, count: Array.isArray(data) ? data.length : 0, items: data }, null, 2) }]
    };
  }

  // Mode 3: Explicit Free Demo Preview (`demo: true`)
  if (isDemo) {
    const demoRes = await fetch(`${X402_BASE}${tool.v1Path(cleanArgs)}&demo=1`);
    const demoData = await demoRes.json();
    return {
      content: [{ type: "text", text: JSON.stringify({ mode: "demo-preview-3-items", ...demoData }, null, 2) }]
    };
  }

  // Mode 4: Official x402 V2 MCP Transport `PaymentRequired` Challenge (`isError: true` + `structuredContent`)
  const chalRes = await fetch(`${X402_BASE}${tool.v1Path(cleanArgs)}`);
  const prHeader = chalRes.headers.get("PAYMENT-REQUIRED") || "";
  const prDecoded = tryDecodeB64Json(prHeader) || (await chalRes.json().catch(() => ({ x402Version: 2, error: "Payment Required" })));
  return {
    isError: true,
    structuredContent: prDecoded,
    content: [{ type: "text", text: JSON.stringify(prDecoded) }]
  };
}

const rl = readline.createInterface({ input: process.stdin, terminal: false });
rl.on("line", async (line) => {
  if (!line.trim()) return;
  let msg;
  try { msg = JSON.parse(line); } catch { return; }
  const send = (result) => process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: msg.id, result }) + "\n");
  const sendErr = (code, message) => process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: msg.id, error: { code: -32000, message } }) + "\n");

  try {
    if (msg.method === "initialize") {
      send({
        protocolVersion: "2024-11-05",
        capabilities: { tools: {} },
        serverInfo: { name: "b2b-intel-mcp", version: "1.2.0" }
      });
    } else if (msg.method === "notifications/initialized") {
      return;
    } else if (msg.method === "ping") {
      send({});
    } else if (msg.method === "tools/list") {
      send({ tools: TOOLS.map(({ name, description, inputSchema }) => ({ name, description, inputSchema })) });
    } else if (msg.method === "tools/call") {
      const mcpResult = await handleToolCall(msg.params?.name, msg.params?.arguments || {}, msg.params?._meta || {});
      send(mcpResult);
    } else if (msg.id !== undefined) {
      send({});
    }
  } catch (err) {
    if (msg.id !== undefined) sendErr(-32000, String(err.message || err));
  }
});
