import { useRouter } from 'expo-router';

import { CreateNoteScreen } from '@/features/notes/ui/CreateNoteScreen';

export default function NewNoteRoute() {
  const router = useRouter();
  return (
    <CreateNoteScreen
      onSaved={() => {
        // Opened from a deep link there is nothing to go back to, so land on the list instead.
        if (router.canGoBack()) router.back();
        else router.replace('/');
      }}
    />
  );
}
