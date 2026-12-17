import { afterEach, describe, expect, it, vi } from "vitest";
import express from "express";
import request from "supertest";
import app from "../src/app";
import { createLimiter } from "../src/middlewares/security";
import { addOrder, auth } from "./helpers/mocks";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("Security headers (helmet)", () => {
  it("are sent on API responses", async () => {
    const res = await request(app).get("/");
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
    expect(res.headers["strict-transport-security"]).toBeTruthy();
    expect(res.headers["content-security-policy"]).toContain("default-src 'self'");
    expect(res.headers["x-powered-by"]).toBeUndefined();
  });
});

describe("Rate limiting", () => {
  it("answers 429 with the usual { message } once the limit is reached", async () => {
    vi.stubEnv("NODE_ENV", "development");
    const mini = express();
    mini.use(createLimiter({ limit: 2 }));
    mini.get("/", (_req, res) => {
      res.send("ok");
    });
    expect((await request(mini).get("/")).status).toBe(200);
    expect((await request(mini).get("/")).status).toBe(200);
    const blocked = await request(mini).get("/");
    expect(blocked.status).toBe(429);
    expect(blocked.body).toEqual({ message: "Too many requests, please try again later" });
    expect(blocked.headers["retry-after"]).toBeTruthy();
  });

  it("counts each visitor separately behind the Vercel proxy", async () => {
    vi.stubEnv("NODE_ENV", "development");
    const mini = express();
    mini.set("trust proxy", 1);
    mini.use(createLimiter({ limit: 1 }));
    mini.get("/", (_req, res) => {
      res.send("ok");
    });
    expect((await request(mini).get("/").set("X-Forwarded-For", "1.1.1.1")).status).toBe(200);
    expect((await request(mini).get("/").set("X-Forwarded-For", "2.2.2.2")).status).toBe(200);
    expect((await request(mini).get("/").set("X-Forwarded-For", "1.1.1.1")).status).toBe(429);
  });

  it("limits the payment routes to 30 per 15 minutes, with CORS headers on the 429", async () => {
    vi.stubEnv("NODE_ENV", "development");
    const order = await addOrder();
    const send = () =>
      request(app)
        .post("/create-checkout-session")
        .set(auth("user@test.com"))
        .set("Origin", "http://client.test")
        .set("X-Forwarded-For", "9.9.9.9")
        .send({ orderId: String(order._id) });
    for (let i = 0; i < 30; i++) expect((await send()).status).toBe(200);
    const blocked = await send();
    expect(blocked.status).toBe(429);
    expect(blocked.headers["access-control-allow-credentials"]).toBe("true");
  });
});
