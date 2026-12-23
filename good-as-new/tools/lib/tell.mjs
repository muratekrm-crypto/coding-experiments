/** A reporter for `node --test` that writes one line per finished test at the top level, for tools/test.mjs. */
export default async function* tell(events) {
  for await (const { type, data } of events) {
    if ((type === 'test:pass' || type === 'test:fail') && data.nesting === 0) {
      yield `${JSON.stringify({ file: data.file, passed: type === 'test:pass' })}\n`;
    }
  }
}
