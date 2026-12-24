import { describe, expect, test } from "vitest";
import type { SDPCoordinates } from "../types/index.js";
import { packSDPData, parseSDP, rebuildSDP, unpackSDPData } from "./webrtc.js";

const FINGERPRINT =
  "a1b2c3d4e5f67890a1b2c3d4e5f67890a1b2c3d4e5f67890a1b2c3d4e5f67890";

describe("webrtc SDP packing and parsing", () => {
  test("packs and unpacks offer and answer with IPv4, IPv6, and hostname candidates", () => {
    const offer: SDPCoordinates = {
      t: "o",
      u: "ufrag123",
      p: "password1234567890123456",
      f: FINGERPRINT,
      c: [
        ["192.168.1.42", 54321],
        ["fe80::1", 6000],
        ["peer.local", 7000],
      ],
    };

    const packedOffer = packSDPData(offer);
    expect(packedOffer.length).toBeGreaterThan(20);
    expect(unpackSDPData(packedOffer)).toEqual(offer);

    const answer: SDPCoordinates = {
      t: "a",
      u: "short",
      p: "shortpwd",
      f: "a1b2",
      c: [["10.0.0.1", 1234]],
    };
    const packedAnswer = packSDPData(answer);
    const unpackedAnswer = unpackSDPData(packedAnswer);
    expect(unpackedAnswer?.t).toBe("a");
    expect(unpackedAnswer?.u).toBe("short");
    expect(unpackedAnswer?.p).toBe("shortpwd");
    expect(unpackedAnswer?.c).toEqual([["10.0.0.1", 1234]]);
  });

  test("handles empty or invalid inputs safely", () => {
    expect(
      packSDPData({ t: "o", u: "", p: "pwd", f: FINGERPRINT, c: [] }),
    ).toBe("");
    expect(unpackSDPData("")).toBeNull();
    expect(unpackSDPData("%%%invalid%%%")).toBeNull();
    // Too short for fingerprint
    expect(unpackSDPData("AQID")).toBeNull();
  });

  test("handles truncated candidate sections gracefully", () => {
    const baseBytes = new Uint8Array(1 + 8 + 24 + 32);
    baseBytes[0] = 1;
    const toB64 = (arr: Uint8Array) =>
      btoa(String.fromCharCode(...arr))
        .replace(/\+/g, "-")
        .replace(/\//g, "_")
        .replace(/=/g, "");

    // Missing candidate count
    expect(unpackSDPData(toB64(baseBytes))).toBeNull();

    // Candidate count = 1 but missing ipType
    const missingType = new Uint8Array(baseBytes.length + 1);
    missingType.set(baseBytes);
    missingType[baseBytes.length] = 1;
    expect(unpackSDPData(toB64(missingType))).toBeNull();

    // IPv4 truncated bytes
    const badIpv4 = new Uint8Array(baseBytes.length + 3);
    badIpv4.set(baseBytes);
    badIpv4[baseBytes.length] = 1;
    badIpv4[baseBytes.length + 1] = 4;
    badIpv4[baseBytes.length + 2] = 127;
    expect(unpackSDPData(toB64(badIpv4))).toBeNull();

    // IPv6 missing length byte
    const badIpv6 = new Uint8Array(baseBytes.length + 2);
    badIpv6.set(baseBytes);
    badIpv6[baseBytes.length] = 1;
    badIpv6[baseBytes.length + 1] = 6;
    expect(unpackSDPData(toB64(badIpv6))).toBeNull();

    // Valid IPv4 but missing port bytes
    const missingPort = new Uint8Array(baseBytes.length + 6);
    missingPort.set(baseBytes);
    missingPort[baseBytes.length] = 1;
    missingPort[baseBytes.length + 1] = 4;
    missingPort[baseBytes.length + 2] = 127;
    missingPort[baseBytes.length + 3] = 0;
    missingPort[baseBytes.length + 4] = 0;
    missingPort[baseBytes.length + 5] = 1;
    expect(unpackSDPData(toB64(missingPort))).toBeNull();
  });

  test("parseSDP and rebuildSDP round-trip essential coordinates", () => {
    const coords: SDPCoordinates = {
      t: "o",
      u: "ufrag123",
      p: "password1234567890123456",
      f: FINGERPRINT,
      c: [
        ["127.0.0.1", 5000],
        ["fe80::1", 5001],
      ],
    };

    const rebuiltOffer = rebuildSDP(true, coords);
    expect(rebuiltOffer.type).toBe("offer");
    expect(rebuiltOffer.sdp).toContain("a=setup:actpass");
    expect(rebuiltOffer.sdp).toContain("c=IN IP4 127.0.0.1");
    expect(rebuiltOffer.sdp).toContain("c=IN IP6 fe80::1");

    const parsed = parseSDP(
      rebuiltOffer.sdp + "\r\na=candidate:2 1 tcp 123 1.2.3.4 9999 typ srflx",
    );
    expect(parsed).toEqual(coords);

    const rebuiltAnswer = rebuildSDP(false, {
      ...coords,
      f: "",
      c: [[undefined, undefined] as unknown as [string, number]],
    });
    expect(rebuiltAnswer.type).toBe("answer");
    expect(rebuiltAnswer.sdp).toContain("a=setup:active");
  });
});
