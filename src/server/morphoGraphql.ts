const DEFAULT_MORPHO_GRAPHQL_URL = "https://api.morpho.org/graphql";

export function morphoGraphqlUrl(): string {
  const raw = process.env.MORPHO_GRAPHQL_URL?.trim();
  return raw && raw.length > 0 ? raw : DEFAULT_MORPHO_GRAPHQL_URL;
}

type GraphqlError = { message: string; extensions?: { status?: string } };

type GraphqlPayload<T> = {
  data?: T;
  errors?: GraphqlError[];
};

function errorsAreOnlyNotFound(errors: GraphqlError[]): boolean {
  return errors.every(
    (e) =>
      e.extensions?.status === "NOT_FOUND" ||
      e.message === "No results matching given parameters" ||
      e.message.includes("No results matching"),
  );
}

export async function morphoGraphqlRequest<T>(
  query: string,
  variables?: Record<string, unknown>,
): Promise<T> {
  const res = await fetch(morphoGraphqlUrl(), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ query, variables }),
  });

  if (!res.ok) {
    throw new Error(
      `Morpho GraphQL HTTP ${res.status}: ${res.statusText || "request failed"}`,
    );
  }

  const body = (await res.json()) as GraphqlPayload<T>;
  if (body.errors?.length) {
    throw new Error(body.errors.map((e) => e.message).join("; "));
  }
  if (body.data === undefined || body.data === null) {
    throw new Error("Morpho GraphQL returned no data");
  }
  return body.data;
}

/**
 * Morpho returns HTTP 200 with `errors: [{ status: NOT_FOUND }]` and `data: null`
 * when e.g. `vaultByAddress` is called for a Vault V2-only contract (and the
 * inverse for `vaultV2ByAddress`). Use this for entity lookups where absence is
 * expected, so parallel V1/V2 fetches do not fail the whole request.
 */
export async function morphoGraphqlRequestAllowNotFound<T>(
  query: string,
  variables?: Record<string, unknown>,
): Promise<T | null> {
  const res = await fetch(morphoGraphqlUrl(), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ query, variables }),
  });

  if (!res.ok) {
    throw new Error(
      `Morpho GraphQL HTTP ${res.status}: ${res.statusText || "request failed"}`,
    );
  }

  const body = (await res.json()) as GraphqlPayload<T>;
  if (body.errors?.length) {
    if (errorsAreOnlyNotFound(body.errors)) {
      return null;
    }
    throw new Error(body.errors.map((e) => e.message).join("; "));
  }
  if (body.data === undefined || body.data === null) {
    return null;
  }
  return body.data;
}
