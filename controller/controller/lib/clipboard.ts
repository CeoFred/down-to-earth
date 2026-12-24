// The controller is usually opened over plain HTTP, where navigator.clipboard
// does not exist. Returns false when nothing was copied.
export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (window.timerAPI?.copyText) {
      await window.timerAPI.copyText(text)
      return true
    }
    if (navigator.clipboard) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    // Fall through to the selection method.
  }

  const field = document.createElement("textarea")
  field.value = text
  field.readOnly = true
  field.style.position = "fixed"
  field.style.opacity = "0"
  document.body.appendChild(field)
  field.select()
  try {
    return document.execCommand("copy")
  } finally {
    field.remove()
  }
}
