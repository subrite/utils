'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import clsx from 'clsx';
import { useInView } from 'react-intersection-observer';
import MuxPlayer, { MuxPlayerProps, MuxPlayerRefAttributes } from '@mux/mux-player-react';
import { GoMute, GoUnmute } from 'react-icons/go';

import { useStoryPlayback } from '../hooks/useStoryPlayback';
import styles from './storyItem.module.css';
import { ThemeType } from '../types';

type Props = {
  title: string | null;
  slug: string;
  defaultPathname: string;
  playbackId?: string;
  previewPlaybackId?: string;
  scrollToSlug: (slug: string) => void;
  setOpeningPathname: React.Dispatch<React.SetStateAction<string | null>>;
  currentSlug: string;
  isFullScreen: boolean;
  theme: ThemeType;
};

export function StoryItem({
  title,
  playbackId,
  previewPlaybackId,
  slug,
  defaultPathname,
  scrollToSlug,
  setOpeningPathname,
  currentSlug,
  isFullScreen,
  theme,
}: Props) {
  let timeout: NodeJS.Timeout;
  let navTimeout: NodeJS.Timeout;

  const { ref, inView } = useInView({
    threshold: 0.8,
    triggerOnce: false,
    fallbackInView: false,
  });

  const [ready, setReady] = useState(false);
  const fullSlug = `${defaultPathname}/${slug}`;
  const { isPaused, playerState, updatePlayerState } = useStoryPlayback({
    slug: fullSlug,
    playBackId: playbackId,
  });
  const playerRef = useRef<MuxPlayerRefAttributes>(null);

  const onStoryClick = (e: React.MouseEvent) => {
    // prevent default link behavior
    e.preventDefault();

    // handle browser url/history state
    if (!isFullScreen) {
      setOpeningPathname(currentSlug);
      window.history.pushState({}, '', fullSlug);
    }
    setTimeout(() => {
      // debounce scroll to slide, timeout is needed to avoid scroll interruption
      scrollToSlug(slug);
    }, 300);
  };

  const onHover = useCallback(() => {
    // on hover during out of fullscreen, document must be loaded to avoid play event interruption
    if (!isFullScreen && document.readyState !== 'loading') {
      updatePlayerState({ slug: fullSlug, playBackId: playbackId });
    }
  }, [isFullScreen, fullSlug, playbackId, updatePlayerState]);

  useEffect(() => {
    // on view
    if (inView && isFullScreen) {
      if (currentSlug !== fullSlug) {
        // debounce push state to avoid multiple push state events during carousel scroll
        if (navTimeout) clearTimeout(navTimeout);
        navTimeout = setTimeout(() => {
          window.history.pushState({}, '', fullSlug);
        }, 50);
      } else {
        updatePlayerState({ slug: fullSlug, playBackId: playbackId });
      }
    }
    return () => {
      if (navTimeout) clearTimeout(navTimeout);
    };
  }, [inView, fullSlug, isFullScreen, currentSlug]);

  const onVolume: MuxPlayerProps['onVolumeChange'] = (e) => {
    // update playerState if player volume is changed by user
    if (playerRef.current?.muted !== playerState.isMuted) {
      updatePlayerState({ isMuted: playerRef.current?.muted });
    }
  };

  useEffect(() => {
    // mute player if playerState is muted
    if (playerRef?.current) {
      if (playerState?.isMuted !== playerRef.current?.muted) {
        playerRef?.current?.setAttribute('muted', 'true');
      }
    }
  }, [playerState]);

  useEffect(() => {
    // mute player if playerState is not muted but user goes out of fullscreen
    if (!isFullScreen && playerState?.isMuted !== true) {
      updatePlayerState({
        isMuted: true,
      });
    }
    // unmute player if playerState is muted but user goes into fullscreen
    if (isFullScreen && playerState?.isMuted !== false) {
      updatePlayerState({
        isMuted: false,
      });
    }
  }, [isFullScreen]);

  useEffect(() => {
    // handle play/pause
    async function playPause() {
      if (document?.readyState !== 'loading' && playerRef.current) {
        try {
          if (isPaused && !playerRef.current.paused) {
            // synch
            playerRef.current.pause();
          } else if (!isPaused && playerRef.current.paused) {
            try {
              await playerRef.current.play();
            } catch (e) {
              console.error(e);
            }
          }
        } catch (e) {
          console.error(e);
        }
      }
    }

    // debounce play/pause to avoid multiple play/pause events and abort error
    if (timeout) clearTimeout(timeout);
    timeout = setTimeout(() => {
      playPause();
    }, 300);
    return () => {
      if (timeout) clearTimeout(timeout);
    };
  }, [isPaused]);

  const onMuteUnmute = () => {
    // mute/unmute player
    if (playerRef.current) {
      if (playerRef.current.muted && playerState?.isMuted) {
        updatePlayerState({ isMuted: false });
      } else if (!playerRef.current.muted && !playerState?.isMuted) {
        updatePlayerState({ isMuted: true });
      }
    }
  };

  return (
    <Link
      ref={ref}
      href={{
        pathname: `${defaultPathname}/${slug}`,
      }}
      onClick={onStoryClick}
      onMouseEnter={onHover}
      className={clsx(
        styles.storyItem,
        {
          [styles.storyItemNs]: !isFullScreen,
          [styles.storyItemFs]: isFullScreen,
        },
        isFullScreen && ready ? (ready ? 'visible' : 'invisible') : 'visible', // hide story item if not ready in fullscreen
      )}
    >
      <div
        className={clsx(styles.videoPlayerWrapper, {
          [styles.videoPlayerWrapperNs]: !isFullScreen,
          [styles.videoPlayerWrapperFs]: isFullScreen,
        })}
      >
        <MuxPlayer
          ref={playerRef}
          // preload="metadata"
          onLoadedMetadata={(e) => {
            setReady(true);
          }}
          playbackId={isFullScreen ? playbackId : previewPlaybackId || playbackId}
          loop={true}
          autoPlay={false}
          className={clsx(styles.videoPlayerBase, {
            [styles.videoPlayerPreview]: !isFullScreen,
          })}
          accentColor={theme.primaryColor}
          currentTime={isPaused ? 0 : undefined}
          muted={!isFullScreen ? true : (playerState?.isMuted ?? true)}
          onVolumeChange={onVolume}
          onError={(e) => console.error(e)}
          playerInitTime={0}
        />
        {title ? (
          <h3 className={styles.title}>
            <span className={styles.titleSpan}>{title}</span>
          </h3>
        ) : null}
      </div>
      <div
        className={clsx(styles.controlSection, {
          [styles.hidden]: !isFullScreen || !ready,
        })}
      >
        <button type="button" className={styles.muteButton} onClick={onMuteUnmute}>
          {!playerState?.isMuted ? <GoUnmute size={25} /> : <GoMute size={25} />}
        </button>
      </div>
    </Link>
  );
}
