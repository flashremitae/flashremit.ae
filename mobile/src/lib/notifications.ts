import { Platform } from 'react-native';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './supabase';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true
  })
});

export async function enablePushNotifications(session: Session) {
  if (!supabase) throw new Error('Supabase is not configured.');
  if (!Device.isDevice) throw new Error('Push notifications require a physical device.');

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('transactions', {
      name: 'Transaction updates',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#0B5FFF'
    });
  }

  let permission = await Notifications.getPermissionsAsync();
  if (!permission.granted) permission = await Notifications.requestPermissionsAsync();
  if (!permission.granted) throw new Error('Notification permission was not granted. Enable it in your device settings.');

  const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  if (!projectId) throw new Error('Expo project ID is missing from app configuration.');

  const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
  const { error } = await supabase.from('device_push_tokens').upsert({
    user_id: session.user.id,
    expo_push_token: token,
    platform: Platform.OS,
    device_name: Device.deviceName ?? null,
    enabled: true,
    last_seen_at: new Date().toISOString()
  }, { onConflict: 'expo_push_token' });
  if (error) throw error;
  return token;
}

export async function disablePushNotifications(token: string) {
  if (!supabase) return;
  const { error } = await supabase.from('device_push_tokens')
    .update({ enabled: false, last_seen_at: new Date().toISOString() })
    .eq('expo_push_token', token);
  if (error) throw error;
}
