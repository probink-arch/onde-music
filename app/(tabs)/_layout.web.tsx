import { NativeTabs } from 'expo-router/native-tabs';

import { Palette } from '@/constants/theme';

export default function TabsLayout() {
  return (
    <NativeTabs
      activityEnabled
      backgroundColor={Palette.bg}
      indicatorColor={Palette.surfaceRaised}
      tintColor={Palette.accentSoft}
      iconColor={{ default: Palette.textMuted, selected: Palette.accentSoft }}
      labelStyle={{
        default: { color: Palette.textMuted },
        selected: { color: Palette.text },
      }}>
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>Accueil</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon src={require('@/assets/images/tab-home.png')} renderingMode="template" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="discover">
        <NativeTabs.Trigger.Label>Découverte</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon src={require('@/assets/images/tab-discover.png')} renderingMode="template" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="search">
        <NativeTabs.Trigger.Label>Recherche</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon src={require('@/assets/images/tab-search.png')} renderingMode="template" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="library">
        <NativeTabs.Trigger.Label>Bibliothèque</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon src={require('@/assets/images/tab-library.png')} renderingMode="template" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
