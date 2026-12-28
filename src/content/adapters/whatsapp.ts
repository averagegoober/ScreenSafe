import { contract, Factory } from '../adapter'
import { boot } from '../main'
// No default selectors until the signed-in markup has been verified.
const whatsapp: Factory = (c) => contract('whatsapp', c)
boot(whatsapp)
