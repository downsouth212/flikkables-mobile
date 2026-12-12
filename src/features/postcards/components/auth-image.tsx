import { View } from 'react-native';

import { Image } from '@/components/image';
import { useBearer } from '@/features/postcards/hooks/use-bearer';

export function AuthImage({ uri, className, fit = 'cover' }: { uri: string; className?: string; fit?: 'cover' | 'contain' }) {
  const token = useBearer();
  if (!token) return <View className={className} />;
  return (
    <Image
      source={{ uri, headers: { Authorization: `Bearer ${token}` }, cacheKey: uri }}
      className={className}
      contentFit={fit}
      cachePolicy="memory-disk"
      transition={200}
    />
  );
}
