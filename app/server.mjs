import { createServer } from "node:http";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { dirname, extname, join, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { compileRecording } from "./lib/compiler.mjs";
import { resumeRun, startRun } from "./lib/executor.mjs";
import { demoInvoices, getDemoInvoice } from "./lib/seed.mjs";

const appDir = dirname(fileURLToPath(import.meta.url));
const defaultRoot = resolve(appDir, "..");

const CONTENT_TYPES = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml"
};

async function readJson(path, fallback = null) {
  try {
    return JSON.parse(await readFile(path, "utf8"));
  } catch (error) {
    if (error.code === "ENOENT") return fallback;
    throw error;
  }
}

async function readBody(request) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > 1_000_000) throw new Error("Request body is too large.");
    chunks.push(chunk);
  }
  if (!chunks.length) return {};
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

function json(response, status, body) {
  response.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store"
  });
  response.end(JSON.stringify(body));
}

async function listRecentRuns(runsDir) {
  try {
    const files = (await readdir(runsDir)).filter((file) => file.endsWith(".json")).sort().reverse().slice(0, 8);
    return Promise.all(files.map((file) => readJson(join(runsDir, file))));
  } catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }
}

export function createOpsMirrorServer(options = {}) {
  const rootDir = resolve(options.rootDir ?? defaultRoot);
  const publicDir = join(rootDir, "app", "public");
  const dataDir = join(rootDir, "data");
  const recordingsDir = join(dataDir, "recordings");
  const workflowsDir = join(dataDir, "workflows");
  const runsDir = join(dataDir, "runs");
  const workflowPath = join(workflowsDir, "invoice-processing.json");
  const recordingPath = join(recordingsDir, "latest.json");

  async function ensureDirectories() {
    await Promise.all([
      mkdir(recordingsDir, { recursive: true }),
      mkdir(workflowsDir, { recursive: true }),
      mkdir(runsDir, { recursive: true })
    ]);
  }

  async function saveRun(run) {
    await ensureDirectories();
    await writeFile(join(runsDir, `${run.id}.json`), `${JSON.stringify(run, null, 2)}\n`, "utf8");
  }

  return createServer(async (request, response) => {
    try {
      const url = new URL(request.url, "http://127.0.0.1");

      if (request.method === "GET" && url.pathname === "/api/bootstrap") {
        const [workflow, recording, runs] = await Promise.all([
          readJson(workflowPath),
          readJson(recordingPath),
          listRecentRuns(runsDir)
        ]);
        return json(response, 200, { invoices: demoInvoices, workflow, recording, runs });
      }

      if (request.method === "POST" && url.pathname === "/api/recordings") {
        const body = await readBody(request);
        if (!Array.isArray(body.events) || body.events.length < 3) {
          return json(response, 400, { error: "Record at least three meaningful actions." });
        }
        const recording = {
          id: `recording-${Date.now()}`,
          name: body.name || "Recorded workflow",
          createdAt: new Date().toISOString(),
          source: "Ops Mirror guided recorder",
          events: body.events
        };
        await ensureDirectories();
        await writeFile(recordingPath, `${JSON.stringify(recording, null, 2)}\n`, "utf8");
        return json(response, 201, { recording });
      }

      if (request.method === "POST" && url.pathname === "/api/compile") {
        const recording = await readJson(recordingPath);
        if (!recording) return json(response, 404, { error: "No recording is available." });
        const workflow = compileRecording(recording);
        await ensureDirectories();
        await writeFile(workflowPath, `${JSON.stringify(workflow, null, 2)}\n`, "utf8");
        return json(response, 200, { workflow });
      }

      if (request.method === "POST" && url.pathname === "/api/runs") {
        const body = await readBody(request);
        const invoice = getDemoInvoice(body.invoiceId);
        const workflow = await readJson(workflowPath);
        if (!invoice) return json(response, 404, { error: "Unknown demo invoice." });
        if (!workflow) return json(response, 404, { error: "Compile a workflow first." });
        const run = startRun(workflow, invoice);
        await saveRun(run);
        return json(response, 201, { run });
      }

      const decisionMatch = request.method === "POST" && url.pathname.match(/^\/api\/runs\/([^/]+)\/decision$/);
      if (decisionMatch) {
        const body = await readBody(request);
        const workflow = await readJson(workflowPath);
        const runPath = join(runsDir, `${decisionMatch[1]}.json`);
        const existingRun = await readJson(runPath);
        if (!existingRun) return json(response, 404, { error: "Run not found." });
        const run = resumeRun(workflow, existingRun, body.decision);
        await saveRun(run);
        return json(response, 200, { run });
      }

      if (request.method !== "GET") return json(response, 404, { error: "Not found." });

      const relativePath = url.pathname === "/" ? "index.html" : decodeURIComponent(url.pathname.slice(1));
      const filePath = resolve(publicDir, relativePath);
      if (filePath !== publicDir && !filePath.startsWith(`${publicDir}${sep}`)) {
        return json(response, 403, { error: "Forbidden." });
      }
      try {
        const content = await readFile(filePath);
        response.writeHead(200, {
          "content-type": CONTENT_TYPES[extname(filePath)] ?? "application/octet-stream",
          "cache-control": "no-cache"
        });
        response.end(content);
      } catch (error) {
        if (error.code === "ENOENT") return json(response, 404, { error: "Not found." });
        throw error;
      }
    } catch (error) {
      json(response, 500, { error: error.message });
    }
  });
}

export async function startServer(options = {}) {
  const environmentPort = typeof process !== "undefined" ? process.env.PORT : undefined;
  const port = Number(options.port ?? environmentPort ?? 4173);
  const host = options.host ?? "127.0.0.1";
  const server = createOpsMirrorServer(options);
  await new Promise((resolvePromise, reject) => {
    server.once("error", reject);
    server.listen(port, host, resolvePromise);
  });
  const address = server.address();
  const url = `http://${host}:${address.port}`;
  console.log(`Ops Mirror is running at ${url}`);
  return { server, url };
}

const isDirect = typeof process !== "undefined" && process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;
if (isDirect) startServer();
