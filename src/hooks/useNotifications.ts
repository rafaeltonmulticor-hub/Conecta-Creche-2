import { useNotificationContext } from '../lib/NotificationContext';

export type { Notification } from '../lib/NotificationContext';

export function useNotifications() {
  return useNotificationContext();
}
