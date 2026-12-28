export type Rule = { name: string; selector: string }
export const defaults = {
  enabled: false,
  email: true,
  phone: true,
  user: true,
  avatar: true,
  blur: false,
  anchor: '',
  names: '',
  pictures: '',
  whole: false,
  rules: [] as Rule[],
}
export type Config = typeof defaults
export function site(url: string) {
  const u = new URL(url)
  if (!/^https?:$/.test(u.protocol)) throw Error('Open a regular web page.')
  return u.protocol + '//' + u.hostname + '/*'
}
export async function read(key: string): Promise<Config> {
  return { ...defaults, ...((await chrome.storage.local.get(key))[key] as Config) }
}
