import { setVapidDetails, sendNotification } from "web-push";
import { getPushSubscriptions, removePushSubscription } from "./db";

function configure(): boolean {
  const publicKey = process.env.VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT;

  if (!publicKey || !privateKey || !subject) return false;

  setVapidDetails(subject, publicKey, privateKey);
  return true;
}

export async function notifyNewMessage(title: string, body: string, url = "/"): Promise<void> {
  if (!configure()) return;

  const subscriptions = await getPushSubscriptions();
  const payload = JSON.stringify({ title, body, url });

  await Promise.all(
    subscriptions.map(async (sub) => {
      try {
        await sendNotification(
          { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
          payload
        );
      } catch (err) {
        const statusCode = (err as { statusCode?: number }).statusCode;
        if (statusCode === 404 || statusCode === 410) {
          await removePushSubscription(sub.endpoint);
        } else {
          console.error("[push] Error enviando notificación:", err);
        }
      }
    })
  );
}
