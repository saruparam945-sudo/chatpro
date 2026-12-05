const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");

const indexHtml = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

describe("WebRTC client signaling path contract (static checks only)", function () {
  it("keeps Friend Call on auto-ID calls with caller/callee identity", function () {
    assert.match(indexHtml, /var ref=db\.collection\("calls"\)\.doc\(\);activeCallRef=ref/);
    expect(indexHtml).to.match(/callerUid:me\.uid,calleeUid:uid,offer:/);
  });

  it("keeps Friend Call ICE writes and reads on opposite-side collections", function () {
    expect(indexHtml).to.match(/var candidates=ref\.collection\("callerCandidates"\)/);
    expect(indexHtml).to.match(/ref\.collection\("calleeCandidates"\)\.onSnapshot/);
  });

  it("keeps Couple Chat on its dedicated call prefix and room mode", function () {
    expect(indexHtml).to.match(/var callId=\("couple_"\+sessionId\)/);
    expect(indexHtml).to.match(/roomMode:"couple"/);
    expect(indexHtml).to.match(/collection\("rooms"\)\.doc\("couple_chat_room"\)/);
    expect(indexHtml).to.match(/collection\("messages"\)\.doc\("seats"\)/);
  });

  it("keeps Watch Party on its dedicated call prefix and room mode", function () {
    expect(indexHtml).to.match(/var callId=\("watch_"\+sessionId\)/);
    expect(indexHtml).to.match(/roomMode:"watch"/);
    expect(indexHtml).to.match(/collection\("rooms"\)\.doc\("watch_party"\)/);
  });

  it("keeps room-call ICE writes scoped to the local caller/callee side", function () {
    expect(indexHtml).to.match(/ref\.collection\(initiator\?"callerCandidates":"calleeCandidates"\)\.add/);
    expect(indexHtml).to.match(/ref\.collection\(initiator\?"calleeCandidates":"callerCandidates"\)\.onSnapshot/);
  });
});
