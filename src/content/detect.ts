const email = /[a-z0-9.!#$%&'*+/=?^_{}|~-]{1,64}@[a-z0-9-]{1,63}(?:\.[a-z0-9-]{1,63})+/i
const candidate = /(?:\+?\d|\(\d)[\d(). \u00a0-]{5,38}\d/g
const label =
  /\b(?:order|invoice|tracking|ticket|version|build|sku|ref|id)\s*(?:number|no\.?)?\s*[:#-]?\s*$/i
const date = /^(?:\d{4}[-. ]\d{1,2}[-. ]\d{1,2}|\d{1,2}[-. ]\d{1,2}[-. ]\d{4})(?: \d{1,2})?$/
const digit = /[0-9]/
const digits = /\d/g
export function sensitive(s: string, c: { email: boolean; phone: boolean }) {
  if (s.length > 16384 && (c.email || c.phone)) return true
  if (c.email && s.includes('@') && email.test(s)) return true
  if (!c.phone || s.length < 7 || !digit.test(s)) return false
  candidate.lastIndex = 0
  let m
  while ((m = candidate.exec(s))) {
    const v = m[0],
      n = v.match(digits)!.length
    if (n < 7 || n > 15 || date.test(v) || label.test(s.slice(Math.max(0, m.index - 40), m.index)))
      continue
    if (/[\w.#-]/.test(s[m.index - 1] || '') || /\w/.test(s[candidate.lastIndex] || '')) continue
    if (v.includes('.') && !/^\d{3}\.\d{3}\.\d{4}$/.test(v)) continue
    if (n >= 10 || /[+() -]/.test(v)) return true
  }
  return false
}
