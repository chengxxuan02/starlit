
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
      console.error(
        "ElevenLabs error:",
        response.status,
        await response.text()
      );

      return Response.json(
        { error: "ElevenLabs transcription failed" },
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

    return Response.json(
      { error: "Unable to process voice recording" },
      { status: 500 }
    );
  }
}
