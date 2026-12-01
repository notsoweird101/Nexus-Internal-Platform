'use client';
import useReduxSelector from '@/dump/hooks/useReduxSelector';
import StartThreadModal from './Thread/StartThreadModal';
import StartCommentModal from './Thread/StartCommentModal';

// Preserve the inherited Redux modal bridge inside its actual provider tree.
export default function LegacyModals() {
  const { postModal, commentModal, commentModalState } = useReduxSelector();
  return <div id="modals">
    <StartThreadModal isOpen={postModal} />
    <StartCommentModal isOpen={commentModal} threadItemProps={commentModalState} />
  </div>;
}
