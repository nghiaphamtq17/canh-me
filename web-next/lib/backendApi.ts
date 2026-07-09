const DEFAULT_BACKEND_API_BASE_URL = 'http://127.0.0.1:4000';

export function getBackendApiBaseUrl() {
  return (
    process.env.BACKEND_INTERNAL_URL ||
    process.env.NEXT_PUBLIC_API_BASE_URL ||
    DEFAULT_BACKEND_API_BASE_URL
  ).replace(/\/+$/, '');
}

export async function backendFetch<T>(
  path: string,
  authHeader: string | null,
  options: RequestInit = {},
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (authHeader) headers.Authorization = authHeader;

  const response = await fetch(`${getBackendApiBaseUrl()}${path}`, {
    ...options,
    headers,
  });
  const text = await response.text();
  const data = text ? JSON.parse(text) : null;
  if (!response.ok) {
    throw new Error(data?.message || data?.error || 'Khong goi duoc backend.');
  }
  return data as T;
}
