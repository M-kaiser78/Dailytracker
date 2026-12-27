type TokenGetter = () => Promise<string | null>;

let tokenGetter: TokenGetter | null = null;

export function setClerkTokenGetter(getter: TokenGetter | null) {
  tokenGetter = getter;
}

export async function getClerkToken() {
  return tokenGetter ? tokenGetter() : null;
}
