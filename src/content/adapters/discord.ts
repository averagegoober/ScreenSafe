import { contract, Factory } from '../adapter'
import { boot } from '../main'
// No default selectors until the signed-in markup has been verified.
const discord: Factory = (c) => contract('discord', c)
boot(discord)
