import { contract, Factory } from '../adapter'
import { boot } from '../main'
// No default selectors until the signed-in markup has been verified.
const github: Factory = (c) => contract('github', c)
boot(github)
