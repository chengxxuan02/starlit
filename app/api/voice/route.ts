
export async function POST(request: Request) {
  try {
    const apiKey = process.env.ELEVENLABS_API_KEY;

    if (!apiKey) {
      return Response.json(
        { error: "ElevenLabs API key is missing" },
        { status: 500 }
      );
    }

    const formData = await request.formData();
    const audio = formData.get("audio");

    if (!(audio instanceof File) || audio.size === 0) {
      return Response.json(
        { error: "No audio recording provided" },
        { status: 400 }
      );
    }

    if (audio.size > 4 * 1024 * 1024) {
      return Response.json(
        { error: "Audio recording is too large" },
        { status: 413 }
      );
    }

    const elevenLabsData = new FormData();

    elevenLabsData.append("file", audio);
    elevenLabsData.append("model_id", "scribe_v3");
    elevenLabsData.append("tag_audio_events", "false");

    console.log("Transcribing shopping request...");

    const response = await fetch(
      "https://api.elevenlabs.io/v1/speech-to-text",
      {
        method: "POST",
        headers: {
          "xi-api-key": apiKey,
        },
        body: elevenLabsData,
      }
    );

    if (!response.ok) {
      const errorBody: { detail?: { status?: string } } =
        await response.json().catch(() => ({}));
      const errorStatus = errorBody?.detail?.status;
      console.error("ElevenLabs transcription failed:", response.status, errorStatus);

      let message = "ElevenLabs transcription failed. Please try again.";
      if (errorStatus === "missing_permissions") {
        message = "The ElevenLabs API key needs Speech to Text permission.";
      } else if (response.status === 401 || response.status === 403) {
        message = "ElevenLabs rejected the API key. Check its permissions and access restrictions.";
      } else if (response.status === 429) {
        message = "ElevenLabs is temporarily unavailable or the usage limit was reached. Please try again later.";
      }

      return Response.json(
        { error: message },
        { status: 502 }
      );
    }

    const result = await response.json();

    if (typeof result.text !== "string") {
      return Response.json(
        { error: "No transcript returned" },
        { status: 502 }
      );
    }

    console.log("Transcription successful");

    return Response.json({
      transcript: result.text,
    });

  } catch (error) {
    console.error("Voice search error:", error);

    const cause = error instanceof Error ? error.cause : null;
    if (
      cause && typeof cause === "object" && "code" in cause &&
      ["SELF_SIGNED_CERT_IN_CHAIN", "UNABLE_TO_VERIFY_LEAF_SIGNATURE", "UNABLE_TO_GET_ISSUER_CERT_LOCALLY"].includes(String(cause.code))
    ) {
      return Response.json(
        { error: "Cannot verify ElevenLabs' HTTPS certificate. Restart the server with system CA certificates enabled." },
        { status: 502 }
      );
    }

    return Response.json(
      { error: "Unable to process voice recording" },
      { status: 500 }
    );
  }
}
