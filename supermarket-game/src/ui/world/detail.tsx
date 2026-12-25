/** The small words behind a name, "12 of 40 · ƒ0.75 · fair": lines break between the parts, and none begins or ends with a dot. */
const DOT = ' · ';

/** For a `.prompt-parts`. The dot stands in the margin on the left of its part, and that of the first part in a line is not seen. */
export function Detail({ text }: { text: string }) {
  return (
    <>
      {text.split(DOT).map((part, i) => (
        <span key={i} class="prompt-part t-soft t-numbers">
          <span class="prompt-dot">{i > 0 ? DOT : ' '}</span>
          {part}
        </span>
      ))}
    </>
  );
}
