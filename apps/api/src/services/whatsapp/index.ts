import { env } from "../../config/env.js";
import { dialog360Provider } from "./dialog360.js";
import { metaProvider } from "./meta.js";
import { twilioProvider } from "./twilio.js";
import { WhatsAppProvider } from "./types.js";

export function getWhatsAppProvider(): WhatsAppProvider {
  switch (env.WHATSAPP_PROVIDER) {
    case "twilio":
      return twilioProvider;
    case "360dialog":
      return dialog360Provider;
    case "meta":
    default:
      return metaProvider;
  }
}

export * from "./types.js";
