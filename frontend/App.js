import React, { useEffect } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import HanoiScreen from './src/components/HanoiScreen';
import SolutionScreen from './src/components/SolutionScreen';
import ExecuteSolutionScreen from './src/components/ExecuteSolutionScreen';
import { colors } from './src/theme/colors';
import AsyncStorage from '@react-native-async-storage/async-storage';

const Stack = createStackNavigator();

export default function App() {
  useEffect(() => {
    (async () => {
      try {
        // Safely clear only our Hanoi-related keys to avoid iOS simulator directory errors
        const PREFIX = 'hanoi_solution_';
        const keys = await AsyncStorage.getAllKeys();
        const toRemove = keys.filter(k => k.startsWith(PREFIX));
        if (toRemove.length > 0) {
          console.log(`🧹 Clearing ${toRemove.length} Hanoi keys...`);
          await AsyncStorage.multiRemove(toRemove);
          console.log('✅ Hanoi storage cleared.');
        } else {
          console.log('ℹ️ No Hanoi keys to clear.');
        }
      } catch (e) {
        console.error('Storage clear failed:', e);
      }
    })();
  }, []);

  return (
    <NavigationContainer>
      <Stack.Navigator
        screenOptions={{
          headerShown: false,
          cardStyle: { backgroundColor: colors.dark.bg.canvas },
        }}
      >
        <Stack.Screen name="Hanoi" component={HanoiScreen} />
        <Stack.Screen name="Solution" component={SolutionScreen} />
        <Stack.Screen name="ExecuteSolution" component={ExecuteSolutionScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
