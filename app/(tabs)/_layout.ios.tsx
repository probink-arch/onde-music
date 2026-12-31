import { NativeTabs } from 'expo-router/native-tabs';
import { View } from 'react-native';

import { IosTabDock } from '@/components/ios-tab-dock';
import { Palette } from '@/constants/theme';

export default function TabsLayout() {
  return (
    <View style={{ flex: 1, backgroundColor: Palette.bg }}>
      <NativeTabs hidden>
        <NativeTabs.Trigger name="index">
          <NativeTabs.Trigger.Label>Accueil</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf={{ default: 'house', selected: 'house.fill' }} md="home" />
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="discover">
          <NativeTabs.Trigger.Label>Découverte</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf={{ default: 'safari', selected: 'safari.fill' }} md="explore" />
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="search">
          <NativeTabs.Trigger.Label>Recherche</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf="magnifyingglass" md="search" />
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="library">
          <NativeTabs.Trigger.Label>Bibliothèque</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf={{ default: 'music.note.list', selected: 'music.note.list' }} md="library_music" />
        </NativeTabs.Trigger>
      </NativeTabs>
      <IosTabDock />
    </View>
  );
}
