import type { FormSubmittedEvent } from "@netlify/functions";
import { appendLead, isCateringEvent, makeLead } from "../lib/catering.mjs";

// Netlify signs and dispatches verified form submissions. No public fetch handler.
// Do not log customer data or admit preview submissions to the live ledger.
export default {
  async formSubmitted(event: FormSubmittedEvent) {
    if (process.env.CONTEXT && process.env.CONTEXT !== "production") return;
    if (!isCateringEvent(event.data)) return;
    try {
      const lead=makeLead(event.data,"website");
      await appendLead(lead);
    } catch (err) {
      // Netlify Forms retains the original submission independently of this workflow.
      console.error("Catering intake failed:",err instanceof Error?err.message:"UNKNOWN");
      throw err;
    }
  }
};
