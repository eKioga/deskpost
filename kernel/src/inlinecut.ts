/**
 * AN INLINE VALUE THE WINDOWS SHIM MAY HAVE CUT SHORT (S66 for `capture`, S70 row 2 for every other long-text
 * option). `deskpost.cmd` runs through cmd.exe, which ends the whole command line at the first line break: a
 * 33-line value arrives as its first line, anything after it on the line is never passed, and the writer says
 * `written: true`. S68 lost two handback sections to `hub edit --content` this way.
 *
 * Nothing on this side of the shim can see what was dropped, so a cut cannot be told from a one-line value. What it can see is the only
 * shape a cut leaves: an inline value that is the LAST argument and holds no line break. A value followed by
 * anything else, or holding a newline, was not cut, and says nothing; a file option never goes through the
 * command line at all. The warning goes in the verb's result, and names the verb's file route. For `hub edit` and
 * `capture letters`, a command with this shape that would write is refused before it runs (`inlineCutRefusal`).
 */
export function inlineCutWarning(
  argv: string[],
  option: string,
  value: string | undefined,
  remedy: string,
  platform: string = process.platform,
): string | null {
  if (platform !== 'win32' || value === undefined || value === '' || /[\r\n]/.test(value)) return null;
  if (argv.length < 2 || argv[argv.length - 2] !== `--${option}` || argv[argv.length - 1] !== value) return null;
  // WHAT ARRIVED COMES FIRST (kickoffs/s146 row 6): the reader can compare it with what they sent.
  return (
    `Saved 1 line, ${value.length} characters, from --${option}. On Windows the deskpost shim ends the command line at the ` +
    `first line break, so if you sent more lines, they were cut: ${remedy}`
  );
}

/**
 * A CUT THAT WOULD WRITE IS REFUSED, NOT WARNED (kickoffs/s246-r2 row 1, inline-cut-lost-flag-writes). The cut also drops
 * every flag after the value, `--preflight` among them: `hub edit` wrote a Hub page, and `capture letters --answers` sent a
 * partial reply and closed its request, when a preview was asked. The caller says whether the command would write (no
 * `--preflight`, no `--plan-id`); a preview, or an apply bound to its preview by a plan id, is never refused here and
 * keeps the warning above. Null when the shape does not hold.
 */
export function inlineCutRefusal(argv: string[], option: string, writes: boolean, platform: string = process.platform): string | null {
  if (!writes || inlineCutWarning(argv, option, argv[argv.length - 1], '', platform) === null) return null;
  return (
    `Nothing was written: --${option} is the last argument and holds no line break. On Windows the deskpost shim ends the ` +
    `command line at the first line break, so the value's other lines, and any flag after them (--preflight among them), ` +
    `may have been cut. Pass the text with --content-path <file>.`
  );
}

/** A verb's result with `inline_warning` added when its last argument is an inline `--<option>` the shim may have cut. */
export function withInlineCutWarning<T extends Record<string, unknown>>(result: T, argv: string[], option: string, remedy: string): T {
  const warning = inlineCutWarning(argv, option, argv[argv.length - 1], remedy);
  return warning === null ? result : { ...result, inline_warning: warning };
}
