export * from "../../../../imulab-backend/test/core/sessions/application-install/binding-policy.mjs?real";
export function poolOptions(approval, role, password) {
  return { host: `${globalThis.__QA.directory}/sock`, port: 5432, database: "postgres", user: role, password, max: 1, connectionTimeoutMillis: 5000, idleTimeoutMillis: 5000, query_timeout: 3000 };
}
export function sourceFor() {
  return { mode: "local-test", host: `${globalThis.__QA.directory}/sock`, port: 5432, database: "postgres", environment: "staging", projectRef: "rmypuzdijophgopiyixy",
    issuer: "https://rmypuzdijophgopiyixy.supabase.co/auth/v1", hookBodySha256: "52295ab0119ce9459fe70b8843ec7a83cfdf1ed441f3a8e13c78ccfdd0e03046" };
}
export function verifySocket(client) {
  if (client.__qa || !globalThis.__QA.onOwnerQuery) return; client.__qa = true;
  const original = client.query.bind(client);
  client.query = (...args) => { const sql = args[0]; globalThis.__QA.onOwnerQuery?.(sql, "before"); const result = original(...args); result?.then?.(() => globalThis.__QA.onOwnerQuery?.(sql, "after"), () => {}); return result; };
}
