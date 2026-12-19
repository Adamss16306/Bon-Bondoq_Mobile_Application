const { join } = require("node:path");
const { networkInterfaces } = require("node:os");
const { writeFileSync } = require("node:fs");
const { pathToFileURL } = require("node:url");
const { execFile } = require("node:child_process");
const { createInterface } = require("node:readline/promises");
const classroom = process.argv.includes("--classroom");

async function chooseAddress() {
  const choices = [];
  for (const [name, addresses] of Object.entries(networkInterfaces())) {
    for (const entry of addresses) {
      if (entry.family === "IPv4" && !entry.internal &&
        /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(entry.address)) {
        choices.push({ name, address: entry.address });
      }
    }
  }
  if (!choices.length) throw new Error("Connect to a trusted Wi-Fi network first.");
  if (choices.length === 1) return choices[0].address;
  const input = createInterface({input:process.stdin,output:process.stdout});
  try {
    choices.forEach(({name,address}, i) => console.log(i+1, name, address));
    const selection = await input.question("Select the Wi-Fi number: ");
    const network = choices[Number(selection)-1];
    if (!network) throw new Error("Unknown network");
    return network.address;
  } finally { input.close(); }
}

async function display(url) {
  const check = await fetch(url + "/api/health");
  if (!(await check.json()).ok) throw new Error("Server not ready");
  let target = url;
  if (classroom) {
    const qr = await require("./qr.cjs").toString(url, { margin: 4 });
    const path = join(process.env.BB_VOLUME, "classroom.html");
    writeFileSync(path, `<!doctype html><html lang="ar" dir="rtl">
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Bon &amp; Bondoq</title>
<style>
body{background:#17143f;color:#fff;margin:0;text-align:center;font:18px/1.6 Tahoma,Arial,sans-serif}
main{padding:5vh 1rem}b{color:#edcc86;letter-spacing:3px}h1{font-size:clamp(22px,4vw,36px);margin:10px 0}
svg{width:min(90vw,52vh);background:white;border-radius:16px}
a{color:#edcc86;display:block;font:22px/2 monospace}
</style>
<main><b dir="ltr">BON &amp; BONDOQ</b><h1>امسح الرمز لتجربة التطبيق</h1>
<p>اتصل بنفس شبكة الواي فاي، ثم افتح الكاميرا على هاتفك.</p>
${qr}<a dir="ltr" href="${url}">${url}</a>
<p>استخدم بيانات وهمية فقط. اترك نافذة التشغيل مفتوحة طوال العرض.</p>
</main></html>`);
    target = pathToFileURL(path).href;
  }
  if (process.env.BB_NO_BROWSER !== "1") {
    execFile(join(process.env.SystemRoot, "System32", "rundll32.exe"),
      ["url.dll,FileProtocolHandler", target], error => {
        if (error) console.log("Open " + target);
      });
  }
}

async function main() {
  process.env.HOST = classroom ? await chooseAddress() : "127.0.0.1";
  process.env.PORT = classroom ? "8766" : "8765";
  process.env.BB_VOLUME = join(process.env.LOCALAPPDATA, "Bon-Bondoq", classroom ? "classroom" : "data");
  require("./server.cjs");
  await display("http://" + process.env.HOST + ":" + process.env.PORT);
}

main().catch(error => {
  console.error(error.message);
  process.exit(1);
});
