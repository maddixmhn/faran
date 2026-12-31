// "Check for updates" on the page Apps.
import { checkUpdate } from '../updates.mjs'
const button = document.getElementById('check'), out = document.getElementById('release')
const t = (en, fa) => document.documentElement.dataset.ui === 'fa' ? fa : en
button.onclick = async () => {
  button.disabled = true; out.textContent = t('Checking…', 'در حال بررسی…')
  try {
    const said = await checkUpdate(tag => confirm(t('Download ', 'دریافت ') + tag + t('?', '؟')), url => location.assign(url))
    out.textContent = { current: t('This is the newest version.', 'همین نسخه تازه‌ترین است.'), cancel: t('Cancelled.', 'لغو شد.') }[said] ?? ''
  } catch { out.textContent = t('GitHub did not answer. Try again later.', 'گیت‌هاب پاسخ نداد. بعداً دوباره امتحان کنید.') }
  button.disabled = false
}
