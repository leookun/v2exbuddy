import { DEFAULT_SETTINGS } from '../shared/types'
import { STORAGE_KEY } from '../shared/storage'

chrome.runtime.onInstalled.addListener(async () => {
  const existing = await chrome.storage.local.get(STORAGE_KEY)
  if (!existing[STORAGE_KEY]) {
    await chrome.storage.local.set({ [STORAGE_KEY]: DEFAULT_SETTINGS })
  }
})

chrome.commands.onCommand.addListener(async (command) => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
  if (!tab?.id) return
  if (command === 'toggle-boss-key') {
    chrome.tabs.sendMessage(tab.id, { type: 'V2DB_TOGGLE_BOSS' }).catch(() => {})
  } else if (command === 'toggle-disguise') {
    chrome.tabs.sendMessage(tab.id, { type: 'V2DB_TOGGLE_ENABLED' }).catch(() => {})
  }
})
