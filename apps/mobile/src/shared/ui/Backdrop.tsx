import { useEffect, useState } from 'react'
import { AccessibilityInfo, Animated, Easing, StyleSheet, View } from 'react-native'

import desertRoad from '@projo/design/backdrops/desert-road.webp'
import neonStreet from '@projo/design/backdrops/neon-street.webp'
import nightRoad from '@projo/design/backdrops/night-road.webp'
import snowForest from '@projo/design/backdrops/snow-forest.webp'

const images = {
  'night-road': { source: nightRoad, origin: '70% 30%' },
  'desert-road': { source: desertRoad, origin: '62% 56%' },
  'snow-forest': { source: snowForest, origin: '75% 22%' },
  'neon-street': { source: neonStreet, origin: '50% 50%' },
} as const

export type BackdropImage = keyof typeof images

export const useReducedMotion = (): boolean => {
  const [reduced, setReduced] = useState(false)
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setReduced)
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced)
    return () => subscription.remove()
  }, [])
  return reduced
}

const still = 1.04

export const Backdrop = ({ image }: { image: BackdropImage }) => {
  const reduced = useReducedMotion()
  const [scale] = useState(() => new Animated.Value(still))
  useEffect(() => {
    if (reduced) {
      scale.setValue(still)
      return
    }
    const zoom = Animated.timing(scale, {
      toValue: 1.14,
      duration: 32_000,
      easing: Easing.bezier(0, 0, 0.58, 1),
      useNativeDriver: true,
    })
    zoom.start()
    return () => zoom.stop()
  }, [reduced, scale])

  const { source, origin } = images[image]
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={styles.fill}
    >
      <Animated.Image
        resizeMode="cover"
        source={source}
        style={[styles.fill, { transformOrigin: origin, transform: [{ scale }] }]}
      />
      <View style={[styles.fill, styles.shade]} />
    </View>
  )
}

const styles = StyleSheet.create({
  fill: { ...StyleSheet.absoluteFill, overflow: 'hidden' },
  shade: { backgroundColor: 'rgba(10, 10, 11, 0.5)' },
})
