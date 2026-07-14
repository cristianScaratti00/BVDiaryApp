import { Tabs } from 'expo-router'
import BottomNav from '@/components/BottomNav'
import { useAppActions } from '@/hooks/useAppActions'

export default function TabsLayout() {
  const { openCreateMenu } = useAppActions()
  return (
    <Tabs
      tabBar={(props) => <BottomNav {...props} onCreatePress={openCreateMenu} />}
      screenOptions={{ headerShown: false }}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="tornei" />
      <Tabs.Screen name="compagni" />
      <Tabs.Screen name="diario" />
    </Tabs>
  )
}
