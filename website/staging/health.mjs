import http from "node:http";
import https from "node:https";

const secure = new URL(process.env.STAGING_ORIGIN).hostname === "localhost";
const request = (secure ? https : http).get({
  hostname: "127.0.0.1", port: 4321, path: "/_staging/health",
  ...(secure ? { rejectUnauthorized: false } : {}),
  auth: "preview:" + process.env.STAGING_ACCESS_PASSWORD
}, response => {
  response.resume();
  if (response.statusCode !== 204) process.exitCode = 1;
});
request.on("error", () => { process.exitCode = 1; });
