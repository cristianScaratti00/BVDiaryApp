import { View, Pressable, Text } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { C, FONTS } from '@/lib/theme'
import NavIcon from './NavIcons'
import type { NavKey } from './NavIcons'

// Custom tab bar per expo-router Tabs. I props (state/navigation) sono quelli di
// BottomTabBarProps; li teniamo `any` per non dipendere da @react-navigation/bottom-tabs.
interface TabRoute { key: string; name: string }

// Barra di navigazione flottante (pill bianca) con 4 voci + FAB centrale "Crea".
// Custom tab bar per expo-router Tabs. L'ordine dei tab è: index, tornei, compagni, profilo;
// il FAB viene inserito al centro (tra tornei e compagni).
const ROUTE_ICON: Record<string, NavKey> = {
  index: 'home',
  tornei: 'tornei',
  compagni: 'compagni',
  diario: 'diario',
}

export default function BottomNav({ state, navigation, onCreatePress }: { state: any; navigation: any; onCreatePress: () => void }) {
  const insets = useSafeAreaInsets()

  const NavButton = ({ routeKey, name, index }: { routeKey: string; name: string; index: number }) => {
    const active = state.index === index
    const onPress = () => {
      const event = navigation.emit({ type: 'tabPress', target: routeKey, canPreventDefault: true })
      if (!active && !event.defaultPrevented) navigation.navigate(name)
    }
    return (
      <Pressable
        key={routeKey}
        onPress={onPress}
        style={{ width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: active ? C.ink : 'transparent' }}
      >
        <NavIcon screen={ROUTE_ICON[name] ?? 'home'} size={23} color={active ? '#fff' : 'rgba(27,42,74,.5)'} />
      </Pressable>
    )
  }

  const routes = state.routes as TabRoute[]
  const fabAt = 2 // inserisci il FAB dopo il secondo tab

  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: Math.max(insets.bottom, 14), alignItems: 'center' }}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 6,
          backgroundColor: '#fff',
          borderRadius: 999,
          padding: 7,
          shadowColor: '#1B2A4A',
          shadowOpacity: 0.22,
          shadowRadius: 24,
          shadowOffset: { width: 0, height: 12 },
          elevation: 12,
        }}
      >
        {routes.slice(0, fabAt).map((r: TabRoute, i: number) => (
          <NavButton key={r.key} routeKey={r.key} name={r.name} index={i} />
        ))}

        {/* FAB centrale "Crea" */}
        <Pressable
          onPress={onCreatePress}
          style={{ width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' }}
        >
          <Text style={{ fontFamily: FONTS.numRegular, fontSize: 30, lineHeight: 34, color: C.ink }}>＋</Text>
        </Pressable>

        {routes.slice(fabAt).map((r: TabRoute, i: number) => (
          <NavButton key={r.key} routeKey={r.key} name={r.name} index={i + fabAt} />
        ))}
      </View>
    </View>
  )
}
