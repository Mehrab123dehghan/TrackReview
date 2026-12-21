import { useEffect } from 'react'

const toastMeta = {
  success: { icon: '✓', label: 'موفق' },
  error: { icon: '!', label: 'خطا' },
  warning: { icon: '⚠', label: 'هشدار' },
  info: { icon: 'i', label: 'اطلاع' },
}

function ToastItem({ toast, onDismiss }) {
  useEffect(() => {
    const timer = window.setTimeout(() => onDismiss(toast.id), toast.kind === 'error' ? 8500 : 4500)
    return () => window.clearTimeout(timer)
  }, [onDismiss, toast.id, toast.kind])

  const meta = toastMeta[toast.kind] ?? toastMeta.info
  return <article className={`toast-item toast-${toast.kind}`} role={toast.kind === 'error' ? 'alert' : 'status'}>
    <span className="toast-icon" aria-hidden="true">{meta.icon}</span>
    <div className="toast-copy"><strong>{meta.label}</strong><p>{toast.message}</p></div>
    <button className="toast-dismiss" type="button" aria-label="بستن پیام" onClick={() => onDismiss(toast.id)}>×</button>
  </article>
}

export default function ToastViewport({ toasts, onDismiss }) {
  return <div className="toast-viewport" aria-label="پیام‌های وضعیت" aria-live="polite" aria-relevant="additions text">
    {toasts.map((toast) => <ToastItem key={toast.id} toast={toast} onDismiss={onDismiss} />)}
  </div>
}
