import { readdirSync, readFileSync } from "fs";
import path from "path";
import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../src/app";
import { documentedRoutes } from "../src/docs/openapi";

// Every route the routers define, read from src/routes/*.routes.ts
const definedRoutes = () => {
  const dir = path.join(__dirname, "../src/routes");
  const found: string[] = [];
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".routes.ts") && f !== "docs.routes.ts")) {
    const source = readFileSync(path.join(dir, file), "utf8");
    for (const m of source.matchAll(/router\.(get|post|patch|delete)\("([^"]+)"/g))
      found.push(`${m[1].toUpperCase()} ${m[2].replace(/:(\w+)/g, "{$1}")}`);
  }
  return found.sort();
};

describe("API docs", () => {
  it("list exactly the routes the server has", () => {
    expect([...documentedRoutes].sort()).toEqual(definedRoutes());
  });

  it("serve a valid-looking OpenAPI document", async () => {
    const res = await request(app).get("/openapi.json");
    expect(res.status).toBe(200);
    expect(res.body.openapi).toBe("3.1.0");
    expect(Object.keys(res.body.paths)).toHaveLength(new Set(documentedRoutes.map((r) => r.split(" ")[1])).size);
    // Request bodies come from the zod schemas
    const addBook = res.body.paths["/books"].post.requestBody.content["application/json"].schema;
    expect(addBook.required).toEqual(expect.arrayContaining(["title", "author", "price", "image"]));
    expect(res.body.paths["/my-orders"].get.security).toEqual([{ firebaseIdToken: [] }]);
    expect(res.body.paths["/books"].get.security).toBeUndefined();
  });

  it("serve the Swagger UI page with a CSP that allows only its CDN", async () => {
    const page = await request(app).get("/api-docs");
    expect(page.status).toBe(200);
    expect(page.text).toContain("swagger-ui-bundle.js");
    expect(page.headers["content-security-policy"]).toContain("script-src 'self' https://cdn.jsdelivr.net");
    expect(page.headers["content-security-policy"]).not.toContain("'unsafe-eval'");
    const init = await request(app).get("/api-docs/init.js");
    expect(init.headers["content-type"]).toContain("javascript");
    // Other routes keep the strict policy
    expect((await request(app).get("/")).headers["content-security-policy"]).not.toContain("jsdelivr");
  });
});
