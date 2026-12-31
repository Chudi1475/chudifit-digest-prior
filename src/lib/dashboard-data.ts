// Most recent 26 digests, returned oldest first: dashboard/app.js treats the
// last row as the latest week.
export async function fetchDigests(): Promise<any[]> {
  const supa = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_KEY;
  if (!supa || !key) return [];
  try {
    const res = await fetch(
      `${supa}/rest/v1/digests?select=*&order=range_start.desc&limit=26`,
      { headers: { apikey: key, Authorization: `Bearer ${key}` } }
    );
    if (!res.ok) return [];
    return ((await res.json()) as any[]).reverse();
  } catch {
    return [];
  }
}
