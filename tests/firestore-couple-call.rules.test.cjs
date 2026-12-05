const fs = require("node:fs");
const path = require("node:path");
const { initializeTestEnvironment, assertSucceeds, assertFails } = require("@firebase/rules-unit-testing");
const { doc, setDoc, getDoc, updateDoc, addDoc, collection, serverTimestamp } = require("firebase/firestore");

const projectId = "demo-chatpro-couple-call";
const sessionId = "userA_100__userB_200";
const callId = "couple_" + sessionId;
let env;

async function seedSeats() {
  await env.withSecurityRulesDisabled(async ctx => {
    await setDoc(doc(ctx.firestore(), "rooms", "couple_chat_room", "messages", "seats"), {
      type: "seats",
      seats: [
        { uid: "userA", joinedAt: 100 },
        { uid: "userB", joinedAt: 200 }
      ]
    });
  });
}
function baseCall() {
  return {
    roomMode: "couple", sessionId, callerUid: "userA", calleeUid: "userB",
    status: "connecting", video: false, createdAt: serverTimestamp()
  };
}
async function seedCall() {
  await seedSeats();
  await env.withSecurityRulesDisabled(async ctx => {
    await setDoc(doc(ctx.firestore(), "calls", callId), {
      roomMode: "couple", sessionId, callerUid: "userA", calleeUid: "userB",
      status: "connecting", video: false, createdAt: new Date()
    });
  });
}
function candidate() {
  return { candidate: "candidate:test", sdpMid: "0", sdpMLineIndex: 0, usernameFragment: "test" };
}

describe("Couple Chat isolated two-seat Firestore Rules candidate", function () {
  this.timeout(20000);
  before(async () => {
    env = await initializeTestEnvironment({
      projectId,
      firestore: {
        host: process.env.FIRESTORE_EMULATOR_HOST?.split(":")[0] || "127.0.0.1",
        port: Number(process.env.FIRESTORE_EMULATOR_HOST?.split(":")[1] || 8080),
        rules: fs.readFileSync(path.join(__dirname, "firestore-couple-call.rules"), "utf8")
      }
    });
  });
  beforeEach(async () => env.clearFirestore());
  after(async () => { if (env) await env.cleanup(); });

  it("allows the lower-UID seated member to create the couple voice session", async () => {
    await seedSeats();
    const db = env.authenticatedContext("userA").firestore();
    await assertSucceeds(setDoc(doc(db, "calls", callId), baseCall()));
  });

  it("denies anonymous, non-seated, wrong-mode, and mismatched session creation", async () => {
    await seedSeats();
    const payload = baseCall();
    await assertFails(setDoc(doc(env.unauthenticatedContext().firestore(), "calls", callId), payload));
    await assertFails(setDoc(doc(env.authenticatedContext("userC").firestore(), "calls", callId), payload));
    await assertFails(setDoc(doc(env.authenticatedContext("userA").firestore(), "calls", "friend_call"), payload));
    await assertFails(setDoc(doc(env.authenticatedContext("userA").firestore(), "calls", callId), { ...payload, roomMode: "watch" }));
  });

  it("denies session creation unless both UIDs occupy the two seats", async () => {
    await seedSeats();
    await env.withSecurityRulesDisabled(async ctx => {
      await setDoc(doc(ctx.firestore(), "rooms", "couple_chat_room", "messages", "seats"), {
        type: "seats", seats: [{ uid: "userA", joinedAt: 100 }, null]
      });
    });
    await assertFails(setDoc(doc(env.authenticatedContext("userA").firestore(), "calls", callId), baseCall()));
  });

  it("allows only the caller to add the initial offer", async () => {
    await seedCall();
    const caller = env.authenticatedContext("userA").firestore();
    await assertSucceeds(updateDoc(doc(caller, "calls", callId), {
      offer: { type: "offer", sdp: "couple-offer-sdp" }, status: "connecting"
    }));
    await assertFails(updateDoc(doc(env.authenticatedContext("userB").firestore(), "calls", callId), {
      offer: { type: "offer", sdp: "forged-offer" }, status: "connecting"
    }));
  });

  it("allows only the callee to answer the active offer", async () => {
    await seedCall();
    await env.withSecurityRulesDisabled(async ctx => {
      await updateDoc(doc(ctx.firestore(), "calls", callId), {
        offer: { type: "offer", sdp: "couple-offer-sdp" }
      });
    });
    const callee = env.authenticatedContext("userB").firestore();
    await assertSucceeds(updateDoc(doc(callee, "calls", callId), {
      answer: { type: "answer", sdp: "couple-answer-sdp" },
      calleeUid: "userB", status: "connected", answeredAt: serverTimestamp()
    }));
    await assertFails(updateDoc(doc(env.authenticatedContext("userC").firestore(), "calls", callId), {
      status: "ended", endedAt: serverTimestamp()
    }));
  });

  it("denies forged identity, malformed SDP, and unrelated call-field changes", async () => {
    await seedCall();
    const caller = env.authenticatedContext("userA").firestore();
    await assertFails(updateDoc(doc(caller, "calls", callId), {
      offer: { type: "answer", sdp: "wrong-type" }, status: "connecting"
    }));
    await assertFails(updateDoc(doc(caller, "calls", callId), {
      offer: { type: "offer", sdp: "valid" }, callerUid: "userC", status: "connecting"
    }));
    await assertFails(updateDoc(doc(caller, "calls", callId), {
      offer: { type: "offer", sdp: "valid" }, status: "connecting", video: true
    }));
  });

  it("allows either seated participant to end a connecting session", async () => {
    await seedCall();
    await assertSucceeds(updateDoc(doc(env.authenticatedContext("userA").firestore(), "calls", callId), {
      status: "ended", endedAt: serverTimestamp()
    }));
  });

  it("allows only each side to write its own ICE collection", async () => {
    await seedCall();
    const a = env.authenticatedContext("userA").firestore();
    const b = env.authenticatedContext("userB").firestore();
    await assertSucceeds(addDoc(collection(a, "calls", callId, "callerCandidates"), candidate()));
    await assertSucceeds(addDoc(collection(b, "calls", callId, "calleeCandidates"), candidate()));
    await assertFails(addDoc(collection(b, "calls", callId, "callerCandidates"), candidate()));
    await assertFails(addDoc(collection(a, "calls", callId, "calleeCandidates"), candidate()));
  });

  it("denies outsider and anonymous access to the signaling document and ICE", async () => {
    await seedCall();
    await assertFails(getDoc(doc(env.authenticatedContext("userC").firestore(), "calls", callId)));
    await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), "calls", callId)));
    await assertFails(addDoc(collection(env.authenticatedContext("userC").firestore(), "calls", callId, "callerCandidates"), candidate()));
  });
});
