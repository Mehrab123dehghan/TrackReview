const prefix = 'trackreview:project-submission:'

export function readSubmissionDraft(userId) {
  try {
    const raw = localStorage.getItem(prefix + userId)
    if (!raw) return null
    const draft = JSON.parse(raw)
    return draft.requestId && draft.fileHash && Array.isArray(draft.services) ? draft : null
  } catch {
    return null
  }
}

export function saveSubmissionDraft(userId, draft) {
  try {
    localStorage.setItem(prefix + userId, JSON.stringify(draft))
  } catch {
    throw new Error('ذخیره شناسه درخواست در مرورگر ممکن نیست. پیش از ارسال، فضای ذخیره مرورگر را فعال کن.')
  }
}

export function clearSubmissionDraft(userId, requestId) {
  if (readSubmissionDraft(userId)?.requestId === requestId) {
    try { localStorage.removeItem(prefix + userId) } catch { /* Storage may be unavailable. */ }
  }
}

export async function hashAudioFile(file) {
  const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer())
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
}
