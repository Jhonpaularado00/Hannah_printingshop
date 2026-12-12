export async function readApiJson<T = Record<string, unknown>>(res: Response): Promise<T> {
  const text = await res.text();
  const trimmed = text.trim();
  const contentType = (res.headers.get('content-type') || '').toLowerCase();

  if (!trimmed) {
    if (!res.ok) {
      throw new Error(`Server returned an empty response (HTTP ${res.status}).`);
    }
    return {} as T;
  }

  if (
    trimmed.startsWith('<!doctype') ||
    trimmed.startsWith('<html') ||
    trimmed.startsWith('<') ||
    (contentType.includes('text/html') && !contentType.includes('application/json'))
  ) {
    throw new Error(
      'Unable to reach the backend API (received an HTML page instead of JSON). Make sure the server is running via "npm run dev" on port 3000, then refresh and try again.'
    );
  }

  try {
    return JSON.parse(trimmed) as T;
  } catch {
    throw new Error(`Unexpected response from server (HTTP ${res.status}).`);
  }
}
