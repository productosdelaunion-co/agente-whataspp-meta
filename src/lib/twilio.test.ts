import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { verifyTwilioSignature, parseTwilioInboundMessage } from "./twilio";

test("verifyTwilioSignature validates Twilio webhook signatures", () => {
  const url = "https://example.ngrok-free.dev/api/twilio/webhook";
  const authToken = "super-secret";
  const params = { Body: "hola", From: "whatsapp:+549111111111", To: "whatsapp:+14155238886" };

  let data = url;
  for (const key of Object.keys(params).sort()) {
    data += key + params[key as keyof typeof params];
  }
  const signature = createHmac("sha1", authToken).update(data, "utf-8").digest("base64");

  assert.equal(verifyTwilioSignature(url, params, signature, authToken), true);
  assert.equal(verifyTwilioSignature(url, params, "bad-signature-bad-signature==", authToken), false);
});

test("parseTwilioInboundMessage extracts text messages from Twilio form params", () => {
  const params = {
    Body: "hola",
    From: "whatsapp:+549111111111",
    To: "whatsapp:+14155238886",
    MessageSid: "SM123",
    ProfileName: "Ada",
  };

  assert.deepEqual(parseTwilioInboundMessage(params), {
    from: "+549111111111",
    to: "+14155238886",
    messageId: "SM123",
    text: "hola",
    profileName: "Ada",
    mediaUrl: null,
    mediaContentType: null,
  });
});

test("parseTwilioInboundMessage extracts image-only messages (sin Body)", () => {
  const params = {
    Body: "",
    From: "whatsapp:+549111111111",
    To: "whatsapp:+14155238886",
    MessageSid: "SM456",
    ProfileName: "Ada",
    NumMedia: "1",
    MediaUrl0: "https://api.twilio.com/media/ME123",
    MediaContentType0: "image/jpeg",
  };

  assert.deepEqual(parseTwilioInboundMessage(params), {
    from: "+549111111111",
    to: "+14155238886",
    messageId: "SM456",
    text: "",
    profileName: "Ada",
    mediaUrl: "https://api.twilio.com/media/ME123",
    mediaContentType: "image/jpeg",
  });
});

test("parseTwilioInboundMessage descarta mensajes sin texto ni media", () => {
  const params = {
    Body: "",
    From: "whatsapp:+549111111111",
    To: "whatsapp:+14155238886",
  };

  assert.equal(parseTwilioInboundMessage(params), null);
});
