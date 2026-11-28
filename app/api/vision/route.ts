
import { GoogleGenAI } from "@google/genai";

export async function POST(request: Request) {
  try {
    const { image, query } = await request.json();

    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return Response.json(
        { error: "Gemini API key is missing" },
        { status: 500 }
      );
    }

    if (typeof image !== "string") {
      return Response.json(
        { error: "No image provided" },
        { status: 400 }
      );
    }

    const match = image.match(
      /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/
    );

    if (!match) {
      return Response.json(
        { error: "Invalid image format" },
        { status: 400 }
      );
    }

    if (image.length > 4_200_000) {
      return Response.json(
        { error: "Image is too large" },
        { status: 413 }
      );
    }

    const ai = new GoogleGenAI({
      apiKey: apiKey,
      apiVersion: "v1beta",
    });

    console.log("Gemini is analysing the clothing...");

    const response = await ai.interactions.create({
      model: "gemini-3.8-flash",

      input: [
        {
          type: "text",
          text: `
            You are Starlit, an AI fashion stylist
            and shopping assistant.

            Analyse the clothing in this image.

            Identify:
            - Clothing category
            - Colour
            - Neckline
            - Sleeve length
            - Pattern
            - Texture
            - Fit and silhouette
            - Buttons and visible design details
            - Overall fashion style

            Additional customer requirements:
            ${typeof query === "string" ? query : ""}

            Generate a concise search description
            suitable for finding visually similar
            products across fashion retailers.

            Do not invent exact material composition,
            brand, size or price.

            Return only the clothing description.
          `,
        },
        {
          type: "image",
          mime_type: match[1],
          data: match[2],
        },
      ],
    });

    const description = response.output_text?.trim();

    if (!description) {
      return Response.json(
        { error: "No description returned" },
        { status: 502 }
      );
    }

    console.log("Image description:", description);

    return Response.json({
      description,
    });

  } catch (error) {
    console.error("Gemini image recognition error:", error);

    const status =
      error && typeof error === "object" && "status" in error
        ? Number(error.status)
        : undefined;
    const cause = error instanceof Error ? error.cause : null;
    const causeCode =
      cause && typeof cause === "object" && "code" in cause
        ? String(cause.code)
        : undefined;

    let message = "Unable to analyse the image. Please try again.";
    if (status === 401 || status === 403) {
      message = "Gemini rejected the API key. Check its access and permissions.";
    } else if (status === 429) {
      message = "Gemini's rate limit or quota was reached. Try again later or check your Google AI Studio quota.";
    } else if (status === 400) {
      message = "Gemini could not process this image. Try a different JPG, PNG or WEBP image.";
    } else if (causeCode && ["SELF_SIGNED_CERT_IN_CHAIN", "UNABLE_TO_VERIFY_LEAF_SIGNATURE", "UNABLE_TO_GET_ISSUER_CERT_LOCALLY"].includes(causeCode)) {
      message = "Cannot verify Gemini's HTTPS certificate. Restart the server using npm run dev.";
    }

    return Response.json(
      { error: message },
      { status: status === 429 ? 429 : 502 }
    );
  }
}
