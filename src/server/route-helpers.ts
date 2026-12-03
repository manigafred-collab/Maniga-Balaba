import { after } from "next/server";
import type { Defer } from "@/server/services/orders";

/** Exécute une tâche après l'envoi de la réponse (e-mails, intégrations) sans la ralentir. */
export const deferAfterResponse: Defer = (task) => {
  after(async () => {
    try {
      await task();
    } catch (error) {
      console.error("[tâche différée] échec", error);
    }
  });
};
