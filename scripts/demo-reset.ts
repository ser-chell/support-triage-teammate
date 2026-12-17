import { rmSync } from "node:fs";
import { execSync } from "node:child_process";
import { resolve } from "node:path";

function run(cmd: string): void {
  console.log(`\n$ ${cmd}`);
  execSync(cmd, { stdio: "inherit" });
}

console.log("Resetting local Agent SDK demo state (.demo-state/)...");
rmSync(resolve(process.cwd(), ".demo-state"), { recursive: true, force: true });

run("npm run check");
run("npm test");
run("npm run validate");

console.log("\nClean baseline verified. Start live server with: npm run dev");
