/**
 * Reading a failed API response into something a form can show.
 *
 * The API answers a rejected write with one envelope:
 *
 *   { error: { code, message, requestId, details?: { fields?: { name: [..] } } } }
 *
 * `message` is the summary. `details.fields` says which inputs were refused and
 * why. A form that shows only the summary tells the developer that something
 * is wrong without saying where, and leaves assistive technology with nothing
 * to attach to the input — so both are surfaced.
 *
 * The body is `unknown` on purpose. It arrives over the network and may be a
 * proxy's error page, an empty body, or a shape from a different version; none
 * of that may throw inside an error handler.
 */

export type FieldErrors<Field extends string> = Partial<Record<Field, string>>

export interface FormFailure<Field extends string> {
  /** Safe to display; falls back to the caller's wording when the API sent none. */
  message: string
  /** One message per refused field, limited to the fields this form has. */
  fields: FieldErrors<Field>
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function parseFormFailure<Field extends string>(
  body: unknown,
  knownFields: readonly Field[],
  fallbackMessage: string,
): FormFailure<Field> {
  const error = isRecord(body) && isRecord(body.error) ? body.error : null

  const message =
    error && typeof error.message === 'string' && error.message.trim() !== ''
      ? error.message
      : fallbackMessage

  const reported =
    error && isRecord(error.details) && isRecord(error.details.fields)
      ? error.details.fields
      : {}

  const fields: FieldErrors<Field> = {}
  for (const field of knownFields) {
    const messages = reported[field]
    // The API sends every message for a field; the first is the one to act on.
    const first = Array.isArray(messages)
      ? messages.find((entry) => typeof entry === 'string' && entry.trim() !== '')
      : undefined
    if (typeof first === 'string') fields[field] = first
  }

  return { message, fields }
}

/** The first refused field, in the order the form presents them. */
export function firstInvalidField<Field extends string>(
  fields: FieldErrors<Field>,
  order: readonly Field[],
): Field | undefined {
  return order.find((field) => fields[field] !== undefined)
}

/**
 * Build an `aria-describedby` value from the ids that are actually rendered.
 * Returns `undefined` rather than an empty string so the attribute is omitted.
 */
export function describedBy(
  ...ids: ReadonlyArray<string | false | null | undefined>
): string | undefined {
  const present = ids.filter((id): id is string => typeof id === 'string' && id !== '')
  return present.length > 0 ? present.join(' ') : undefined
}
