import * as Haptics from 'expo-haptics'
import * as Notifications from 'expo-notifications'

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
})

let asked = false
export async function ensureNotificationPermission() {
  if (asked) return
  asked = true
  try {
    const cur = await Notifications.getPermissionsAsync()
    if (!cur.granted) await Notifications.requestPermissionsAsync()
    await Notifications.setNotificationChannelAsync('payments', {
      name: 'Payments',
      // eslint-disable-next-line import/namespace
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 120, 80, 220],
    })
  } catch {
    // Notifications are a bonus; the till still works without them.
  }
}

export async function announcePaid(title: string, body: string) {
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined)
  setTimeout(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => undefined), 250)
  try {
    await Notifications.scheduleNotificationAsync({
      content: { title, body },
      trigger: { channelId: 'payments' } as never,
    })
  } catch {
    // ignore
  }
}
