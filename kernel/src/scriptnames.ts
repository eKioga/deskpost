/**
 * Deskpost's legacy registration names, including the reader adapter and
 * scripts shipped under `.claude/hooks`. Keep this list independent of the
 * installed files and the hook registry so init can use it during module load.
 */
const DESKPOST_SCRIPT_NAMES = [
  'Guard-BasicMemoryRead.ps1',
  'Guard-ShelfBookRead.ps1',
  'Guard-ShellShelfRead.ps1',
  'Get-VirtualDeskContext.ps1',
  'Restore-CompactedGuidance.ps1',
  'Get-SeatStartContext.ps1',
  'Guard-SettingsIntegrity.ps1',
  'Add-SearchHitReminder.ps1',
  'checkpoint',
  'Validated-BookReader.ps1',
  'HookContext.ps1',
  'ProgramRoot.ps1',
  'ShelfBoundary.ps1',
  'Get-PlaybookContext.ps1',
] as const;

export function deskpostScripts(_program?: string): Set<string> {
  return new Set(DESKPOST_SCRIPT_NAMES.map((name) => name.toLowerCase()));
}
