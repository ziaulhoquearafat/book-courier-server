import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../src/app";
import { addUser, auth, db } from "./helpers/mocks";

describe("POST /users", () => {
  it("creates a user with role 'user', ignoring a role sent by the client", async () => {
    const res = await request(app)
      .post("/users")
      .send({ email: "new@test.com", name: "New", role: "admin" });
    expect(res.status).toBe(200);
    expect(res.body.insertedId).toBeTruthy();
    expect(db.users.docs[0]).toMatchObject({ email: "new@test.com", role: "user" });
  });

  it("requires an email", async () => {
    const res = await request(app).post("/users").send({ name: "No email" });
    expect(res.status).toBe(400);
  });

  it("does not create the same user twice", async () => {
    await addUser("dup@test.com");
    const res = await request(app).post("/users").send({ email: "dup@test.com" });
    expect(res.body).toEqual({ message: "User already exists", insertedId: null });
    expect(db.users.docs).toHaveLength(1);
  });
});

describe("GET /users/:email/role", () => {
  it("returns the signed-in user's role", async () => {
    await addUser("lib@test.com", "librarian");
    const res = await request(app).get("/users/lib@test.com/role").set(auth("lib@test.com"));
    expect(res.body).toEqual({ role: "librarian" });
  });

  it("refuses another user's role", async () => {
    const res = await request(app).get("/users/other@test.com/role").set(auth("me@test.com"));
    expect(res.status).toBe(403);
  });

  it("needs a valid token", async () => {
    expect((await request(app).get("/users/a@test.com/role")).status).toBe(401);
    expect(
      (await request(app).get("/users/a@test.com/role").set(auth("invalid"))).status
    ).toBe(401);
  });
});

describe("PATCH /users/:id/role (admin)", () => {
  it("lets an admin set a valid role", async () => {
    await addUser("admin@test.com", "admin");
    const target = await addUser("u@test.com");
    const res = await request(app)
      .patch(`/users/${target._id}/role`)
      .set(auth("admin@test.com"))
      .send({ role: "librarian" });
    expect(res.status).toBe(200);
    expect(db.users.docs[1].role).toBe("librarian");
  });

  it("rejects an unknown role", async () => {
    await addUser("admin@test.com", "admin");
    const target = await addUser("u@test.com");
    const res = await request(app)
      .patch(`/users/${target._id}/role`)
      .set(auth("admin@test.com"))
      .send({ role: "superking" });
    expect(res.status).toBe(400);
  });

  it("rejects a malformed id with 400", async () => {
    await addUser("admin@test.com", "admin");
    const res = await request(app)
      .patch("/users/xyz/role")
      .set(auth("admin@test.com"))
      .send({ role: "user" });
    expect(res.status).toBe(400);
  });

  it("is admin-only", async () => {
    await addUser("u@test.com");
    const res = await request(app)
      .patch(`/users/${"a".repeat(24)}/role`)
      .set(auth("u@test.com"))
      .send({ role: "admin" });
    expect(res.status).toBe(403);
  });
});
