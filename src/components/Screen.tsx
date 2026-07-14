import type { ReactNode } from 'react'
import { View, ScrollView, Pressable, RefreshControl } from 'react-native'
import type { StyleProp, ViewStyle } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useRouter } from 'expo-router'
import { C } from '@/lib/theme'
import { BrandLockup } from './Logo'
import { Body } from './ui'

// Contenitore standard delle schermate: top bar col marchio + area scrollabile
// con padding e spazio in fondo per la bottom-nav flottante.
export function Screen({
  children,
  scroll = true,
  showTopBar = true,
  onRefresh,
  refreshing = false,
  contentStyle,
}: {
  children: ReactNode
  scroll?: boolean
  showTopBar?: boolean
  onRefresh?: () => void
  refreshing?: boolean
  contentStyle?: StyleProp<ViewStyle>
}) {
  const insets = useSafeAreaInsets()
  const router = useRouter()
  return (
    <View style={{ flex: 1, backgroundColor: C.appBg, paddingTop: insets.top }}>
      {showTopBar && (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 8, paddingBottom: 10 }}>
          <BrandLockup size={30} textSize={15} gap={9} />
          <Pressable onPress={() => router.navigate('/profilo')} hitSlop={8}>
            <Body weight="bold" size={12} color={C.muted}>Profilo</Body>
          </Pressable>
        </View>
      )}
      {scroll ? (
        <ScrollView
          contentContainerStyle={[{ paddingHorizontal: 16, paddingBottom: 130, paddingTop: 4 }, contentStyle]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.orange} /> : undefined}
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[{ flex: 1, paddingHorizontal: 16, paddingBottom: 130, paddingTop: 4 }, contentStyle]}>{children}</View>
      )}
    </View>
  )
}
