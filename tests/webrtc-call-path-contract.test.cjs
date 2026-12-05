const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");

const indexHtml = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

describe("WebRTC client signaling path contract (static checks only)", function () {
  it("keeps Friend Call on auto-ID calls with caller/callee identity", function () {
    assert.match(indexHtml, /var ref=db\.collection\("calls"\)\.doc\(\);activeCallRef=ref/);
    assert.match(indexHtml, /callerUid:me\.uid,calleeUid:uid,offer:/);
  });

  it("keeps Friend Call ICE writes and reads on opposite-side collections", function () {
    assert.match(indexHtml, /var candidates=ref\.collection\("callerCandidates"\)/);
    assert.match(indexHtml, /ref\.collection\("calleeCandidates"\)\.onSnapshot/);
  });

  it("keeps Couple Chat on its dedicated call prefix and room mode", function () {
    assert.match(indexHtml, /var callId=\("couple_"\+sessionId\)/);
    assert.match(indexHtml, /roomMode:"couple"/);
    assert.match(indexHtml, /collection\("rooms"\)\.doc\("couple_chat_room"\)/);
    assert.match(indexHtml, /collection\("messages"\)\.doc\("seats"\)/);
  });

  it("keeps Watch Party on its dedicated call prefix and room mode", function () {
    assert.match(indexHtml, /var callId=\("watch_"\+sessionId\)/);
    assert.match(indexHtml, /roomMode:"watch"/);
    assert.match(indexHtml, /collection\("rooms"\)\.doc\("watch_party"\)/);
  });

  it("keeps room-call ICE writes scoped to the local caller/callee side", function () {
    assert.match(indexHtml, /ref\.collection\(initiator\?"callerCandidates":"calleeCandidates"\)\.add/);
    assert.match(indexHtml, /ref\.collection\(initiator\?"calleeCandidates":"callerCandidates"\)\.onSnapshot/);
  });
});
