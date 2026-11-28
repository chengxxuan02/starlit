export async function POST() {
  return Response.json(
    { error: 'Image search is not available yet.' },
    { status: 501 }
  );
}
