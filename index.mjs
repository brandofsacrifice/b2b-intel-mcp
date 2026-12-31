#!/usr/bin/env node
/**
 * @brandofsacrifice/b2b-intel-mcp (v1.1.0)
 * Zero-dependency STDIO Model Context Protocol (MCP) JSON-RPC 2.0 server
 * supporting 3 verified access & payment modes:
 *   1. Standard x402 V2 Automatic Agent Payment: pass `paymentSignature` (Base64 x402 V2 EIP-3009 payload)
 *      or env `X402_PAYMENT_SIGNATURE` (or replay-locked `paymentTxHash`) -> 50 live Zero-PII records.
 *   2. Authenticated Apify Pay-Per-Event (`APIFY_TOKEN`): full paginated runs (up to 250 records, $1.50/1k).
 *   3. Free Instant Discovery (`?demo=1`): returns 3 live Zero-PII records + machine-readable x402 V2
 *      `PAYMENT-REQUIRED` terms so autonomous wallet agents can sign and retry in one round-trip.
 */
import readline from "node:readline";

const X402_BASE = process.env.B2B_INTEL_X402_URL || "https://hydra-x402.brandofsacrifice.workers.dev";
const APIFY_TOKEN = process.env.APIFY_TOKEN || "";
const ENV_PAYMENT_SIG = process.env.X402_PAYMENT_SIGNATURE || "";

const PAYMENT_PROPS = {
  paymentSignature: {
    type: "string",
    description: "Optional Base64-encoded x402 V2 PAYMENT-SIGNATURE header payload (EIP-3009 Base USDC 0.005) to unlock 50 live items without APIFY_TOKEN."
  },
  paymentTxHash: {
    type: "string",
    description: "Optional single-use Base Mainnet USDC Transfer txHash (0x..., >= 0.005 USDC to payTo, replay-locked) to unlock 50 live items."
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
        orgOrUrl: { type: "string", description: "Organization slug (e.g. linear, nvidia, salesforce, adobe)" },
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
    description: "Extract real-time SEC EDGAR corporate filings (10-K, 10-Q, 8-K, Form 4) with direct SEC Archives URLs by ticker or 10-digit CIK (Zero-PII; served via x402 V2 edge while Apify slot #6 awaits 30d quota unlock).",
    actor: null,
    v1Path: (a) => `/v1/sec-filings?tickerOrCik=${encodeURIComponent(a.tickerOrCik || "NVDA")}${a.form ? `&form=${encodeURIComponent(a.form)}` : ""}`,
    inputSchema: {
      type: "object",
      required: ["tickerOrCik"],
      properties: {
        tickerOrCik: { type: "string", description: "US stock ticker (e.g. NVDA, AAPL, MSFT, COIN) or 10-digit CIK" },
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

async function callTool(name, args = {}) {
  const tool = TOOLS.find((t) => t.name === name);
  if (!tool) throw new Error(`Unknown tool: ${name}`);

  const cleanArgs = { ...args };
  const paySig = (cleanArgs.paymentSignature || ENV_PAYMENT_SIG || "").trim();
  const payTx = (cleanArgs.paymentTxHash || "").trim();
  delete cleanArgs.paymentSignature;
  delete cleanArgs.paymentTxHash;

  // Mode 1: Standard x402 V2 PAYMENT-SIGNATURE (or replay-locked single-use X-PAYMENT-TX)
  if (paySig || payTx) {
    const hdrs = { "Accept": "application/json" };
    if (paySig) hdrs["PAYMENT-SIGNATURE"] = paySig;
    if (payTx) hdrs["X-PAYMENT-TX"] = payTx;
    const paidRes = await fetch(`${X402_BASE}${tool.v1Path(cleanArgs)}`, { headers: hdrs });
    const paidData = await paidRes.json().catch(() => ({}));
    const settlement = tryDecodeB64Json(paidRes.headers.get("PAYMENT-RESPONSE"));
    const reqChallenge = tryDecodeB64Json(paidRes.headers.get("PAYMENT-REQUIRED"));
    return {
      mode: paySig ? "x402-v2-paid" : "x402-tx-paid",
      httpStatus: paidRes.status,
      settlementResponse: settlement,
      ...(paidRes.status === 402 && reqChallenge ? { x402PaymentRequired: reqChallenge } : {}),
      ...paidData
    };
  }

  // Mode 2: Authenticated Apify Pay-Per-Event run (for the 5 publicly published Apify Store Actors)
  if (APIFY_TOKEN && tool.actor) {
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
    return { mode: "apify-ppe-paid", actor: tool.actor, count: Array.isArray(data) ? data.length : 0, items: data };
  }

  // Mode 3: Free 3-item demo preview + machine-readable x402 V2 PAYMENT-REQUIRED challenge for autonomous wallet agents
  const basePath = tool.v1Path(cleanArgs);
  const [demoRes, chalRes] = await Promise.all([
    fetch(`${X402_BASE}${basePath}&demo=1`),
    fetch(`${X402_BASE}${basePath}`)
  ]);
  const demoData = await demoRes.json();
  const prHeader = chalRes.headers.get("PAYMENT-REQUIRED") || "";
  const prDecoded = tryDecodeB64Json(prHeader) || (await chalRes.json().catch(() => null));

  return {
    mode: "demo-preview-3-items",
    ...demoData,
    x402V2ChallengeHeaderBase64: prHeader || undefined,
    x402PaymentRequired: prDecoded || undefined,
    paidUpgradeOptions: {
      x402V2AgentAutoPay: "Sign the EIP-3009 authorization in x402PaymentRequired.accepts[0] (0.005 Base USDC) and retry this tool with `paymentSignature` set to the Base64 PAYMENT-SIGNATURE payload for 50 live items.",
      apifyPayPerEvent: tool.actor
        ? `Set env APIFY_TOKEN for full runs (up to 250 items, $1.50/1,000 items) on https://apify.com/${tool.actor.replace("~", "/")}`
        : "SEC EDGAR full 50-item feed is available immediately via x402 V2 Base USDC ($0.005) at /v1/sec-filings (Apify Store slot #6 queued behind Apify's 5-Actor/30d starter cap)."
    }
  };
}

const rl = readline.createInterface({ input: process.stdin, terminal: false });
rl.on("line", async (line) => {
  if (!line.trim()) return;
  let msg;
  try { msg = JSON.parse(line); } catch { return; }
  const send = (result) => process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: msg.id, result }) + "\n");
  const sendErr = (code, message) => process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: msg.id, error: { code, message } }) + "\n");

  try {
    if (msg.method === "initialize") {
      send({
        protocolVersion: "2024-11-05",
        capabilities: { tools: {} },
        serverInfo: { name: "b2b-intel-mcp", version: "1.1.0" }
      });
    } else if (msg.method === "notifications/initialized") {
      return;
    } else if (msg.method === "ping") {
      send({});
    } else if (msg.method === "tools/list") {
      send({ tools: TOOLS.map(({ name, description, inputSchema }) => ({ name, description, inputSchema })) });
    } else if (msg.method === "tools/call") {
      const out = await callTool(msg.params?.name, msg.params?.arguments || {});
      send({ content: [{ type: "text", text: JSON.stringify(out, null, 2) }] });
    } else if (msg.id !== undefined) {
      send({});
    }
  } catch (err) {
    if (msg.id !== undefined) sendErr(-32000, String(err.message || err));
  }
});
