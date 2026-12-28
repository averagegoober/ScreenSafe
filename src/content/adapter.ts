import { Config } from '../shared'
export type Adapter = { id: string; anchor: string; user: string; avatar: string }
export type Factory = (config: Config) => Adapter
export function contract(id: string, c: Config): Adapter {
  return { id, anchor: c.anchor, user: c.names, avatar: c.pictures }
}
