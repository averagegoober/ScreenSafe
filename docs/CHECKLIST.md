# Private verification checklist

Use a test account and fictional messages. Stop sharing first. The boxes below are for manual verification on real websites. Automated coverage uses fixtures only.

## Before trying a supported site

- [ ] Load the unpacked build, pin the icon, and start with OFF. On the local dynamic fixture, enable the site and reload. Check the first visible frame with a local recording. No original sensitive content should appear.
- [ ] Check the email, phone, username, avatar, field, editable text, title, tooltip, open shadow root and frame. Confirm public text, a date, an order number and a version remain readable.
- [ ] Add and edit messages, clear the field, and simulate navigation. Check that the original text remains copyable by pasting into a private local field. Confirm normal typing and clicks still work.
- [ ] Toggle each category separately and compare the results. Check solid and blur. Return to solid. Try a custom rule for `.private`, then delete it.
- [ ] Pick an item, cancel with Escape, then pick again and click. Rename it in options, reload, confirm the intended item is still masked, then delete the rule.
- [ ] Hold Alt + Shift + R, release R, then release a modifier first on the next try. Switch tabs and applications while holding it. Check that returning never reveals content automatically. Hold for more than ten seconds to check the timeout.
- [ ] Toggle with Alt + Shift + S. Confirm OFF disables masking in all same-site tabs. Reload while off and verify new content is unaffected. Enable it again. A different hostname must stay off.

## Repeat on every supported site

- [ ] With protection off, run **Set up by clicking examples** and select the main area, one name, and one avatar. Cancel once, then repeat and save. Verify a second example of each type and inspect the match counts.
- [ ] Switch views and scroll until new content loads. Check names, avatars, visible addresses, numbers, profile cards, native titles, tooltips and editable fields. The first visible frame of each change should be safe.
- [ ] Temporarily replace the name pattern with `.screensafe-no-match-fixture` while username masking is on. Verify a covered page and **!**. Hold-to-reveal must leave the guard intact. Choose **Mask the entire page**, check **ALL**, restore the pattern privately, then clear **Entire page**.
- [ ] Test a narrow window and both light and dark themes. Repeat after major site changes. Treat visible private information or an unexpected green badge as a failed check.

### Discord

- [ ] In a test server, choose a stable part of the channel, a message author and the corresponding avatar. Check grouped messages, replies, member list, profile cards and the account panel.
- [ ] Change channels and open a test DM. Scroll back through recycled rows, then receive new messages. Check slow and fast scrolling. For a live 30-minute run, record the visible row count and post-GC JavaScript heap at the start, after warmup and at minute 30. Distinguish growing chat history from retained detached nodes.

### Gmail

- [ ] Choose a mailbox or conversation area, sender name and profile image. Compare inbox rows, sender details, expanded quoted replies and recipient chips.
- [ ] Open a draft without sending. Type a fictional address and phone number, switch folders, expand a thread and hover over a contact. Check the tab title when unread counts change.

### GitHub

- [ ] Choose the signed-in page area, a visible account or comment author and avatar. Inspect the account menu, contributor names, issue participants, commit authors and hover cards.
- [ ] Navigate between a repository, issues and pull requests. Load additional comments and type in a draft without posting. Verify numeric issue IDs and version strings remain visible.

### WhatsApp Web

- [ ] Choose the chat list or conversation, contact name and avatar. Check the sidebar, conversation header, group members, quoted replies and contact details.
- [ ] Filter the list, switch chats, scroll to earlier messages and type in an unsent draft. Verify differently formatted phone numbers, including an international prefix.

### ChatGPT

- [ ] Choose the conversation shell, account name and avatar. Check the sidebar, account menu, conversation titles and profile popovers.
- [ ] Change conversations and inspect incremental output in a private test session. Check a draft containing a fictional address and number. Inspect code blocks and adjacent formatted text for split matches.

## If something is missed

Keep sharing off. Pick the containing element or use whole-page masking. For a developer to verify a default site pattern, an optional sample would include the outer HTML of the page container's opening tag, a name with two parent elements, an avatar and a tooltip. Replace names and text with placeholders and remove URLs, private IDs, tokens and message contents. Do not send an entire page, account export or credentials.
