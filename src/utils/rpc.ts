// A read-only contract call through keyless public nodes, tried in order until
// one answers.
export async function ethCall(rpcUrls: string[], to: string, data: string): Promise<string> {
  let lastError: unknown;
  for (const rpcUrl of rpcUrls) {
    try {
      const response = await fetch(rpcUrl, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_call", params: [{ to, data }, "latest"] }),
        signal: AbortSignal.timeout(10_000),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const body = (await response.json()) as { result?: unknown; error?: { message?: string } };
      if (body.error) throw new Error(body.error.message ?? "RPC error");
      if (typeof body.result !== "string" || !/^0x[0-9a-fA-F]+$/.test(body.result)) {
        throw new Error("malformed eth_call result");
      }
      return body.result;
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError instanceof Error ? lastError : new Error("all RPC endpoints failed");
}
