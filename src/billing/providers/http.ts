export class ProviderError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = 'ProviderError';
  }
}

export async function providerFetch<T>(
  provider: string,
  url: string,
  init: RequestInit,
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, init);
  } catch {
    throw new ProviderError(`Não foi possível contatar ${provider}.`, 0);
  }
  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  if (!res.ok) {
    throw new ProviderError(extractProviderMessage(provider, res.status, data), res.status);
  }
  return data as T;
}

function extractProviderMessage(provider: string, status: number, data: unknown): string {
  if (data && typeof data === 'object') {
    const body = data as { error?: { message?: string } | string; message?: string };
    const detail =
      typeof body.error === 'object' ? body.error?.message : (body.message ?? body.error);
    if (typeof detail === 'string' && detail) return `${provider} recusou a operação: ${detail}`;
  }
  return `${provider} respondeu HTTP ${status}.`;
}
