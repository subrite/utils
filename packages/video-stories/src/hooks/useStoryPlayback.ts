import { useContext } from 'react';
import { StoryPlayback } from '../contexts/StoryPlayback';
import useStory from './useStory';

export const useStoryPlayback = ({ slug, playBackId }: { slug?: string; playBackId?: string }) => {
  const context = useContext(StoryPlayback);
  if (context === undefined) {
    throw new Error('useStoryPlayback must be used within a StoryPlaybackProvider');
  }

  // derive if the player is paused
  const isPaused = Boolean(
    slug &&
      playBackId &&
      context.playerState?.slug !== slug &&
      context.playerState?.playBackId !== playBackId,
  );

  return {
    ...context,
    isPaused,
  };
};
