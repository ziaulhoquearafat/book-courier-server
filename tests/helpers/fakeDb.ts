import { ObjectId } from "mongodb";

// A small in-memory stand-in for the MongoDB collections, covering only the
// queries and updates this server uses. Tests run without a real database.

type Doc = Record<string, unknown>;

const getPath = (doc: unknown, path: string): unknown =>
  path.split(".").reduce<unknown>((value, key) => {
    if (Array.isArray(value)) return value.map((item) => (item as Doc)?.[key]);
    return (value as Doc | undefined)?.[key];
  }, doc);

const same = (a: unknown, b: unknown): boolean => {
  if (a instanceof ObjectId || b instanceof ObjectId)
    return String(a) === String(b);
  return a === b;
};

const isOperatorObject = (value: unknown): value is Doc =>
  !!value &&
  typeof value === "object" &&
  !(value instanceof ObjectId) &&
  Object.keys(value).some((key) => key.startsWith("$"));

export const matches = (doc: Doc, filter: Doc = {}): boolean =>
  Object.entries(filter).every(([key, condition]) => {
    const value = getPath(doc, key);
    const has = (x: unknown) =>
      Array.isArray(value) ? value.some((v) => same(v, x)) : same(value, x);

    if (isOperatorObject(condition)) {
      if ("$ne" in condition) return !has(condition.$ne);
      if ("$in" in condition)
        return (condition.$in as unknown[]).some((x) => has(x));
      if ("$regex" in condition)
        return new RegExp(
          condition.$regex as string,
          condition.$options as string | undefined
        ).test(String(value ?? ""));
      throw new Error(`fakeDb: unsupported operator in ${JSON.stringify(condition)}`);
    }
    return has(condition);
  });

const sortDocs = (docs: Doc[], sort: Record<string, 1 | -1>): Doc[] => {
  const entries = Object.entries(sort);
  if (!entries.length) return docs;
  return [...docs].sort((a, b) => {
    for (const [key, dir] of entries) {
      const x = getPath(a, key) as number | string | Date;
      const y = getPath(b, key) as number | string | Date;
      if (x < y) return -dir;
      if (x > y) return dir;
    }
    return 0;
  });
};

export class FakeCollection {
  docs: Doc[] = [];
  indexes: { keys: Doc; options: Doc }[] = [];

  constructor(
    public collectionName: string,
    // Field groups that must be unique, like the server's unique indexes
    private unique: string[][] = []
  ) {}

  async createIndex(keys: Doc, options: Doc = {}) {
    this.indexes.push({ keys, options });
    return "ok";
  }

  async findOne(filter: Doc = {}) {
    return this.docs.find((doc) => matches(doc, filter)) ?? null;
  }

  find(filter: Doc = {}) {
    let result = this.docs.filter((doc) => matches(doc, filter));
    const cursor = {
      sort: (sort: Record<string, 1 | -1>) => {
        result = sortDocs(result, sort);
        return cursor;
      },
      skip: (n: number) => {
        result = result.slice(n);
        return cursor;
      },
      limit: (n: number) => {
        result = result.slice(0, n);
        return cursor;
      },
      toArray: async () => result,
    };
    return cursor;
  }

  async countDocuments(filter: Doc = {}) {
    return this.docs.filter((doc) => matches(doc, filter)).length;
  }

  async insertOne(doc: Doc) {
    for (const fields of this.unique) {
      const clash = this.docs.some((existing) =>
        fields.every((f) => same(existing[f], doc[f]))
      );
      if (clash) throw Object.assign(new Error("E11000 duplicate key"), { code: 11000 });
    }
    const _id = (doc._id as ObjectId) ?? new ObjectId();
    this.docs.push({ ...doc, _id });
    return { acknowledged: true, insertedId: _id };
  }

  async updateOne(filter: Doc, update: Doc) {
    const doc = this.docs.find((d) => matches(d, filter));
    if (doc) {
      Object.assign(doc, (update.$set as Doc) ?? {});
      for (const [key, value] of Object.entries((update.$push as Doc) ?? {})) {
        const list = (doc[key] as unknown[]) ?? [];
        list.push(value);
        doc[key] = list;
      }
    }
    const n = doc ? 1 : 0;
    return { acknowledged: true, matchedCount: n, modifiedCount: n, upsertedCount: 0, upsertedId: null };
  }

  async deleteOne(filter: Doc) {
    const index = this.docs.findIndex((d) => matches(d, filter));
    if (index >= 0) this.docs.splice(index, 1);
    return { acknowledged: true, deletedCount: index >= 0 ? 1 : 0 };
  }

  async deleteMany(filter: Doc) {
    const before = this.docs.length;
    this.docs = this.docs.filter((d) => !matches(d, filter));
    return { acknowledged: true, deletedCount: before - this.docs.length };
  }
}

export const createFakeDb = () => {
  const collections = {
    users: new FakeCollection("users", [["email"]]),
    books: new FakeCollection("books"),
    orders: new FakeCollection("orders"),
    payments: new FakeCollection("payments", [["transactionId"]]),
    wishlist: new FakeCollection("wishlist", [["userEmail", "bookId"]]),
  };
  const reset = () => {
    for (const c of Object.values(collections)) c.docs = [];
  };
  return { collections, reset };
};
