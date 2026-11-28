import { HaiAgentsClient } from "hai-agents";

const client = new HaiAgentsClient({
  apiKey: process.env.HAI_API_KEY,
  baseUrl: "https://agp.eu.hcompany.ai",
});

async function main() {
  console.log("Starting Starlit shopping agent...");

  const result = await client.runSession({
    agent: "h/web-surfer-pro",
    overrides: {
      "agent.environments[kind=web].network": {
        managed_proxy: { pool: "residential", country: "GB", sticky: true },
      },
    },

    messages: `
      Visit the official Mango UK website.

      Find two women's cardigans currently
      on sale for under £100.

      Open the actual product pages and return:
      - Product name
      - Original price
      - Current sale price
      - Available sizes
      - Direct product URL

      Do not invent information.
      Do not purchase anything.
      Report any website access restrictions.
    `,
  });

  console.log("Session ID:", result.id);
  console.log("Status:", result.status);
  console.log("Results:", result.answer);
}

main().catch(console.error);
