export function hasOpenDialog(): boolean {
  return document.querySelector("[data-slot='dialog-content']") != null;
}

export function dismissOpenDialog(): void {
  const dialog = document.querySelector("[data-slot='dialog-content']");
  dialog?.querySelector<HTMLElement>("[data-slot='dialog-close']")?.click();
}
