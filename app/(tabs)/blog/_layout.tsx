import { Stack } from 'expo-router';

export default function BlogsLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      {/* Liste des articles */}
      <Stack.Screen name="index" />
      {/* Détail d'un article */}
      <Stack.Screen name="[slug]" />
    </Stack>
  );
}