// Runs in Electron's main process, which can fetch auth.hackclub.com
// (the Slack page itself isn't allowed to).
module.exports = {
  async check(slackId) {
    if (!/^[UW][A-Z0-9]+$/.test(slackId)) throw new Error(`not a Slack user ID: ${slackId}`)

    const response = await fetch(`https://auth.hackclub.com/api/external/check?slack_id=${slackId}`)
    if (!response.ok) throw new Error(`auth.hackclub.com said HTTP ${response.status}`)

    const { result } = await response.json()
    if (result === 'verified_eligible') return 'eligible'
    if (result === 'verified_but_over_18') return 'over_18'
    return 'unverified'
  },
}
