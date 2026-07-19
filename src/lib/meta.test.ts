import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { extractTextMessagesFromPayload, verifyMetaSignature } from "./meta";

test("verifyMetaSignature validates Meta webhook signatures", () => {
  const payload = '{"object":"whatsapp_business_account"}';
  const secret = "super-secret";
  const signature = `sha256=${createHmac("sha256", secret).update(payload).digest("hex")}`;

  assert.equal(verifyMetaSignature(payload, signature, secret), true);
  assert.equal(verifyMetaSignature(payload, "sha256=bad", secret), false);
});

test("extractTextMessagesFromPayload returns text entries from Meta events", () => {
  const payload = {
    object: "whatsapp_business_account",
    entry: [
      {
        changes: [
          {
            field: "messages",
            value: {
              messaging_product: "whatsapp",
              metadata: { phone_number_id: "123" },
              contacts: [{ profile: { name: "Ada" } }],
              messages: [
                {
                  from: "549111111111",
                  id: "wamid.1",
                  timestamp: "1712345678",
                  type: "text",
                  text: { body: "hola" },
                },
              ],
            },
          },
        ],
      },
    ],
  };

  assert.deepEqual(extractTextMessagesFromPayload(payload), [
    {
      from: "549111111111",
      messageId: "wamid.1",
      text: "hola",
      timestamp: "1712345678",
      phoneNumberId: "123",
    },
  ]);
});
