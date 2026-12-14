import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const ROOT = path.resolve(import.meta.dirname, "..");

const EXPECTED_GROUPS = [
  "RAG & Retrieval",
  "Agents & MCP",
  "LLM Ops & Safety",
  "Real-time & Edge",
  "Space",
];

const REQUIRED_REPOS = [
  "production-grade-rag",
  "page_index",
  "rag-precision-bench",
  "rag-citation-verifier",
  "rag-rrf-reranker",
  "rag-chunk-drift-monitor",
  "vector-hnsw-lite",
  "mcp-sqlite-pageindex",
  "mcp-oauth-gateway",
  "mcp-rate-limit-proxy",
  "json-schema-tool-router",
  "multi-agent-swarm",
  "agent-eval-harness",
  "agent-memory-graph",
  "llm-structured-repair",
  "sql-agent-sandbox",
  "prompt-injection-shield",
  "llm-cost-guard",
  "semantic-cache-kv",
  "streaming-sse-parser",
  "event-dag-runner",
  "tabular-schema-harmonizer",
  "llm-eval-dataset-forge",
  "otel-llm-trace-collector",
  "llm-batch-scheduler",
  "webrtc-signaling-mesh",
  "voice-turn-engine",
  "edge-anomaly-engine",
  "iiot-telemetry-gateway",
  "robotics-ekf-slam",
  "orbital-tle-propagator",
  "conjunction-screener",
  "satellite-link-budget",
  "attitude-ekf-sim",
  "nasa-gpt",
  "nasa-autonav",
];

const BLOCKED_TERMS = [
  "YmVsbHdldGhlcg==",
  "Z29kZXpr",
  "bWVkYW50YQ==",
  "bGluZW9wcw==",
  "ZGhhc2hncmVlbg==",
].map((b64) => Buffer.from(b64, "base64").toString("utf8"));

test("oss-repos.json lists all 36 Open-Source R&D projects with valid descriptions and GitHub URLs", () => {
  const groups = JSON.parse(fs.readFileSync(path.join(ROOT, "oss-repos.json"), "utf8"));
  assert.deepEqual(
    groups.map((g) => g.group),
    EXPECTED_GROUPS
  );

  const seenNames = new Set();
  for (const group of groups) {
    assert.ok(Array.isArray(group.repos) && group.repos.length > 0, `Group ${group.group} must be non-empty`);
    for (const repo of group.repos) {
      assert.ok(typeof repo.name === "string" && repo.name.trim().length > 0);
      assert.ok(typeof repo.description === "string" && repo.description.trim().length > 10);
      assert.equal(repo.repoUrl, `https://github.com/kishore2797/${repo.name}`);
      seenNames.add(repo.name);
    }
  }

  for (const name of REQUIRED_REPOS) {
    assert.ok(seenNames.has(name), `Missing required repo in oss-repos.json: ${name}`);
  }
});

test("projects.json entries have valid titles, taglines, and kishore2797 GitHub URLs", () => {
  const projects = JSON.parse(fs.readFileSync(path.join(ROOT, "projects.json"), "utf8"));
  assert.ok(Array.isArray(projects) && projects.length > 0);
  for (const proj of projects) {
    assert.ok(typeof proj.title === "string" && proj.title.trim().length > 0);
    assert.ok(typeof proj.tagline === "string" && proj.tagline.trim().length > 0);
    assert.ok(
      typeof proj.repoUrl === "string" && proj.repoUrl.startsWith("https://github.com/kishore2797"),
      `Invalid repoUrl on ${proj.id}: ${proj.repoUrl}`
    );
  }
});

test("index.html includes Open-Source R&D section, upstream contributions note, and zero confidential terms", () => {
  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  assert.match(html, /id="oss-rd"/);
  assert.match(html, /id="oss-rd-grid"/);
  assert.match(html, /Open-source contributions/i);
  assert.match(html, /MCP Python SDK/);
  assert.match(html, /Starlette/);
  assert.match(html, /Skyfield/);
  assert.doesNotMatch(html, /merged PR/i);

  const filesToScan = ["index.html", "app.js", "styles.css", "projects.json", "oss-repos.json", "README.md"];
  for (const rel of filesToScan) {
    const content = fs.readFileSync(path.join(ROOT, rel), "utf8").toLowerCase();
    for (const term of BLOCKED_TERMS) {
      assert.equal(content.includes(term), false, `Confidential term '${term}' found in ${rel}`);
    }
  }
});
