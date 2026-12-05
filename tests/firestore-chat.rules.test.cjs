const fs = require("node:fs");
const path = require("node:path");
const { initializeTestEnvironment, assertSucceeds, assertFails } =
  require("@firebase/rules-unit-testing");
const { doc, getDoc, setDoc, updateDoc, serverTimestamp } = require("firebase/firestore");

const projectId = "demo-chatpro-chat-tests";
let env;
const roomId = "userA_userB";
const requestPath = "friend_requests/userA_userB";

async function seedAcceptedPair() {
  await env.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), requestPath), {
      senderUid: "userA", receiverUid: "userB", status: "accepted",
      updatedAt: new Date()
    });
  });
}

async function createRoomAs(uid) {
  const db = env.authenticatedContext(uid).firestore();
  await setDoc(doc(db, "rooms", roomId), {
    members: ["userA", "userB"], roomType: "private", updatedAt: serverTimestamp()
  });
}

describe("ChatPro isolated private-chat Rules candidate", function () {
  this.timeout(15000);

  before(async () => {
    env = await initializeTestEnvironment({
      projectId,
      firestore: {
        host: process.env.FIRESTORE_EMULATOR_HOST?.split(":")[0] || "127.0.0.1",
        port: Number(process.env.FIRESTORE_EMULATOR_HOST?.split(":")[1] || 8080),
        rules: fs.readFileSync(path.join(__dirname, "firestore-chat.rules"), "utf8")
      }
    });
  });

  beforeEach(async () => { await env.clearFirestore(); });
  after(async () => { if (env) await env.cleanup(); });

  it("denies unauthenticated reads of a private room", async () => {
    await seedAcceptedPair();
    await createRoomAs("userA");
    await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), "rooms", roomId)));
  });

  it("allows only a participant to read the private room", async () => {
    await seedAcceptedPair();
    await createRoomAs("userA");
    await assertSucceeds(getDoc(doc(env.authenticatedContext("userB").firestore(), "rooms", roomId)));
    await assertFails(getDoc(doc(env.authenticatedContext("userC").firestore(), "rooms", roomId)));
  });

  it("allows a user to create a pending request as themself", async () => {
    const db = env.authenticatedContext("userA").firestore();
    await assertSucceeds(setDoc(doc(db, requestPath), {
      senderUid: "userA", receiverUid: "userB", status: "pending", updatedAt: serverTimestamp()
    }));
  });

  it("denies a forged friend-request sender", async () => {
    const db = env.authenticatedContext("userA").firestore();
    await assertFails(setDoc(doc(db, requestPath), {
      senderUid: "userB", receiverUid: "userA", status: "pending", updatedAt: serverTimestamp()
    }));
  });

  it("denies unauthenticated, misaddressed, and extra-field friend requests", async () => {
    const unauthDb = env.unauthenticatedContext().firestore();
    const aDb = env.authenticatedContext("userA").firestore();
    const payload = {
      senderUid: "userA", receiverUid: "userB", status: "pending",
      updatedAt: serverTimestamp()
    };
    await assertFails(setDoc(doc(unauthDb, requestPath), payload));
    await assertFails(getDoc(doc(unauthDb, requestPath)));
    await assertFails(setDoc(doc(aDb, "friend_requests", "wrong_pair_id"), payload));
    await assertFails(setDoc(doc(aDb, requestPath), {...payload, admin: true}));
  });

  it("denies changing request identities, deleting, and accepting twice", async () => {
    await env.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), requestPath), {
        senderUid: "userA", receiverUid: "userB", status: "pending", updatedAt: new Date()
      });
    });
    const bDb = env.authenticatedContext("userB").firestore();
    const ref = doc(bDb, requestPath);
    await assertFails(updateDoc(ref, {
      senderUid: "userC", status: "accepted", updatedAt: serverTimestamp()
    }));
    await assertFails(updateDoc(ref, {
      status: "accepted", updatedAt: serverTimestamp(), unexpected: "field"
    }));
    await assertSucceeds(updateDoc(ref, {
      status: "accepted", updatedAt: serverTimestamp(), acceptedAt: serverTimestamp()
    }));
    await assertFails(updateDoc(ref, {
      status: "rejected", updatedAt: serverTimestamp()
    }));
    const { deleteDoc } = require("firebase/firestore");
    await assertFails(deleteDoc(ref));
  });

  it("allows only the receiver to accept a pending request", async () => {
    await env.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), requestPath), {
        senderUid: "userA", receiverUid: "userB", status: "pending", updatedAt: new Date()
      });
    });
    const receiverDb = env.authenticatedContext("userB").firestore();
    await assertSucceeds(updateDoc(doc(receiverDb, requestPath), {
      status: "accepted", updatedAt: serverTimestamp(), acceptedAt: serverTimestamp()
    }));
  });

  it("denies the sender or an unrelated user accepting a request", async () => {
    await env.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), requestPath), {
        senderUid: "userA", receiverUid: "userB", status: "pending", updatedAt: new Date()
      });
    });
    const senderDb = env.authenticatedContext("userA").firestore();
    const outsiderDb = env.authenticatedContext("userC").firestore();
    await assertFails(updateDoc(doc(senderDb, requestPath), {
      status: "accepted", updatedAt: serverTimestamp()
    }));
    await assertFails(updateDoc(doc(outsiderDb, requestPath), {
      status: "accepted", updatedAt: serverTimestamp()
    }));
  });

  it("allows a participant to create a bounded message as themself", async () => {
    await seedAcceptedPair();
    await createRoomAs("userA");
    const db = env.authenticatedContext("userA").firestore();
    await assertSucceeds(setDoc(doc(db, "rooms", roomId, "messages", "m1"), {
      senderId: "userA", text: "Hello", createdAt: serverTimestamp()
    }));
  });

  it("allows only the message recipient to add delivery and read timestamps", async () => {
    await seedAcceptedPair();
    await createRoomAs("userA");
    const aDb = env.authenticatedContext("userA").firestore();
    const bDb = env.authenticatedContext("userB").firestore();
    const cDb = env.authenticatedContext("userC").firestore();
    const messageA = doc(aDb, "rooms", roomId, "messages", "receipt");
    const messageB = doc(bDb, "rooms", roomId, "messages", "receipt");

    await assertSucceeds(setDoc(messageA, {
      senderId: "userA", text: "Hello", createdAt: serverTimestamp()
    }));
    await assertSucceeds(updateDoc(messageB, {deliveredAt: serverTimestamp()}));
    await assertSucceeds(updateDoc(messageB, {readAt: serverTimestamp()}));

    await assertFails(updateDoc(messageA, {readAt: serverTimestamp()}));
    await assertFails(updateDoc(doc(cDb, "rooms", roomId, "messages", "receipt"), {
      readAt: serverTimestamp()
    }));
    await assertFails(updateDoc(messageB, {text: "Tampered"}));
    await assertFails(updateDoc(messageB, {senderId: "userB"}));
    const { deleteDoc } = require("firebase/firestore");
    await assertFails(deleteDoc(messageB));
  });

  it("allows a status owner and an explicitly visible viewer to read", async () => {
    await env.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), "statuses", "s1"), {
        uid: "userA", visibleTo: ["userB"], name: "A", text: "Hello",
        mediaUrl: "", mediaType: "text", createdAt: new Date()
      });
    });
    await assertSucceeds(getDoc(doc(env.authenticatedContext("userA").firestore(), "statuses", "s1")));
    await assertSucceeds(getDoc(doc(env.authenticatedContext("userB").firestore(), "statuses", "s1")));
    await assertFails(getDoc(doc(env.authenticatedContext("userC").firestore(), "statuses", "s1")));
    await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), "statuses", "s1")));
  });

  it("allows own status creation with at most 100 visible UIDs", async () => {
    const db = env.authenticatedContext("userA").firestore();
    await assertSucceeds(setDoc(doc(db, "statuses", "own"), {
      uid: "userA", visibleTo: ["userB"], name: "A", text: "Hello",
      mediaUrl: "", mediaType: "text", createdAt: serverTimestamp()
    }));
    await assertFails(setDoc(doc(db, "statuses", "too-many"), {
      uid: "userA", visibleTo: Array.from({length: 101}, (_, i) => "u" + i),
      name: "A", text: "Hello", mediaUrl: "", mediaType: "text",
      createdAt: serverTimestamp()
    }));
  });

  it("denies unauthenticated status creation, non-list visibility, and unexpected fields", async () => {
    const unauthDb = env.unauthenticatedContext().firestore();
    const ownDb = env.authenticatedContext("userA").firestore();
    await assertFails(setDoc(doc(unauthDb, "statuses", "unauth"), {
      uid: "userA", visibleTo: [], name: "A", text: "Hello",
      mediaUrl: "", mediaType: "text", createdAt: serverTimestamp()
    }));
    await assertFails(setDoc(doc(ownDb, "statuses", "not-list"), {
      uid: "userA", visibleTo: "userB", name: "A", text: "Hello",
      mediaUrl: "", mediaType: "text", createdAt: serverTimestamp()
    }));
    await assertFails(setDoc(doc(ownDb, "statuses", "extra-field"), {
      uid: "userA", visibleTo: [], name: "A", text: "Hello",
      mediaUrl: "", mediaType: "text", createdAt: serverTimestamp(),
      admin: true
    }));
  });

  it("denies forged status ownership and status edits/deletes", async () => {
    const db = env.authenticatedContext("userA").firestore();
    await assertFails(setDoc(doc(db, "statuses", "forged"), {
      uid: "userB", visibleTo: [], name: "A", text: "Hello",
      mediaUrl: "", mediaType: "text", createdAt: serverTimestamp()
    }));
    await env.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), "statuses", "fixed"), {
        uid: "userA", visibleTo: [], name: "A", text: "Hello",
        mediaUrl: "", mediaType: "text", createdAt: new Date()
      });
    });
    await assertFails(updateDoc(doc(db, "statuses", "fixed"), {text: "Edited"}));
    const { deleteDoc } = require("firebase/firestore");
    await assertFails(deleteDoc(doc(db, "statuses", "fixed")));
  });

  it("denies forged sender IDs, oversized text, and outsider messages", async () => {
    await seedAcceptedPair();
    await createRoomAs("userA");
    const aDb = env.authenticatedContext("userA").firestore();
    const cDb = env.authenticatedContext("userC").firestore();
    await assertFails(setDoc(doc(aDb, "rooms", roomId, "messages", "forged"), {
      senderId: "userB", text: "Hello", createdAt: serverTimestamp()
    }));
    await assertFails(setDoc(doc(aDb, "rooms", roomId, "messages", "long"), {
      senderId: "userA", text: "x".repeat(2001), createdAt: serverTimestamp()
    }));
    await assertFails(setDoc(doc(cDb, "rooms", roomId, "messages", "outsider"), {
      senderId: "userC", text: "Hello", createdAt: serverTimestamp()
    }));
  });
});