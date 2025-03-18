import { createContext, useCallback, useState } from 'react';

type PlayerState = {
  slug?: string;
  playBackId?: string;
  isMuted?: boolean;
};

type PlaybackState = {
  playerState: PlayerState;
  isPaused?: boolean;
  updatePlayerState: (newState: PlayerState) => void;
};

const initialState: PlaybackState = {
  playerState: {
    slug: undefined,
    playBackId: undefined,
    isMuted: true,
  },
  isPaused: true,
  updatePlayerState: (_) => {},
};

export const StoryPlayback = createContext(initialState);

export function StoryPlaybackProvider({ children }: { children: React.ReactNode }) {
  const [playerState, setPlayerState] = useState<PlayerState>(initialState.playerState);

  const updatePlayerState = useCallback((newState: PlayerState) => {
    setPlayerState((prevState) => ({
      ...prevState,
      ...newState,
    }));
  }, []);

  return (
    <StoryPlayback.Provider
      value={{
        playerState,
        updatePlayerState,
      }}
    >
      {children}
    </StoryPlayback.Provider>
  );
}
