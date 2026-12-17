import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../src/app";

describe("App", () => {
  it("answers the ping route", async () => {
    const res = await request(app).get("/");
    expect(res.status).toBe(200);
    expect(res.text).toBe("Book Courier Server is Running");
  });

  it("returns JSON 404 for an unknown route", async () => {
    const res = await request(app).get("/no-such-route");
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ message: "Route not found" });
  });

  it("returns JSON 400 for a malformed JSON body", async () => {
    const res = await request(app)
      .post("/users")
      .set("Content-Type", "application/json")
      .send("{bad json");
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ message: "Invalid JSON body" });
  });
});
