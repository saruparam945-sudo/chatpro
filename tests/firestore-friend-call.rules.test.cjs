const fs = require("node:fs");
const path = require("node:path");
const { initializeTestEnvironment, assertSucceeds, assertFails } = require("@firebase/rules-unit-testing");
const { doc, setDoc, getDoc, updateDoc, addDoc, collection, serverTimestamp } = require("firebase/firestore");

const projectId = "demo-chatpro-friend-call";
const callId = "callAB";
const pairPath = "friend_requests/userA_userB";
let env;

async function seed() {
  await env.withSecurityRulesDisabled(async ctx => {
    const db = ctx.firestore();
    await setDoc(doc(db, pairPath), {
      senderUid: "userA", receiverUid: "userB", status: "accepted"
    });
    await setDoc(doc(db, "public_profiles", "userA"), { blockedUsers: [] });
    await setDoc(doc(db, "public_profiles", "userB"), { blockedUsers: [] });
  });
}
function callData() {
  return {
    callerUid: "userA", calleeUid: "userB",
    offer: { type: "offer", sdp: "test-offer-sdp" },
    status: "ringing", video: false, createdAt: serverTimestamp()
  };
}
async function seedCall() {
  await seed();
  await env.withSecurityRulesDisabled(async ctx => {
    await setDoc(doc(ctx.firestore(), "calls", callId), {
      callerUid: "userA", calleeUid: "userB",
      offer: { type: "offer", sdp: "test-offer-sdp" },
      status: "ringing", video: false, createdAt: new Date()
    });
  });
}
function candidate() {
  return { candidate: "candidate:test", sdpMid: "0", sdpMLineIndex: 0 };
}

describe("Friend Call isolated Firestore Rules candidate", function () {
  this.timeout(20000);
  before(async () => {
    env = await initializeTestEnvironment({
      projectId,
      firestore: {
        host: process.env.FIRESTORE_EMULATOR_HOST?.split(":")[0] || "127.0.0.1",
        port: Number(process.env.FIRESTORE_EMULATOR_HOST?.split(":")[1] || 8080),
        rules: fs.readFileSync(path.join(__dirname, "firestore-friend-call.rules"), "utf8")
      }
    });
  });
  beforeEach(async () => env.clearFirestore());
  after(async () => { if (env) await env.cleanup(); });

  it("allows a caller to create a call to an accepted, unblocked friend", async () => {
    await seed();
    const db = env.authenticatedContext("userA").firestore();
    await assertSucceeds(setDoc(doc(db, "calls", "newCall"), callData()));
  });
  it("denies unauthenticated, forged-caller, and non-friend call creation", async () => {
    await seed();
    const payload = callData();
    await assertFails(setDoc(doc(env.unauthenticatedContext().firestore(), "calls", "anon"), payload));
    await assertFails(setDoc(doc(env.authenticatedContext("userC").firestore(), "calls", "forged"), payload));
    await assertFails(setDoc(doc(env.authenticatedContext("userA").firestore(), "calls", "outsider"), {
      ...payload, calleeUid: "userC"
    }));
  });
  it("denies call creation when either participant has blocked the other", async () => {
    await seed();
    await env.withSecurityRulesDisabled(async ctx => {
      await updateDoc(doc(ctx.firestore(), "public_profiles", "userB"), { blockedUsers: ["userA"] });
    });
    await assertFails(setDoc(doc(env.authenticatedContext("userA").firestore(), "calls", "blocked"), callData()));
  });
  it("allows only the callee to answer or decline without changing immutable fields", async () => {
    await seedCall();
    const b = env.authenticatedContext("userB").firestore();
    const ref = doc(b, "calls", callId);
    await assertSucceeds(updateDoc(ref, {
      answer: { type: "answer", sdp: "test-answer-sdp" }, status: "answered"
    }));
    await assertFails(updateDoc(ref, { status: "declined" }));
  });
  it("denies caller/outsider answer, forged identity, and unrelated field changes", async () => {
    await seedCall();
    const a = env.authenticatedContext("userA").firestore();
    const c = env.authenticatedContext("userC").firestore();
    await assertFails(updateDoc(doc(a, "calls", callId), {
      answer: { type: "answer", sdp: "fake" }, status: "answered"
    }));
    await assertFails(updateDoc(doc(c, "calls", callId), { status: "ended" }));
    await assertFails(updateDoc(doc(env.authenticatedContext("userB").firestore(), "calls", callId), {
      callerUid: "userC", status: "answered", answer: { type: "answer", sdp: "fake" }
    }));
  });
  it("allows either participant to end an active call", async () => {
    await seedCall();
    await assertSucceeds(updateDoc(doc(env.authenticatedContext("userA").firestore(), "calls", callId), { status: "ended" }));
  });
  it("allows only caller to write caller ICE and callee to write callee ICE", async () => {
    await seedCall();
    const a = env.authenticatedContext("userA").firestore();
    const b = env.authenticatedContext("userB").firestore();
    await assertSucceeds(addDoc(collection(a, "calls", callId, "callerCandidates"), candidate()));
    await assertSucceeds(addDoc(collection(b, "calls", callId, "calleeCandidates"), candidate()));
    await assertFails(addDoc(collection(b, "calls", callId, "callerCandidates"), candidate()));
    await assertFails(addDoc(collection(a, "calls", callId, "calleeCandidates"), candidate()));
  });
  it("denies outsider and anonymous call/candidate access", async () => {
    await seedCall();
    await assertFails(getDoc(doc(env.authenticatedContext("userC").firestore(), "calls", callId)));
    await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), "calls", callId)));
    await assertFails(addDoc(collection(env.authenticatedContext("userC").firestore(), "calls", callId, "callerCandidates"), candidate()));
  });
});
