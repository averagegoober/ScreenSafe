import { contract, Factory } from '../adapter'
import { boot } from '../main'
// No default selectors until the signed-in markup has been verified.
const chatgpt: Factory = (c) => contract('chatgpt', c)
boot(chatgpt)
