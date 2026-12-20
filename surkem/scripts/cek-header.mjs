const targetUrl = process.argv[2] || "http://localhost:3000";

const headersToCheck = [
  "content-security-policy",
  "x-frame-options",
  "x-content-type-options",
  "referrer-policy",
  "permissions-policy",
  "strict-transport-security",
];

async function main() {
  const res = await fetch(targetUrl, { redirect: "manual" });
  console.log(`Target: ${targetUrl} (HTTP ${res.status})`);
  for (const name of headersToCheck) {
    const val = res.headers.get(name);
    console.log(`${name}: ${val ?? "(tidak ada)"}`);
  }
}

main().catch((err) => {
  console.error("Gagal memeriksa header:", err.message);
  process.exitCode = 1;
});
