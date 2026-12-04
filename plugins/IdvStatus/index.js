// Underlines the names of people who haven't verified their identity with Hack Club.
// Red: not verified. Orange: verified, but over 18.
const USER_ID = /^[UW][A-Z0-9]{6,}$/

// Slack doesn't give us a neat "user id" field, so look at the name button and the
// elements around it for an attribute whose value looks like a user ID (U0123ABCD).
function getSlackId(button) {
  let slackId = null
  let element = button
  for (let depth = 0; element && depth < 8; depth++) {
    for (const attribute of element.attributes) {
      if (/(^|-)bot(-|$)/i.test(attribute.name)) return null // apps and bots can't verify
      if (!slackId && USER_ID.test(attribute.value)) slackId = attribute.value
    }
    element = element.parentElement
  }
  return slackId
}

module.exports = {
  enabled: true,

  start(api) {
    api.css(`
      .c-message__sender_button[data-idv="unverified"] { text-decoration: underline wavy #e01e5a !important; }
      .c-message__sender_button[data-idv="over_18"] { text-decoration: underline wavy #d97706 !important; }
    `)

    const statuses = new Map() // Slack ID -> Promise of 'eligible' | 'over_18' | 'unverified' | null

    api.watch('.c-message__sender_button', (button) => {
      const slackId = getSlackId(button)
      if (!slackId || slackId === 'USLACKBOT') return

      // Ask once per person, then reuse the answer
      if (!statuses.has(slackId)) {
        const check = api.call('check', slackId).catch((error) => {
          api.log('check failed for', slackId, error)
          return null
        })
        statuses.set(slackId, check)
      }

      statuses.get(slackId).then((status) => {
        if (status && button.dataset.idv !== status) button.dataset.idv = status
      })
    })
  },
}
