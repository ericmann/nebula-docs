// Domain errors (docs/SPEC.md 6.1). Shape per docs/platform/sextant-digest.md "Errors": classes that extend Error,
// every field initialized, so instanceof works across modules and inside a mutation's catch.

export class Forbidden extends Error {
  readonly kind: string = "Forbidden";
  readonly code: string = "forbidden";
  constructor(message: string) {
    super(message);
    this.name = "Forbidden";
  }
}

export class NotFound extends Error {
  readonly kind: string = "NotFound";
  readonly code: string = "not_found";
  constructor(message: string) {
    super(message);
    this.name = "NotFound";
  }
}

export class Invalid extends Error {
  readonly kind: string = "Invalid";
  readonly code: string = "invalid_input";
  readonly codes: string[] = [];
  constructor(codes: string[], message?: string) {
    super(message ?? codes.join(","));
    this.name = "Invalid";
    this.codes = codes.slice();
  }
}

export type ConflictDetail = { headRev: number; editorName: string };

export class Conflict extends Error {
  readonly kind: string = "Conflict";
  readonly code: string = "";
  readonly detail: ConflictDetail | null = null;
  constructor(code: string, detail: ConflictDetail | null, message?: string) {
    super(message ?? code);
    this.name = "Conflict";
    this.code = code;
    this.detail = detail;
  }
}
