import { useRouter } from 'expo-router';

import { NotesListScreen } from '@/features/notes/ui/NotesListScreen';

export default function NotesRoute() {
  const router = useRouter();
  return (
    <NotesListScreen
      onNewNote={() => {
        router.push('/notes/new');
      }}
    />
  );
}
