import { MongoClient } from "mongodb";

let usersIndexPromise;

export async function getUsersCollection() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("Missing required MONGODB_URI environment variable.");

  if (!globalThis.fuelfitMongoClientPromise) {
    const client = new MongoClient(uri, { serverSelectionTimeoutMS: 10_000 });
    globalThis.fuelfitMongoClientPromise = client.connect().catch(error => {
      delete globalThis.fuelfitMongoClientPromise;
      throw error;
    });
  }

  const client = await globalThis.fuelfitMongoClientPromise;
  const database = client.db(process.env.MONGODB_DB || "fuelfit");
  const users = database.collection("users");
  if (!usersIndexPromise) {
    usersIndexPromise = users.createIndex(
      { usernameNormalized: 1 },
      { unique: true, name: "username_normalized_unique" }
    ).catch(error => {
      usersIndexPromise = undefined;
      throw error;
    });
  }
  await usersIndexPromise;
  return users;
}
