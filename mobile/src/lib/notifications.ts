import { Platform } from 'react-native';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './supabase';

const ANDROID_CHANNEL_ID = 'flash-remit-updates';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true
  })
});

export async function enablePushNotifications(session: Session, appRole: 'customer' | 'admin') {
  if (!supabase) throw new Error('Supabase is not configured.');
  if (!Device.isDevice) throw new Error('Push notifications require a physical device.');

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(ANDROID_CHANNEL_ID, {
      name: 'Flash Remit updates',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#12B8A6'
    });
  }

  let permission = await Notifications.getPermissionsAsync();
  if (!permission.granted) permission = await Notifications.requestPermissionsAsync();
  if (!permission.granted) throw new Error('Notification permission was not granted. Enable notifications in your Android settings.');

  const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  if (!projectId) throw new Error('Expo project ID is missing from app configuration.');

  const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
  const table = appRole === 'admin' ? 'admin_push_tokens' : 'customer_push_tokens';
  const { error } = await supabase.from(table).upsert({
    user_id: session.user.id,
    expo_push_token: token,
    device_platform: Platform.OS,
    updated_at: new Date().toISOString()
  }, { onConflict: 'expo_push_token' });
  if (error) throw error;
  return token;
}
