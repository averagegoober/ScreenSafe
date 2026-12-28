// MAIN world is needed because page JS uses a different prototype chain.
// No field value crosses the boundary. The isolated script reads the changed node.
const undo: (() => void)[] = []
const original = Element.prototype.attachShadow
function signal(el: Element, type: string) {
  if (el.isConnected) el.dispatchEvent(new Event(type, { bubbles: true, composed: true }))
}
function attach(this: Element, init: ShadowRootInit) {
  const root = original.call(this, init)
  if (init.mode === 'open') signal(this, 'ss-shadow')
  return root
}
Element.prototype.attachShadow = attach
undo.push(() => {
  if (Element.prototype.attachShadow === attach) Element.prototype.attachShadow = original
})
for (const proto of [HTMLInputElement.prototype, HTMLTextAreaElement.prototype]) {
  const desc = Object.getOwnPropertyDescriptor(proto, 'value')
  if (!desc?.set || !desc.configurable) continue
  const set = function (this: Element, value: string) {
    desc.set!.call(this, value)
    signal(this, 'ss-value')
  }
  Object.defineProperty(proto, 'value', { ...desc, set })
  undo.push(() => {
    if (Object.getOwnPropertyDescriptor(proto, 'value')?.set === set)
      Object.defineProperty(proto, 'value', desc)
  })
}
document.addEventListener(
  'ss-stop',
  () => {
    for (const restore of undo) restore()
  },
  { once: true }
)
