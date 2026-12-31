// temporary: reports which storage-related env vars this deployment can see (names only)
export default function handler(req, res) {
  const keys = Object.keys(process.env).filter((k) => /^(GEMINI|DATABASE|POSTGRES|NEON|KV|REDIS|BLOB|UPSTASH|SUPABASE)/i.test(k));
  res.status(200).json({ ok: true, build: "probe-1", keys, node: process.version, region: process.env.VERCEL_REGION || null });
}
