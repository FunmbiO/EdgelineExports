import { CONTACT } from "@/lib/site";

/**
 * The one business inbox. It receives every inquiry and form notification,
 * and it is the Reply-To on every email the site sends (customer
 * confirmations and messages from the dashboard), so replies land there too.
 * Set EDGELINE_TEAM_EMAIL to change it; empty or unset falls back to the
 * contact email in lib/site.ts.
 */
export const BUSINESS_INBOX = process.env.EDGELINE_TEAM_EMAIL?.trim() || CONTACT.email;
