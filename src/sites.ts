export const sites = {
  discord: {
    name: 'Discord',
    hosts: ['discord.com', 'canary.discord.com', 'ptb.discord.com'],
    anchor: 'Channel view',
    user: 'Message author',
  },
  gmail: {
    name: 'Gmail',
    hosts: ['mail.google.com'],
    anchor: 'Mailbox or conversation pane',
    user: 'Sender name',
  },
  github: {
    name: 'GitHub',
    hosts: ['github.com'],
    anchor: 'Signed-in page container',
    user: 'Account or author name',
  },
  whatsapp: {
    name: 'WhatsApp Web',
    hosts: ['web.whatsapp.com'],
    anchor: 'Chat list or conversation',
    user: 'Contact name',
  },
  chatgpt: {
    name: 'ChatGPT',
    hosts: ['chatgpt.com', 'chat.openai.com'],
    anchor: 'Conversation shell',
    user: 'Account name',
  },
}
export type SiteId = keyof typeof sites
export function adapterId(key: string) {
  const host = new URL(key).hostname
  return (Object.keys(sites) as SiteId[]).find((id) => sites[id].hosts.includes(host))
}
