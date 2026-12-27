/** What a file that is not there gets: see lib/no-such-file.ts. */
export function GET() {
  return new Response('Not found', { status: 404 });
}
