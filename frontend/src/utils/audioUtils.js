// Browser audio helpers (not React-specific: this is how browsers handle audio).

// Flask sends the MP3 as base64 text inside JSON. Turn it back into a Blob.
export function base64ToMp3Blob(base64) {
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i)
  }
  return new Blob([bytes], { type: 'audio/mpeg' })
}

// Trigger a download of the Blob as an .mp3 file.
export function downloadAudio(blob, filename = 'my-habits.mp3') {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url) // free the memory right away
}
