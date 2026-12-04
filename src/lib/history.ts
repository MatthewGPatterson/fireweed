/** The last page shown outside Send feedback, so a note can say which screen it's about. */
let last: string | null = null;

export function notePage(path: string): void {
  last = path;
}

export function lastPage(): string | null {
  return last;
}
