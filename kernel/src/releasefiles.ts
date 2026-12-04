/** The archive omits checkout launchers and carries only the optional Windows bootstrap script. */
const RELEASE_OMITTED_LAUNCHERS = new Set(['library', 'library.cmd', 'library.ps1']);
export const WINDOWS_BOOTSTRAP = 'install.ps1';

function excluded(file: string): boolean {
  return RELEASE_OMITTED_LAUNCHERS.has(file) || (/\.ps(?:1|m1|d1)$/i.test(file) && file !== WINDOWS_BOOTSTRAP);
}

export function releaseFiles(publicFiles: string[]): string[] {
  return publicFiles.filter(file => !excluded(file));
}

export function disallowedScripts(files: string[]): string[] {
  return files.filter(excluded).sort();
}
