import assert from "node:assert/strict";
import { createDecipheriv, createECDH, createPublicKey, hkdfSync, verify } from "node:crypto";
import { describe, it } from "node:test";
import { encryptPayload, generateVapidKeys, isPushEndpoint, sendPush, vapidHeader } from "@/server/integrations/webpush";

/** Déchiffrement côté navigateur (RFC 8291), pour vérifier l'aller-retour. */
function decrypt(body: Buffer, ua: ReturnType<typeof createECDH>, auth: Buffer): string {
  const salt = body.subarray(0, 16);
  const idlen = body[20];
  const asPublic = body.subarray(21, 21 + idlen);
  const ciphertext = body.subarray(21 + idlen);
  const shared = ua.computeSecret(asPublic);
  const ikm = Buffer.from(hkdfSync("sha256", shared, auth, Buffer.concat([Buffer.from("WebPush: info\0"), ua.getPublicKey(), asPublic]), 32));
  const cek = Buffer.from(hkdfSync("sha256", ikm, salt, Buffer.from("Content-Encoding: aes128gcm\0"), 16));
  const nonce = Buffer.from(hkdfSync("sha256", ikm, salt, Buffer.from("Content-Encoding: nonce\0"), 12));
  const decipher = createDecipheriv("aes-128-gcm", cek, nonce);
  decipher.setAuthTag(ciphertext.subarray(ciphertext.length - 16));
  const plain = Buffer.concat([decipher.update(ciphertext.subarray(0, ciphertext.length - 16)), decipher.final()]);
  assert.equal(plain[plain.length - 1], 2);
  return plain.subarray(0, plain.length - 1).toString("utf8");
}

describe("notifications push", () => {
  it("chiffre un message que seul le navigateur abonné peut lire", () => {
    const ua = createECDH("prime256v1");
    ua.generateKeys();
    const auth = Buffer.from("0123456789abcdef");
    const body = encryptPayload(Buffer.from('{"title":"Nouvelle commande n° 12"}'), ua.getPublicKey().toString("base64url"), auth.toString("base64url"));
    assert.equal(body.readUInt32BE(16), 4096);
    assert.equal(decrypt(body, ua, auth), '{"title":"Nouvelle commande n° 12"}');
    const other = createECDH("prime256v1");
    other.generateKeys();
    assert.throws(() => decrypt(body, other, auth));
  });

  it("signe l'en-tête VAPID avec la clé de la plateforme", () => {
    const keys = generateVapidKeys();
    const header = vapidHeader("https://fcm.googleapis.com/fcm/send/abc", keys, "https://exemple.test");
    const [, token, key] = header.match(/^vapid t=([^,]+), k=(.+)$/)!;
    assert.equal(key, keys.publicKey);
    const [h, p, sig] = token.split(".");
    const claims = JSON.parse(Buffer.from(p, "base64url").toString());
    assert.equal(claims.aud, "https://fcm.googleapis.com");
    const pub = createPublicKey({ key: { kty: "EC", crv: "P-256", x: keys.privateJwk.x, y: keys.privateJwk.y }, format: "jwk" });
    assert.ok(verify("sha256", Buffer.from(`${h}.${p}`), { key: pub, dsaEncoding: "ieee-p1363" }, Buffer.from(sig, "base64url")));
  });

  it("n'envoie qu'aux services push connus et signale les abonnements disparus", async () => {
    assert.ok(isPushEndpoint("https://fcm.googleapis.com/fcm/send/x"));
    assert.ok(isPushEndpoint("https://web.push.apple.com/abc"));
    assert.ok(!isPushEndpoint("https://169.254.169.254/latest"));
    assert.ok(!isPushEndpoint("http://fcm.googleapis.com/x"));
    const ua = createECDH("prime256v1");
    ua.generateKeys();
    const sub = { endpoint: "https://fcm.googleapis.com/fcm/send/x", p256dh: ua.getPublicKey().toString("base64url"), auth: "MDEyMzQ1Njc4OWFiY2RlZg" };
    const gone = (async () => new Response("", { status: 410 })) as unknown as typeof fetch;
    assert.equal(await sendPush(sub, { title: "t", body: "b", url: "/app" }, generateVapidKeys(), "mailto:a@b.c", gone), "gone");
    assert.equal(await sendPush({ ...sub, endpoint: "https://evil.example/x" }, { title: "t", body: "b", url: "/" }, generateVapidKeys(), "x"), "gone");
  });
});
